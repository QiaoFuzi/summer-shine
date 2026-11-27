import { db } from '../db';
import type { UserFont, UserPreferences } from '../types';

export function getPreferences(userId: number): UserPreferences {
  const row = db
    .prepare('SELECT * FROM user_preferences WHERE user_id = ?')
    .get(userId) as UserPreferences | undefined;
  return (
    row ?? {
      user_id: userId,
      font_scale: 100,
      font_family: 'system',
      updated_at: '',
    }
  );
}

export function updatePreferences(
  userId: number,
  patch: Partial<Pick<UserPreferences, 'font_scale' | 'font_family'>>,
): UserPreferences {
  const current = getPreferences(userId);
  const scale = patch.font_scale ?? current.font_scale;
  const family = patch.font_family ?? current.font_family;
  db.prepare(
    `INSERT INTO user_preferences (user_id, font_scale, font_family, updated_at)
     VALUES (?, ?, ?, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET
       font_scale = excluded.font_scale,
       font_family = excluded.font_family,
       updated_at = datetime('now')`,
  ).run(userId, scale, family);
  return getPreferences(userId);
}

export function listUserFonts(userId: number): UserFont[] {
  return db
    .prepare('SELECT * FROM user_fonts WHERE user_id = ? ORDER BY created_at DESC, id DESC')
    .all(userId) as UserFont[];
}

export function getUserFont(id: number): UserFont | undefined {
  return db.prepare('SELECT * FROM user_fonts WHERE id = ?').get(id) as UserFont | undefined;
}

export function createUserFont(input: {
  userId: number;
  displayName: string;
  fileName: string;
  contentType: string;
  size: number;
}): number {
  const result = db
    .prepare(
      `INSERT INTO user_fonts (user_id, display_name, file_name, content_type, size)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(input.userId, input.displayName, input.fileName, input.contentType, input.size);
  return Number(result.lastInsertRowid);
}

export function deleteUserFont(id: number, userId: number): boolean {
  return (
    db.prepare('DELETE FROM user_fonts WHERE id = ? AND user_id = ?').run(id, userId).changes > 0
  );
}
