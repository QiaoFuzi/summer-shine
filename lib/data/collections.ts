import { db } from '../db';
import type { Collection, Visibility } from '../types';

export interface CollectionWithMeta extends Collection {
  owner_name: string;
  circle_name: string | null;
  doc_count: number;
}

const COLLECTION_SELECT = `
  SELECT c.*, u.name AS owner_name, cl.name AS circle_name,
    (SELECT COUNT(*) FROM documents d WHERE d.collection_id = c.id) AS doc_count
  FROM collections c
  JOIN users u ON u.id = c.owner_id
  LEFT JOIN circles cl ON cl.id = c.circle_id
`;

export function getCollection(id: number): Collection | undefined {
  return db.prepare('SELECT * FROM collections WHERE id = ?').get(id) as
    | Collection
    | undefined;
}

export function listAccessibleCollections(userId: number): CollectionWithMeta[] {
  return db
    .prepare(
      `${COLLECTION_SELECT}
       WHERE c.owner_id = ?
          OR c.visibility IN ('site_view', 'site_edit')
          OR (c.circle_id IN (SELECT circle_id FROM circle_members WHERE user_id = ?)
              AND c.visibility IN ('circle_view', 'circle_edit'))
       ORDER BY c.updated_at DESC`,
    )
    .all(userId, userId) as CollectionWithMeta[];
}

/** Collections visible to users whose account has not been approved yet. */
export function listPublicCollections(): CollectionWithMeta[] {
  return db
    .prepare(
      `${COLLECTION_SELECT}
       WHERE c.visibility IN ('site_view', 'site_edit')
       ORDER BY c.updated_at DESC`,
    )
    .all() as CollectionWithMeta[];
}

export function listEditableCollections(userId: number): CollectionWithMeta[] {
  return db
    .prepare(
      `${COLLECTION_SELECT}
       WHERE c.owner_id = ? OR c.visibility = 'site_edit'
          OR (c.circle_id IN (SELECT circle_id FROM circle_members WHERE user_id = ?)
              AND c.visibility = 'circle_edit')
       ORDER BY c.updated_at DESC`,
    )
    .all(userId, userId) as CollectionWithMeta[];
}

export function createCollection(input: {
  ownerId: number;
  circleId: number | null;
  title: string;
  description: string;
  icon: string;
  visibility: Visibility;
}): number {
  const result = db
    .prepare(
      `INSERT INTO collections (owner_id, circle_id, title, description, icon, visibility)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.ownerId,
      input.circleId,
      input.title.trim(),
      input.description.trim(),
      input.icon || '📚',
      input.visibility,
    );
  return Number(result.lastInsertRowid);
}

export type CollectionPatch = Partial<{
  title: string;
  description: string;
  icon: string;
  visibility: Visibility;
  circle_id: number | null;
}>;

const EDITABLE_COLLECTION_FIELDS = ['title', 'description', 'icon', 'visibility', 'circle_id'];

export function updateCollection(id: number, patch: CollectionPatch) {
  const entries = Object.entries(patch).filter(([key]) =>
    EDITABLE_COLLECTION_FIELDS.includes(key),
  );
  if (entries.length === 0) return;
  const sets = entries.map(([key]) => `${key} = ?`).join(', ');
  db.prepare(`UPDATE collections SET ${sets}, updated_at = datetime('now') WHERE id = ?`).run(
    ...entries.map(([, value]) => value),
    id,
  );
}

export function deleteCollection(id: number) {
  db.prepare('DELETE FROM collections WHERE id = ?').run(id);
}
