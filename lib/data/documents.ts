import { db, sqlDate } from '../db';
import type { Doc, DocWithMeta, Visibility } from '../types';

const DOC_META_SELECT = `
  SELECT d.*, u.name AS owner_name, u.avatar_color AS owner_color,
    c.name AS circle_name, col.title AS collection_title,
    (SELECT COUNT(*) FROM shares s WHERE s.document_id = d.id AND s.revoked_at IS NULL
       AND (s.expires_at IS NULL OR s.expires_at > datetime('now'))) AS share_count,
    (SELECT COUNT(*) FROM share_views v JOIN shares s2 ON s2.id = v.share_id
       WHERE s2.document_id = d.id) AS view_count
  FROM documents d
  JOIN users u ON u.id = d.owner_id
  LEFT JOIN circles c ON c.id = d.circle_id
  LEFT JOIN collections col ON col.id = d.collection_id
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

/** Pending accounts may read only site-public docs, including their collection gate. */
function publicDocAccessSql(): string {
  return `(d.visibility IN ('site_view', 'site_edit')
    AND (d.collection_id IS NULL OR d.collection_id IN (
      SELECT id FROM collections WHERE visibility IN ('site_view', 'site_edit')
    )))`;
}

export function listPublicDocs(): DocWithMeta[] {
  return db
    .prepare(`${DOC_META_SELECT} WHERE ${publicDocAccessSql()} ORDER BY d.updated_at DESC, d.id DESC`)
    .all() as DocWithMeta[];
}

export function listPublicDocsInCollection(collectionId: number): DocWithMeta[] {
  return db
    .prepare(
      `${DOC_META_SELECT} WHERE d.collection_id = ? AND ${publicDocAccessSql()}
       ORDER BY d.updated_at DESC`,
    )
    .all(collectionId) as DocWithMeta[];
}

export function getDoc(id: number): Doc | undefined {
  return db.prepare('SELECT * FROM documents WHERE id = ?').get(id) as Doc | undefined;
}

export function getDocWithMeta(id: number): DocWithMeta | undefined {
  return db.prepare(`${DOC_META_SELECT} WHERE d.id = ?`).get(id) as DocWithMeta | undefined;
}

export function listAccessibleDocs(userId: number): DocWithMeta[] {
  return db
    .prepare(
      `${DOC_META_SELECT} WHERE ${docAccessSql('?')}
       ORDER BY d.updated_at DESC, d.id DESC`,
    )
    .all(userId, userId, userId, userId) as DocWithMeta[];
}

export function listDocsInCollection(collectionId: number, userId: number): DocWithMeta[] {
  return db
    .prepare(
      `${DOC_META_SELECT} WHERE d.collection_id = ? AND ${docAccessSql('?')}
       ORDER BY d.updated_at DESC`,
    )
    .all(collectionId, userId, userId, userId, userId) as DocWithMeta[];
}

export function listOwnedDocs(userId: number): DocWithMeta[] {
  return db
    .prepare(`${DOC_META_SELECT} WHERE d.owner_id = ? ORDER BY d.updated_at DESC`)
    .all(userId) as DocWithMeta[];
}

export function listDocsInCircle(circleId: number, userId: number): DocWithMeta[] {
  return db
    .prepare(
      `${DOC_META_SELECT} WHERE d.circle_id = ? AND ${docAccessSql('?')}
       ORDER BY d.updated_at DESC`,
    )
    .all(circleId, userId, userId, userId, userId) as DocWithMeta[];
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
  const result = db
    .prepare(
      `INSERT INTO documents (owner_id, title, content, icon, visibility, circle_id, collection_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.ownerId,
      input.title.trim(),
      input.content ?? '',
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
  const sets = entries.map(([key]) => `${key} = ?`).join(', ');
  db.prepare(`UPDATE documents SET ${sets}, updated_at = datetime('now') WHERE id = ?`).run(
    ...entries.map(([, value]) => value),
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
