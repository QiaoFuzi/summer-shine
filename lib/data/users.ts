import { db } from '../db';
import type { AdminUserRow, User, UserStatus } from '../types';

export function getUserById(id: number): User | undefined {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id) as User | undefined;
}

export function getUserByEmail(email: string): User | undefined {
  return db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim()) as
    | User
    | undefined;
}

const AVATAR_COLORS = ['#f97316', '#0ea5e9', '#10b981', '#8b5cf6', '#ec4899', '#eab308'];

/** New accounts start as pending and must be approved by a system administrator. */
export function createUser(input: {
  email: string;
  passwordHash: string;
  name: string;
}): number {
  const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  const result = db
    .prepare(
      `INSERT INTO users (email, password_hash, name, avatar_color, status)
       VALUES (?, ?, ?, ?, 'pending')`,
    )
    .run(input.email.trim().toLowerCase(), input.passwordHash, input.name.trim(), color);
  return Number(result.lastInsertRowid);
}

/** All accounts shown to the system administrator, with pending first. */
export function listUsersForAdmin(): AdminUserRow[] {
  return db
    .prepare(
      `SELECT id, email, name, bio, avatar_color, status, is_system_admin, is_frozen, created_at
       FROM users
       ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'rejected' THEN 1 ELSE 2 END,
                is_frozen DESC, created_at DESC, id DESC`,
    )
    .all() as AdminUserRow[];
}

export function setUserStatus(id: number, status: UserStatus): boolean {
  return (
    db
      .prepare('UPDATE users SET status = ? WHERE id = ? AND is_system_admin = 0')
      .run(status, id).changes > 0
  );
}

/** Freezing is independent of approval status; system administrators stay usable. */
export function setUserFrozen(id: number, frozen: boolean): boolean {
  return (
    db
      .prepare('UPDATE users SET is_frozen = ? WHERE id = ? AND is_system_admin = 0')
      .run(frozen ? 1 : 0, id).changes > 0
  );
}

export function setUserPassword(id: number, passwordHash: string): boolean {
  return db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, id).changes > 0;
}
