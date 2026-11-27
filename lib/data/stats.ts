import { db } from '../db';
import { listAccessibleDocs } from './documents';

function count(sql: string, ...params: unknown[]): number {
  return (db.prepare(sql).get(...params) as { n: number }).n;
}

/** Numbers shown on the dashboard. */
export function getUserStats(userId: number) {
  return {
    owned: count('SELECT COUNT(*) AS n FROM documents WHERE owner_id = ?', userId),
    accessible: listAccessibleDocs(userId).length,
    circles: count('SELECT COUNT(*) AS n FROM circle_members WHERE user_id = ?', userId),
    activeShares: count(
      `SELECT COUNT(*) AS n FROM shares WHERE created_by = ? AND revoked_at IS NULL
       AND (expires_at IS NULL OR expires_at > datetime('now'))`,
      userId,
    ),
    views: count(
      `SELECT COUNT(*) AS n FROM share_views v
       JOIN shares s ON s.id = v.share_id WHERE s.created_by = ?`,
      userId,
    ),
  };
}
