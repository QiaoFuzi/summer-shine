import { db } from '../db';
import type {
  Circle,
  CircleJoinRequest,
  CircleRole,
  JoinRequestRow,
  JoinRequestStatus,
  User,
} from '../types';

export interface CircleWithMeta extends Circle {
  role: CircleRole;
  owner_name: string;
  member_count: number;
  doc_count: number;
}

export function listCirclesForUser(userId: number): CircleWithMeta[] {
  return db
    .prepare(
      `SELECT c.*, cm.role, u.name AS owner_name,
        (SELECT COUNT(*) FROM circle_members m WHERE m.circle_id = c.id) AS member_count,
        (SELECT COUNT(*) FROM documents d WHERE d.circle_id = c.id) AS doc_count
       FROM circles c
       JOIN circle_members cm ON cm.circle_id = c.id AND cm.user_id = ?
       JOIN users u ON u.id = c.owner_id
       ORDER BY c.created_at DESC`,
    )
    .all(userId) as CircleWithMeta[];
}

export function listAllCircles(): CircleWithMeta[] {
  return db
    .prepare(
      `SELECT c.*, 'member' AS role, u.name AS owner_name,
        (SELECT COUNT(*) FROM circle_members m WHERE m.circle_id = c.id) AS member_count,
        (SELECT COUNT(*) FROM documents d WHERE d.circle_id = c.id) AS doc_count
       FROM circles c JOIN users u ON u.id = c.owner_id
       ORDER BY c.created_at DESC`,
    )
    .all() as CircleWithMeta[];
}

export function getCircle(id: number): Circle | undefined {
  return db.prepare('SELECT * FROM circles WHERE id = ?').get(id) as Circle | undefined;
}

export function createCircle(input: {
  name: string;
  description: string;
  ownerId: number;
}): number {
  const create = db.transaction(() => {
    const result = db
      .prepare('INSERT INTO circles (name, description, owner_id) VALUES (?, ?, ?)')
      .run(input.name.trim(), input.description.trim(), input.ownerId);
    const circleId = Number(result.lastInsertRowid);
    db.prepare('INSERT INTO circle_members (circle_id, user_id, role) VALUES (?, ?, ?)').run(
      circleId,
      input.ownerId,
      'owner',
    );
    return circleId;
  });
  return create();
}

export function updateCircle(id: number, name: string, description: string) {
  db.prepare('UPDATE circles SET name = ?, description = ? WHERE id = ?').run(
    name.trim(),
    description.trim(),
    id,
  );
}

/**
 * Dissolving a circle removes memberships and applications via FK cascades.
 * Documents and collections that referenced it simply lose the circle link.
 */
export function deleteCircle(id: number) {
  db.prepare('DELETE FROM circles WHERE id = ?').run(id);
}

export function getCircleRole(circleId: number, userId: number): CircleRole | null {
  const row = db
    .prepare('SELECT role FROM circle_members WHERE circle_id = ? AND user_id = ?')
    .get(circleId, userId) as { role: CircleRole } | undefined;
  return row?.role ?? null;
}

export function isCircleMember(circleId: number | null, userId: number): boolean {
  if (!circleId) return false;
  return Boolean(getCircleRole(circleId, userId));
}

export function canManageCircle(circleId: number, userId: number): boolean {
  const role = getCircleRole(circleId, userId);
  return role === 'owner' || role === 'admin';
}

export interface CircleMemberRow extends User {
  role: CircleRole;
  joined_at: string;
}

export function getCircleMembers(circleId: number): CircleMemberRow[] {
  return db
    .prepare(
      `SELECT u.id, u.email, u.name, u.bio, u.avatar_color, u.created_at,
        cm.role, cm.joined_at
       FROM circle_members cm JOIN users u ON u.id = cm.user_id
       WHERE cm.circle_id = ? ORDER BY
         CASE cm.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, cm.joined_at`,
    )
    .all(circleId) as CircleMemberRow[];
}

/** Only existing, non-owner members can be authorized as admins or members. */
export function setCircleMemberRole(
  circleId: number,
  userId: number,
  role: 'admin' | 'member',
): boolean {
  return (
    db
      .prepare(
        `UPDATE circle_members SET role = ?
         WHERE circle_id = ? AND user_id = ? AND role <> 'owner'`,
      )
      .run(role, circleId, userId).changes > 0
  );
}

/* -------------------------- discovery / applications ------------------------- */

export interface DiscoverCircle extends Circle {
  role: CircleRole | null;
  owner_name: string;
  member_count: number;
  doc_count: number;
  request_status: JoinRequestStatus | null;
  request_id: number | null;
}

/** Circles visible in discovery, filtered and limited in SQL instead of in JS. */
export function listDiscoverCircles(userId: number, query = '', limit = 200): DiscoverCircle[] {
  const clauses: string[] = [];
  const params: unknown[] = [];
  const keyword = query.trim().toLowerCase();
  if (keyword) {
    const pattern = `%${keyword.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
    clauses.push(
      `(LOWER(c.name) LIKE ? ESCAPE '\\'
        OR LOWER(COALESCE(c.description, '')) LIKE ? ESCAPE '\\'
        OR LOWER(u.name) LIKE ? ESCAPE '\\')`,
    );
    params.push(pattern, pattern, pattern);
  }
  params.push(userId, userId, userId, Math.min(Math.max(Math.trunc(limit), 1), 200));
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  return db
    .prepare(
      `SELECT c.*, u.name AS owner_name, cm.role,
         (SELECT COUNT(*) FROM circle_members m WHERE m.circle_id = c.id) AS member_count,
         (SELECT COUNT(*) FROM documents d WHERE d.circle_id = c.id) AS doc_count,
         (SELECT r.status FROM circle_join_requests r
          WHERE r.circle_id = c.id AND r.user_id = ? ORDER BY r.id DESC LIMIT 1) AS request_status,
         (SELECT r.id FROM circle_join_requests r
          WHERE r.circle_id = c.id AND r.user_id = ? ORDER BY r.id DESC LIMIT 1) AS request_id
       FROM circles c
       JOIN users u ON u.id = c.owner_id
       LEFT JOIN circle_members cm ON cm.circle_id = c.id AND cm.user_id = ?
       ${where}
       ORDER BY (cm.user_id IS NOT NULL) DESC, c.created_at DESC, c.id DESC
       LIMIT ?`,
    )
    .all(...params) as DiscoverCircle[];
}

export type ApplyResult = { ok: true; id: number } | { ok: false; error: string };

export function applyToCircle(
  circleId: number,
  userId: number,
  message: string,
): ApplyResult {
  if (!getCircle(circleId)) return { ok: false, error: '圈子不存在' };
  if (getCircleRole(circleId, userId)) return { ok: false, error: '你已经在这个圈子中' };
  const pending = db
    .prepare(
      `SELECT id FROM circle_join_requests
       WHERE circle_id = ? AND user_id = ? AND status = 'pending'`,
    )
    .get(circleId, userId);
  if (pending) return { ok: false, error: '你已经申请过，请等待管理员审批' };
  const result = db
    .prepare('INSERT INTO circle_join_requests (circle_id, user_id, message) VALUES (?, ?, ?)')
    .run(circleId, userId, message.trim().slice(0, 200));
  return { ok: true, id: Number(result.lastInsertRowid) };
}

export function getPendingJoinRequest(circleId: number, userId: number) {
  return db
    .prepare(
      `SELECT * FROM circle_join_requests
       WHERE circle_id = ? AND user_id = ? AND status = 'pending'`,
    )
    .get(circleId, userId) as CircleJoinRequest | undefined;
}

const JOIN_REQUEST_SELECT = `
  SELECT r.*, u.name AS user_name, u.email AS user_email, u.avatar_color AS user_avatar_color,
    c.name AS circle_name, ru.name AS reviewer_name
  FROM circle_join_requests r
  JOIN users u ON u.id = r.user_id
  JOIN circles c ON c.id = r.circle_id
  LEFT JOIN users ru ON ru.id = r.reviewed_by
`;

export function listPendingJoinRequests(circleId: number): JoinRequestRow[] {
  return db
    .prepare(
      `${JOIN_REQUEST_SELECT}
       WHERE r.circle_id = ? AND r.status = 'pending'
       ORDER BY r.created_at, r.id`,
    )
    .all(circleId) as JoinRequestRow[];
}

export function listMyJoinRequests(userId: number): JoinRequestRow[] {
  return db
    .prepare(`${JOIN_REQUEST_SELECT} WHERE r.user_id = ? ORDER BY r.id DESC LIMIT 50`)
    .all(userId) as JoinRequestRow[];
}

export type ReviewResult = { ok: true; approved: boolean } | { ok: false; error: string };

export function reviewJoinRequest(
  requestId: number,
  reviewerId: number,
  approve: boolean,
  note: string,
): ReviewResult {
  const request = db
    .prepare('SELECT * FROM circle_join_requests WHERE id = ?')
    .get(requestId) as CircleJoinRequest | undefined;
  if (!request || request.status !== 'pending') {
    return { ok: false, error: '申请不存在或已被处理' };
  }
  db.transaction(() => {
    db.prepare(
      `UPDATE circle_join_requests
       SET status = ?, reviewed_at = datetime('now'), reviewed_by = ?, review_note = ?
       WHERE id = ?`,
    ).run(approve ? 'approved' : 'rejected', reviewerId, note.trim().slice(0, 200), requestId);
    if (approve) {
      db.prepare(
        `INSERT INTO circle_members (circle_id, user_id, role) VALUES (?, ?, 'member')
         ON CONFLICT(circle_id, user_id) DO UPDATE SET role = excluded.role`,
      ).run(request.circle_id, request.user_id);
    }
  })();
  return { ok: true, approved: approve };
}

export function withdrawJoinRequest(requestId: number, userId: number): boolean {
  return (
    db
      .prepare(
        `DELETE FROM circle_join_requests
         WHERE id = ? AND user_id = ? AND status = 'pending'`,
      )
      .run(requestId, userId).changes > 0
  );
}

/** A member may leave directly; the owner must transfer or delete the circle instead. */
export function leaveCircle(circleId: number, userId: number): boolean {
  const role = getCircleRole(circleId, userId);
  if (!role || role === 'owner') return false;
  db.transaction(() => {
    db.prepare('DELETE FROM circle_members WHERE circle_id = ? AND user_id = ?').run(
      circleId,
      userId,
    );
    db.prepare(
      `DELETE FROM circle_join_requests
       WHERE circle_id = ? AND user_id = ? AND status = 'pending'`,
    ).run(circleId, userId);
  })();
  return true;
}
