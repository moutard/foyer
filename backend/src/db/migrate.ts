import 'dotenv/config';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { getConfiguredDbPath } from './location';

const databasePath = getConfiguredDbPath();

const sqlite = new Database(databasePath);
const db = drizzle(sqlite);

migrate(db, { migrationsFolder: path.join(__dirname, 'migrations') });

console.log(`Migrations applied to ${databasePath}`);
sqlite.close();
