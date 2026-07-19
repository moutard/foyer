import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseInfoDTO } from '@finance/shared';
import { AppError } from '../utils/AppError';

const dataDir = path.join(__dirname, '../../data');
const configPath = path.join(dataDir, 'config.json');
const defaultDbPath = path.join(dataDir, 'finance.sqlite');

interface DbConfig {
  databasePath?: string;
}

function readConfig(): DbConfig {
  try {
    return JSON.parse(fs.readFileSync(configPath, 'utf8')) as DbConfig;
  } catch {
    return {};
  }
}

/**
 * Resolves where the SQLite file lives. Precedence: a custom path saved in
 * config.json (set from the Settings page) → the DATABASE_PATH env var → the
 * built-in default. The config file is local to each machine (never synced),
 * so different computers can point at their own Dropbox/iCloud mount path.
 */
export function getConfiguredDbPath(): string {
  // Hard override (used by tests) — must win over the UI-saved config so tests
  // never touch the real database.
  if (process.env.DATABASE_PATH_OVERRIDE) return path.resolve(process.env.DATABASE_PATH_OVERRIDE);
  const fromConfig = readConfig().databasePath;
  if (fromConfig) return path.resolve(fromConfig);
  if (process.env.DATABASE_PATH) return path.resolve(process.env.DATABASE_PATH);
  return defaultDbPath;
}

/** True when no custom path has been chosen from the UI (config.json absent). */
export function isDefaultLocation(): boolean {
  return !readConfig().databasePath;
}

export function getDatabaseInfo(): DatabaseInfoDTO {
  const p = getConfiguredDbPath();
  let exists = false;
  let sizeBytes = 0;
  try {
    const st = fs.statSync(p);
    exists = true;
    sizeBytes = st.size;
  } catch {
    // file not created yet
  }
  let dirWritable = false;
  try {
    fs.accessSync(path.dirname(p), fs.constants.W_OK);
    dirWritable = true;
  } catch {
    // parent dir missing or not writable
  }
  return { path: p, exists, sizeBytes, dirWritable, isDefault: isDefaultLocation() };
}

/**
 * Validates a candidate database path (absolute, parent dir exists & writable)
 * and reports whether a database already lives there. The actual copy of the
 * current database (when the target is new) is done by the caller via SQLite's
 * backup API so WAL contents are included.
 */
export function prepareTargetPath(rawPath: string): { path: string; exists: boolean } {
  const newPath = path.resolve(rawPath.trim());
  const dir = path.dirname(newPath);

  if (!fs.existsSync(dir)) {
    throw AppError.badRequest(`Le dossier n'existe pas : ${dir}`);
  }
  try {
    fs.accessSync(dir, fs.constants.W_OK);
  } catch {
    throw AppError.badRequest(`Le dossier n'est pas accessible en écriture : ${dir}`);
  }

  return { path: newPath, exists: fs.existsSync(newPath) };
}

/** Persists the chosen database path to config.json. */
export function saveDbPath(resolvedPath: string): void {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(configPath, JSON.stringify({ databasePath: resolvedPath }, null, 2));
}

/** Reverts to the default/env location (does not delete any data file). */
export function resetDatabaseLocation(): { path: string } {
  try {
    fs.unlinkSync(configPath);
  } catch {
    // no custom config to remove
  }
  return { path: getConfiguredDbPath() };
}
