import { db, sqlDate } from '../db';
import { buildSearchExcerpt, stripMarkdown } from '../search';
import type { Doc, DocListItem, DocWithMeta, Visibility } from '../types';

/** Cards on the document-library page; override with `limit`/`offset` for paging. */
export const DOC_PAGE_SIZE = 24;

const SUMMARY_LENGTH = 300;

/**
 * Metadata joins are aggregated once instead of running two correlated
 * subqueries per document row.
 */
const LIST_JOINS = `
  JOIN users u ON u.id = d.owner_id
  LEFT JOIN circles c ON c.id = d.circle_id
  LEFT JOIN collections col ON col.id = d.collection_id
  LEFT JOIN (
    SELECT document_id, COUNT(*) AS share_count
    FROM shares
    WHERE revoked_at IS NULL AND (expires_at IS NULL OR expires_at > datetime('now'))
    GROUP BY document_id
  ) sc ON sc.document_id = d.id
  LEFT JOIN (
    SELECT s.document_id, COUNT(*) AS view_count
    FROM share_views v JOIN shares s ON s.id = v.share_id
    GROUP BY s.document_id
  ) sv ON sv.document_id = d.id
`;

const BASE_COLUMNS = `
  d.id, d.owner_id, d.circle_id, d.collection_id, d.title, d.summary, d.icon,
  d.visibility, d.is_locked, d.locked_at, d.locked_by, d.created_at, d.updated_at,
  u.name AS owner_name, u.avatar_color AS owner_color,
  c.name AS circle_name, col.title AS collection_title,
  COALESCE(sc.share_count, 0) AS share_count,
  COALESCE(sv.view_count, 0) AS view_count
`;

/** Shared visibility filter: a document must pass its own rule AND its collection's rule. */
function docAccessSql(user: string): string {
  return `(
    d.owner_id = ${user}
    OR (
      (d.visibility IN ('site_view', 'site_edit')
        OR (d.circle_id IN (SELECT circle_id FROM circle_members WHERE user_id = ${user})
            AND d.visibility IN ('circle_view', 'circle_edit')))
      AND (d.collection_id IS NULL OR d.collection_id IN (
        SELECT c.id FROM collections c
        WHERE c.owner_id = ${user}
           OR c.visibility IN ('site_view', 'site_edit')
           OR (c.circle_id IN (SELECT circle_id FROM circle_members WHERE user_id = ${user})
               AND c.visibility IN ('circle_view', 'circle_edit'))
      ))
    )
  )`;
}

/** Pending/frozen accounts may read only site-public docs, including their collection gate. */
function publicDocAccessSql(): string {
  return `(d.visibility IN ('site_view', 'site_edit')
    AND (d.collection_id IS NULL OR d.collection_id IN (
      SELECT id FROM collections WHERE visibility IN ('site_view', 'site_edit')
    )))`;
}

export type DocFilter = 'all' | 'mine' | 'circle' | 'site' | 'private';

export interface ListDocsOptions {
  collectionId?: number | null;
  circleId?: number | null;
  filter?: DocFilter | string;
  terms?: string[];
  limit?: number;
  offset?: number;
}

interface QueryOptions extends ListDocsOptions {
  includeContent?: boolean;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

function buildWhere(userId: number | null, options: QueryOptions) {
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (userId === null) {
    clauses.push(publicDocAccessSql());
  } else {
    clauses.push(docAccessSql('?'));
    params.push(userId, userId, userId, userId);
  }

  if (options.collectionId) {
    clauses.push('d.collection_id = ?');
    params.push(options.collectionId);
  }
  if (options.circleId) {
    clauses.push('d.circle_id = ?');
    params.push(options.circleId);
  }
  if (userId !== null && options.filter && options.filter !== 'all') {
    if (options.filter === 'mine') clauses.push('d.owner_id = ?');
    else if (options.filter === 'circle') clauses.push("d.visibility IN ('circle_view', 'circle_edit')");
    else if (options.filter === 'site') clauses.push("d.visibility IN ('site_view', 'site_edit')");
    else if (options.filter === 'private') clauses.push("d.visibility = 'private'");
    if (options.filter === 'mine') params.push(userId);
  }

  const terms = options.terms ?? [];
  if (terms.length) {
    clauses.push(
      terms
        .map(
          () =>
            `(documents_fts.title LIKE ? ESCAPE '\\' OR documents_fts.content LIKE ? ESCAPE '\\')`,
        )
        .join(' AND '),
    );
    for (const term of terms) {
      const pattern = `%${escapeLike(term)}%`;
      params.push(pattern, pattern);
    }
  }

  return { where: clauses.join(' AND '), params };
}

function ftsJoin(options: QueryOptions): string {
  return (options.terms ?? []).length
    ? ' JOIN documents_fts ON documents_fts.rowid = d.id'
    : '';
}

function selectColumns(options: QueryOptions): string {
  const extras = [
    options.includeContent ? 'd.content' : '',
    (options.terms ?? []).length ? 'documents_fts.content AS search_source' : '',
  ].filter(Boolean);
  return `${BASE_COLUMNS}${extras.length ? `,\n  ${extras.join(',\n  ')}` : ''}`;
}

function pageSize(limit: number | undefined): number {
  return Math.min(Math.max(Math.trunc(limit ?? 100), 1), 200);
}

function queryDocs(userId: number | null, options: QueryOptions): DocListItem[] {
  const { where, params } = buildWhere(userId, options);
  const limit = pageSize(options.limit);
  const offset = Math.max(0, Math.trunc(options.offset ?? 0));
  const rows = db
    .prepare(
      `SELECT ${selectColumns(options)}
       FROM documents d ${LIST_JOINS}${ftsJoin(options)}
       WHERE ${where}
       ORDER BY d.updated_at DESC, d.id DESC
       LIMIT ? OFFSET ?`,
    )
    .all(...params, limit, offset) as (DocListItem & { search_source?: string })[];
  if (!(options.terms ?? []).length) return rows;
  // Keep the full body server-side; only the computed excerpt goes to the client.
  return rows.map(({ search_source, ...doc }) => ({
    ...doc,
    search_excerpt: buildSearchExcerpt(search_source ?? '', options.terms ?? []),
  }));
}

function countDocs(userId: number | null, options: QueryOptions): number {
  const { where, params } = buildWhere(userId, options);
  return (
    db
      .prepare(`SELECT COUNT(*) AS n FROM documents d${ftsJoin(options)} WHERE ${where}`)
      .get(...params) as { n: number }
  ).n;
}

export interface DocListResult {
  docs: DocListItem[];
  total: number;
}

/** Page-oriented query: counts are computed before LIMIT/OFFSET. */
export function queryAccessibleDocs(userId: number, options: ListDocsOptions = {}): DocListResult {
  return {
    docs: queryDocs(userId, options),
    total: countDocs(userId, options),
  };
}

export function queryPublicDocs(options: ListDocsOptions = {}): DocListResult {
  return {
    docs: queryDocs(null, options),
    total: countDocs(null, options),
  };
}

export function listAccessibleDocs(userId: number, options: ListDocsOptions = {}): DocListItem[] {
  return queryDocs(userId, options);
}

export function countAccessibleDocs(userId: number): number {
  return countDocs(userId, {});
}

/** Pending/frozen accounts only see site-public documents. */
export function listPublicDocs(options: ListDocsOptions = {}): DocListItem[] {
  return queryDocs(null, options);
}

export function getDoc(id: number): Doc | undefined {
  return db.prepare('SELECT * FROM documents WHERE id = ?').get(id) as Doc | undefined;
}

export function getDocWithMeta(id: number): DocWithMeta | undefined {
  return db
    .prepare(
      `SELECT ${BASE_COLUMNS}, d.content
       FROM documents d ${LIST_JOINS}
       WHERE d.id = ?`,
    )
    .get(id) as DocWithMeta | undefined;
}

export function listDocsInCollection(
  collectionId: number,
  userId: number,
  options: ListDocsOptions = {},
): DocListItem[] {
  return queryDocs(userId, { ...options, collectionId });
}

/** PDF export is the one list path that intentionally needs full Markdown bodies. */
export function listFullDocsInCollection(collectionId: number, userId: number): DocWithMeta[] {
  return queryDocs(userId, { collectionId, includeContent: true, limit: 1000 }) as DocWithMeta[];
}

export function listPublicDocsInCollection(
  collectionId: number,
  options: ListDocsOptions = {},
): DocListItem[] {
  return queryDocs(null, { ...options, collectionId });
}

export function listFullPublicDocsInCollection(collectionId: number): DocWithMeta[] {
  return queryDocs(null, { collectionId, includeContent: true, limit: 1000 }) as DocWithMeta[];
}

export function listOwnedDocs(userId: number): DocListItem[] {
  return queryDocs(userId, { filter: 'mine' });
}

export function listDocsInCircle(circleId: number, userId: number): DocListItem[] {
  return queryDocs(userId, { circleId });
}

export type CreateDocInput = {
  ownerId: number;
  title: string;
  content?: string;
  icon: string;
  visibility: Visibility;
  circleId: number | null;
  collectionId: number | null;
};

export function createDoc(input: CreateDocInput): number {
  const content = input.content ?? '';
  const result = db
    .prepare(
      `INSERT INTO documents (owner_id, title, content, summary, icon, visibility, circle_id, collection_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.ownerId,
      input.title.trim(),
      content,
      stripMarkdown(content).slice(0, SUMMARY_LENGTH),
      input.icon || '📄',
      input.visibility,
      input.circleId,
      input.collectionId,
    );
  return Number(result.lastInsertRowid);
}

/** Insert multiple documents atomically, used when importing Markdown files. */
export function createDocsBatch(inputs: CreateDocInput[]): number[] {
  return db.transaction((items: CreateDocInput[]) => items.map((item) => createDoc(item)))(inputs);
}

export type DocPatch = Partial<{
  title: string;
  content: string;
  icon: string;
  visibility: Visibility;
  circle_id: number | null;
  collection_id: number | null;
}>;

const EDITABLE_DOC_FIELDS = [
  'title',
  'content',
  'icon',
  'visibility',
  'circle_id',
  'collection_id',
];

export function updateDoc(id: number, patch: DocPatch) {
  const entries = Object.entries(patch).filter(([key]) => EDITABLE_DOC_FIELDS.includes(key));
  if (entries.length === 0) return;
  let sets = entries.map(([key]) => `${key} = ?`).join(', ');
  const values: unknown[] = entries.map(([, value]) => value);
  if (patch.content !== undefined) {
    sets += ', summary = ?';
    values.push(stripMarkdown(patch.content).slice(0, SUMMARY_LENGTH));
  }
  db.prepare(`UPDATE documents SET ${sets}, updated_at = datetime('now') WHERE id = ?`).run(
    ...values,
    id,
  );
}

export function deleteDoc(id: number) {
  db.prepare('DELETE FROM documents WHERE id = ?').run(id);
}

/** Lock or unlock a document. Unlocking clears the lock audit fields. */
export function setDocLocked(id: number, locked: boolean, userId: number) {
  db.prepare(
    `UPDATE documents
     SET is_locked = ?, locked_at = ?, locked_by = ?, updated_at = datetime('now')
     WHERE id = ?`,
  ).run(locked ? 1 : 0, locked ? sqlDate() : null, locked ? userId : null, id);
}
