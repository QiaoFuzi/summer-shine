import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { db, sqlDateAfterDays } from './db';
import type { User } from './types';

export const SESSION_COOKIE = 'wiki_session';
export const SESSION_DAYS = 30;

export async function hashPassword(plain: string) {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain: string, hash: string) {
  return bcrypt.compare(plain, hash);
}

let sessionWrites = 0;

export function createSession(userId: number) {
  // Cheap opportunistic cleanup; avoids an unbounded sessions table.
  if (++sessionWrites % 100 === 0) {
    db.prepare("DELETE FROM sessions WHERE expires_at <= datetime('now')").run();
  }
  const token = randomBytes(32).toString('hex');
  db.prepare(
    'INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)',
  ).run(token, userId, sqlDateAfterDays(SESSION_DAYS));
  return token;
}

export function destroySession(token: string | undefined) {
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

/** Memoized per request: layout, page and API work often ask more than once. */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const user = db
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.expires_at > datetime('now')`,
    )
    .get(token) as User | undefined;
  return user ?? null;
});

/**
 * Use in protected server components. Next renders layouts and pages in
 * parallel, so every page must redirect on its own rather than relying on
 * the parent layout to stop rendering.
 */
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  return user;
}

export function cookieOptions() {
  return {
    httpOnly: true as const,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
    secure: process.env.NODE_ENV === 'production',
  };
}
