import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { seedDatabase, seedSystemLibrary } from './seed';
import { stripMarkdown } from './search';

const globalForDb = globalThis as unknown as { wikiDb?: Database.Database };

function createDb() {
  const dir = path.join(process.cwd(), 'data');
  fs.mkdirSync(dir, { recursive: true });
  const instance = new Database(path.join(dir, 'wiki.db'));
  instance.pragma('journal_mode = WAL');
  instance.pragma('foreign_keys = ON');

  instance.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      bio TEXT NOT NULL DEFAULT '',
      avatar_color TEXT NOT NULL DEFAULT '#f97316',
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('pending', 'active', 'rejected')),
      is_system_admin INTEGER NOT NULL DEFAULT 0,
      is_frozen INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS user_preferences (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      font_scale INTEGER NOT NULL DEFAULT 100,
      font_family TEXT NOT NULL DEFAULT 'system',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_fonts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      display_name TEXT NOT NULL,
      file_name TEXT NOT NULL UNIQUE,
      content_type TEXT NOT NULL,
      size INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_user_fonts_user ON user_fonts(user_id);

    CREATE TABLE IF NOT EXISTS circles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS circle_members (
      circle_id INTEGER NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'member',
      joined_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (circle_id, user_id)
    );
    CREATE INDEX IF NOT EXISTS idx_circle_members_user ON circle_members(user_id);

    CREATE TABLE IF NOT EXISTS circle_join_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      circle_id INTEGER NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      message TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      reviewed_at TEXT,
      reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      review_note TEXT NOT NULL DEFAULT ''
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_join_requests_pending
      ON circle_join_requests(circle_id, user_id) WHERE status = 'pending';
    CREATE INDEX IF NOT EXISTS idx_join_requests_circle ON circle_join_requests(circle_id, status);
    CREATE INDEX IF NOT EXISTS idx_join_requests_user ON circle_join_requests(user_id, status);
    CREATE INDEX IF NOT EXISTS idx_circle_members_user_circle ON circle_members(user_id, circle_id);

    CREATE TABLE IF NOT EXISTS collections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      circle_id INTEGER REFERENCES circles(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      icon TEXT NOT NULL DEFAULT '📚',
      visibility TEXT NOT NULL DEFAULT 'private',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_collections_owner ON collections(owner_id);
    CREATE INDEX IF NOT EXISTS idx_collections_visibility ON collections(visibility);

    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      circle_id INTEGER REFERENCES circles(id) ON DELETE SET NULL,
      collection_id INTEGER REFERENCES collections(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      icon TEXT NOT NULL DEFAULT '📄',
      visibility TEXT NOT NULL DEFAULT 'private',
      is_locked INTEGER NOT NULL DEFAULT 0,
      locked_at TEXT,
      locked_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_documents_owner ON documents(owner_id);
    CREATE INDEX IF NOT EXISTS idx_documents_circle ON documents(circle_id);
    CREATE INDEX IF NOT EXISTS idx_documents_updated ON documents(updated_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_documents_owner_updated ON documents(owner_id, updated_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_documents_collection_updated ON documents(collection_id, updated_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_documents_visibility_updated ON documents(visibility, updated_at DESC, id DESC);

    CREATE TABLE IF NOT EXISTS document_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      icon TEXT NOT NULL DEFAULT '📄',
      saved_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      saved_by_name TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_document_versions_doc
      ON document_versions(document_id, created_at DESC, id DESC);

    CREATE TABLE IF NOT EXISTS shares (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token TEXT NOT NULL UNIQUE,
      document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT,
      revoked_at TEXT,
      note TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_shares_token ON shares(token);
    CREATE INDEX IF NOT EXISTS idx_shares_doc ON shares(document_id);
    CREATE INDEX IF NOT EXISTS idx_shares_active ON shares(document_id, revoked_at, expires_at);

    CREATE TABLE IF NOT EXISTS share_views (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      share_id INTEGER NOT NULL REFERENCES shares(id) ON DELETE CASCADE,
      viewed_at TEXT NOT NULL DEFAULT (datetime('now')),
      ip TEXT NOT NULL DEFAULT '',
      user_agent TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_share_views_share ON share_views(share_id);

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL DEFAULT '',
      target_id INTEGER,
      detail TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_activity_user ON activity_logs(user_id);

    -- Tracks one-time system content so manual deletions are not undone on restart.
    CREATE TABLE IF NOT EXISTS system_seeds (
      key TEXT PRIMARY KEY,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Trigram FTS supports substring search (including short Chinese phrases).
    -- External content avoids storing a second copy of every document body.
    CREATE VIRTUAL TABLE IF NOT EXISTS documents_fts USING fts5(
      title, content, content='documents', content_rowid='id', tokenize='trigram'
    );
    CREATE TRIGGER IF NOT EXISTS documents_fts_insert AFTER INSERT ON documents BEGIN
      INSERT INTO documents_fts(rowid, title, content) VALUES (new.id, new.title, new.content);
    END;
    CREATE TRIGGER IF NOT EXISTS documents_fts_delete AFTER DELETE ON documents BEGIN
      INSERT INTO documents_fts(documents_fts, rowid, title, content)
      VALUES ('delete', old.id, old.title, old.content);
    END;
    CREATE TRIGGER IF NOT EXISTS documents_fts_update AFTER UPDATE OF title, content ON documents BEGIN
      INSERT INTO documents_fts(documents_fts, rowid, title, content)
      VALUES ('delete', old.id, old.title, old.content);
      INSERT INTO documents_fts(rowid, title, content) VALUES (new.id, new.title, new.content);
    END;
  `);

  // Databases created before document collections existed need this column.
  const documentColumns = instance.prepare('PRAGMA table_info(documents)').all() as {
    name: string;
  }[];
  if (!documentColumns.some((column) => column.name === 'collection_id')) {
    instance.exec(
      'ALTER TABLE documents ADD COLUMN collection_id INTEGER REFERENCES collections(id) ON DELETE SET NULL',
    );
  }
  // Older databases predate document locking.
  if (!documentColumns.some((column) => column.name === 'is_locked')) {
    instance.exec('ALTER TABLE documents ADD COLUMN is_locked INTEGER NOT NULL DEFAULT 0');
  }
  if (!documentColumns.some((column) => column.name === 'locked_at')) {
    instance.exec('ALTER TABLE documents ADD COLUMN locked_at TEXT');
  }
  if (!documentColumns.some((column) => column.name === 'locked_by')) {
    instance.exec(
      'ALTER TABLE documents ADD COLUMN locked_by INTEGER REFERENCES users(id) ON DELETE SET NULL',
    );
  }

  // List pages need a short plain-text excerpt, not the full Markdown body.
  if (!documentColumns.some((column) => column.name === 'summary')) {
    instance.exec("ALTER TABLE documents ADD COLUMN summary TEXT NOT NULL DEFAULT ''");
  }

  // Older databases predate account approval and system administrators.
  const userColumns = instance.prepare('PRAGMA table_info(users)').all() as {
    name: string;
  }[];
  if (!userColumns.some((column) => column.name === 'status')) {
    instance.exec(
      "ALTER TABLE users ADD COLUMN status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('pending', 'active', 'rejected'))",
    );
  }
  if (!userColumns.some((column) => column.name === 'is_system_admin')) {
    instance.exec('ALTER TABLE users ADD COLUMN is_system_admin INTEGER NOT NULL DEFAULT 0');
  }
  // Frozen accounts keep their approval status but lose all write access.
  if (!userColumns.some((column) => column.name === 'is_frozen')) {
    instance.exec('ALTER TABLE users ADD COLUMN is_frozen INTEGER NOT NULL DEFAULT 0');
  }

  const adminCount = instance
    .prepare('SELECT COUNT(*) AS n FROM users WHERE is_system_admin = 1')
    .get() as { n: number };
  if (adminCount.n === 0) {
    const adminEmail = (process.env.SYSTEM_ADMIN_EMAIL || 'admin').toLowerCase();
    const changed = instance
      .prepare("UPDATE users SET is_system_admin = 1, status = 'active', is_frozen = 0 WHERE email = ?")
      .run(adminEmail).changes;
    if (changed === 0) {
      instance.exec(
        "UPDATE users SET is_system_admin = 1, status = 'active', is_frozen = 0 WHERE id = (SELECT MIN(id) FROM users)",
      );
    }
  }

  // Multiple build/dev workers can open the database at the same time.
  // BEGIN IMMEDIATE makes the "empty database" check + seeding atomic.
  const initialize = instance.transaction(() => {
    const count = instance.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number };
    if (count.n === 0) seedDatabase(instance);
    // Also fills existing installations; the marker keeps it a one-time setup.
    seedSystemLibrary(instance);

    // One-time backfill for databases created before summary/FTS existed.
    const missingSummary = instance
      .prepare("SELECT id, content FROM documents WHERE summary = '' AND content <> ''")
      .all() as { id: number; content: string }[];
    const updateSummary = instance.prepare('UPDATE documents SET summary = ? WHERE id = ?');
    for (const doc of missingSummary) {
      updateSummary.run(stripMarkdown(doc.content).slice(0, 300), doc.id);
    }
    instance.exec(
      `INSERT INTO documents_fts(rowid, title, content)
       SELECT d.id, d.title, d.content FROM documents d
       WHERE NOT EXISTS (SELECT 1 FROM documents_fts f WHERE f.rowid = d.id)`,
    );
  });
  initialize.immediate();

  return instance;
}

export const db = globalForDb.wikiDb ?? createDb();

if (process.env.NODE_ENV !== 'production') globalForDb.wikiDb = db;

/** SQLite-friendly UTC timestamp: YYYY-MM-DD HH:MM:SS */
export function sqlDate(date = new Date()): string {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

export function sqlDateAfterDays(days: number): string {
  return sqlDate(new Date(Date.now() + days * 24 * 60 * 60 * 1000));
}
