import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import Database from 'better-sqlite3';

const testDbPath = path.join(
  os.tmpdir(),
  `finance-test-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.sqlite`,
);
// Highest-priority override so tests never touch the real (UI-configured) database.
process.env.DATABASE_PATH_OVERRIDE = testDbPath;
process.env.DATABASE_PATH = testDbPath;
process.env.JWT_SECRET = 'test-secret';

// Replay the migration DDL, tolerating "already exists"/"duplicate column" so a
// duplicated CREATE across migration files can't block the whole test schema.
const migrationsDir = path.join(__dirname, 'src/db/migrations');
const sqlite = new Database(testDbPath);
for (const file of fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort()) {
  const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
  for (const statement of sql.split('--> statement-breakpoint')) {
    const trimmed = statement.trim();
    if (!trimmed) continue;
    try {
      sqlite.exec(trimmed);
    } catch (err) {
      if (/already exists|duplicate column/i.test(err instanceof Error ? err.message : String(err))) {
        continue;
      }
      throw err;
    }
  }
}
sqlite.close();
