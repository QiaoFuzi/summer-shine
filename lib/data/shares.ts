import { db } from '../db';
import type { Share } from '../types';

const SHARE_SELECT = `
  SELECT s.*, d.title,
    (SELECT COUNT(*) FROM share_views v WHERE v.share_id = s.id) AS views,
    (SELECT MAX(v.viewed_at) FROM share_views v WHERE v.share_id = s.id) AS last_viewed_at
  FROM shares s JOIN documents d ON d.id = s.document_id
`;

export function createShare(input: {
  documentId: number;
  createdBy: number;
  expiresAt: string | null;
  note: string;
  token: string;
}): number {
  const result = db
    .prepare(
      `INSERT INTO shares (token, document_id, created_by, expires_at, note)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(input.token, input.documentId, input.createdBy, input.expiresAt, input.note.trim());
  return Number(result.lastInsertRowid);
}

export function listSharesForDoc(documentId: number): Share[] {
  return db
    .prepare(`${SHARE_SELECT} WHERE s.document_id = ? ORDER BY s.created_at DESC`)
    .all(documentId) as Share[];
}

export function listSharesByOwner(userId: number): Share[] {
  return db
    .prepare(`${SHARE_SELECT} WHERE s.created_by = ? ORDER BY s.created_at DESC`)
    .all(userId) as Share[];
}

export function getShareByToken(
  token: string,
): (Share & { content: string; owner_name: string }) | undefined {
  return db
    .prepare(
      `SELECT s.*, d.title, d.content, u.name AS owner_name,
        (SELECT COUNT(*) FROM share_views v WHERE v.share_id = s.id) AS views,
        (SELECT MAX(v.viewed_at) FROM share_views v WHERE v.share_id = s.id) AS last_viewed_at
       FROM shares s
       JOIN documents d ON d.id = s.document_id
       JOIN users u ON u.id = d.owner_id
       WHERE s.token = ? AND s.revoked_at IS NULL
         AND (s.expires_at IS NULL OR s.expires_at > datetime('now'))`,
    )
    .get(token) as (Share & { content: string; owner_name: string }) | undefined;
}

export function getShareById(id: number): Share | undefined {
  return db.prepare(`${SHARE_SELECT} WHERE s.id = ?`).get(id) as Share | undefined;
}

export function revokeShare(id: number) {
  db.prepare("UPDATE shares SET revoked_at = datetime('now') WHERE id = ? AND revoked_at IS NULL").run(
    id,
  );
}

export function logShareView(shareId: number, ip: string, userAgent: string) {
  db.prepare('INSERT INTO share_views (share_id, ip, user_agent) VALUES (?, ?, ?)').run(
    shareId,
    ip.slice(0, 64),
    userAgent.slice(0, 300),
  );
}
