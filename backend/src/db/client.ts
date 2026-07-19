import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { ensureSchemaPatches } from './ensureSchema';
import * as schema from './schema';
import { getConfiguredDbPath } from './location';

const migrationsFolder = path.join(__dirname, 'migrations');

function open(dbPath: string) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const connection = new Database(dbPath);
  connection.pragma('foreign_keys = ON');
  // Wait for transient locks instead of failing instantly.
  connection.pragma('busy_timeout = 5000');
  // DELETE (rollback) journal keeps the .sqlite file self-contained when idle,
  // which is safe to sync via Dropbox/iCloud (unlike WAL's -wal/-shm sidecars).
  // Switching from WAL checkpoints pending writes into the main file. If another
  // connection (e.g. a DB GUI) holds the database, this can't get the exclusive
  // lock — log and continue rather than crash; it converts on a later clean start.
  try {
    connection.pragma('journal_mode = DELETE');
  } catch (err) {
    console.warn(
      'Impossible de passer en mode journal DELETE (une autre connexion tient la base ?) :',
      err instanceof Error ? err.message : err,
    );
  }
  return connection;
}

let sqlite = open(getConfiguredDbPath());

// `db` is intentionally a `let` (live binding): reopening the database reassigns
// it, and every module that imports `db` picks up the new connection.
export let db = drizzle(sqlite, { schema });
export type DbClient = typeof db;

/**
 * Brings the current database up to the latest schema (idempotent). Kept
 * non-fatal: if the migration journal is out of sync with the actual schema
 * (e.g. when tables were created via `drizzle-kit push`), we log and continue
 * rather than crash the whole server on startup. Critical missing pieces are
 * still applied via ensureSchemaPatches().
 */
export function runMigrations() {
  try {
    migrate(db, { migrationsFolder });
  } catch (err) {
    console.warn(
      'Migrations non appliquées (schéma probablement déjà à jour via push) :',
      err instanceof Error ? err.message : err,
    );
  }
  try {
    ensureSchemaPatches(sqlite);
  } catch (err) {
    console.error(
      'Impossible d’appliquer les correctifs de schéma :',
      err instanceof Error ? err.message : err,
    );
    throw err;
  }
}

/** Consistent single-file snapshot of the current database (includes WAL data). */
export async function backupTo(destPath: string): Promise<void> {
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  await sqlite.backup(destPath);
}

/** Closes the current connection and reopens at `newPath`, migrating it. */
export function reopenDatabase(newPath: string) {
  try {
    sqlite.close();
  } catch {
    // already closed
  }
  sqlite = open(newPath);
  db = drizzle(sqlite, { schema });
  runMigrations();
}
