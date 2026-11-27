import { db } from '../db';
import type { Doc, DocVersion } from '../types';
import { updateDoc, type DocPatch } from './documents';

const MAX_DOC_VERSIONS = 50;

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

  // Keep the archive bounded while always retaining the newest snapshots.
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

/** Persist a version of the current state, then apply a patch atomically. */
export function updateDocWithVersion(
  current: Doc,
  patch: DocPatch,
  snapshot: boolean,
  savedBy: number,
  savedByName: string,
) {
  db.transaction(() => {
    if (snapshot) createDocVersion(current, savedBy, savedByName);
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
