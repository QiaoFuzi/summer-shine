import { db, sqlDate } from '../db';
import type { Doc, DocVersion } from '../types';
import { updateDoc, type DocPatch } from './documents';

const MAX_DOC_VERSIONS = 50;
/** Autosaves are frequent; only snapshot every minute or after a meaningful edit. */
const VERSION_INTERVAL_MS = 60_000;
const VERSION_MIN_LENGTH_DELTA = 500;

const VERSION_SELECT = `
  SELECT id, document_id, title, content, icon, saved_by, saved_by_name, created_at
  FROM document_versions
`;

export function createDocVersion(
  doc: Doc,
  savedBy: number,
  savedByName: string,
): number {
  const result = db
    .prepare(
      `INSERT INTO document_versions
        (document_id, title, content, icon, saved_by, saved_by_name)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(doc.id, doc.title, doc.content, doc.icon, savedBy, savedByName);

  // Prune in batches instead of rewriting the archive on every snapshot.
  const { n: count } = db
    .prepare('SELECT COUNT(*) AS n FROM document_versions WHERE document_id = ?')
    .get(doc.id) as { n: number };
  if (count > MAX_DOC_VERSIONS + 10) {
    db.prepare(
      `DELETE FROM document_versions
       WHERE document_id = ?
         AND id NOT IN (
           SELECT id FROM document_versions
           WHERE document_id = ?
           ORDER BY created_at DESC, id DESC
           LIMIT ?
         )`,
    ).run(doc.id, doc.id, MAX_DOC_VERSIONS);
  }

  return Number(result.lastInsertRowid);
}

export function listDocVersions(documentId: number): DocVersion[] {
  return db
    .prepare(`${VERSION_SELECT} WHERE document_id = ? ORDER BY created_at DESC, id DESC`)
    .all(documentId) as DocVersion[];
}

export function getDocVersion(documentId: number, versionId: number): DocVersion | undefined {
  return db
    .prepare(`${VERSION_SELECT} WHERE document_id = ? AND id = ?`)
    .get(documentId, versionId) as DocVersion | undefined;
}

function shouldSnapshot(
  current: Doc,
  patch: DocPatch,
  force: boolean,
): boolean {
  if (force) return true;
  const latest = db
    .prepare(
      `SELECT title, content, icon, created_at FROM document_versions
       WHERE document_id = ? ORDER BY created_at DESC, id DESC LIMIT 1`,
    )
    .get(current.id) as
    | { title: string; content: string; icon: string; created_at: string }
    | undefined;
  if (!latest) return true;

  const nextTitle = patch.title ?? current.title;
  const nextIcon = patch.icon ?? current.icon;
  const nextContent = patch.content ?? current.content;
  if (nextTitle !== latest.title || nextIcon !== latest.icon) return true;

  const recent = latest.created_at > sqlDate(new Date(Date.now() - VERSION_INTERVAL_MS));
  if (!recent) return true;
  return Math.abs(nextContent.length - latest.content.length) >= VERSION_MIN_LENGTH_DELTA;
}

/** Persist a version of the current state, then apply a patch atomically. */
export function updateDocWithVersion(
  current: Doc,
  patch: DocPatch,
  snapshot: boolean,
  savedBy: number,
  savedByName: string,
  options: { force?: boolean } = {},
) {
  db.transaction(() => {
    if (snapshot && shouldSnapshot(current, patch, options.force === true)) {
      createDocVersion(current, savedBy, savedByName);
    }
    updateDoc(current.id, patch);
  })();
}

/** Restoring is itself versioned, so a restore can always be undone. */
export function restoreDocVersion(
  current: Doc,
  version: DocVersion,
  savedBy: number,
  savedByName: string,
) {
  db.transaction(() => {
    createDocVersion(current, savedBy, savedByName);
    updateDoc(current.id, {
      title: version.title,
      content: version.content,
      icon: version.icon,
    });
  })();
}
