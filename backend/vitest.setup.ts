import path from 'node:path';
import os from 'node:os';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';

const testDbPath = path.join(
  os.tmpdir(),
  `finance-test-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.sqlite`,
);
process.env.DATABASE_PATH = testDbPath;
process.env.JWT_SECRET = 'test-secret';

const sqlite = new Database(testDbPath);
const db = drizzle(sqlite);
migrate(db, { migrationsFolder: path.join(__dirname, 'src/db/migrations') });
sqlite.close();
