import { db } from '../db';

export interface ActivityRow {
  id: number;
  action: string;
  target_type: string;
  target_id: number | null;
  detail: string;
  created_at: string;
}

export function getMyActivity(userId: number, limit = 8): ActivityRow[] {
  return db
    .prepare(
      'SELECT id, action, target_type, target_id, detail, created_at FROM activity_logs WHERE user_id = ? ORDER BY id DESC LIMIT ?',
    )
    .all(userId, limit) as ActivityRow[];
}

export function logActivity(
  userId: number | null,
  action: string,
  targetType: string,
  targetId: number | null,
  detail: string,
) {
  db.prepare(
    'INSERT INTO activity_logs (user_id, action, target_type, target_id, detail) VALUES (?, ?, ?, ?, ?)',
  ).run(userId, action, targetType, targetId, detail.slice(0, 200));
}
