import type Database from 'better-sqlite3';

function tableExists(sqlite: Database.Database, name: string): boolean {
  const row = sqlite
    .prepare(`SELECT 1 AS ok FROM sqlite_master WHERE type = 'table' AND name = ?`)
    .get(name) as { ok: number } | undefined;
  return !!row;
}

function columnExists(sqlite: Database.Database, table: string, column: string): boolean {
  // table name is controlled by us, not user input
  const rows = sqlite.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  return rows.some((r) => r.name === column);
}

function addColumnIfMissing(
  sqlite: Database.Database,
  table: string,
  column: string,
  ddl: string,
): void {
  if (!tableExists(sqlite, table) || columnExists(sqlite, table, column)) {
    return;
  }
  sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
}

/**
 * Idempotent patches for schema pieces that may be missing when the Drizzle
 * journal got stuck or a migration was turned into a no-op (e.g. 0005).
 */
export function ensureSchemaPatches(sqlite: Database.Database): void {
  // --- Columns that lived in the broken 0005 duplicate migration -----------
  addColumnIfMissing(sqlite, 'assets', 'envelope', 'envelope text');
  addColumnIfMissing(sqlite, 'assets', 'isin', 'isin text');
  addColumnIfMissing(sqlite, 'family_members', 'avatar', 'avatar text');
  addColumnIfMissing(sqlite, 'family_members', 'date_of_birth', 'date_of_birth text');
  addColumnIfMissing(sqlite, 'family_members', 'annual_salary_cents', 'annual_salary_cents integer');
  addColumnIfMissing(sqlite, 'family_members', 'salary_currency', 'salary_currency text');
  addColumnIfMissing(sqlite, 'scenarios', 'hypothesis', 'hypothesis text');

  // --- Budget months (0006) ------------------------------------------------
  if (tableExists(sqlite, 'budget_categories') && !tableExists(sqlite, 'budget_months')) {
    sqlite.exec(`
      CREATE TABLE IF NOT EXISTS budget_months (
        id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        year integer NOT NULL,
        month integer NOT NULL,
        source text DEFAULT 'manual' NOT NULL,
        notes text,
        created_at integer DEFAULT (unixepoch()) NOT NULL,
        updated_at integer DEFAULT (unixepoch()) NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS budget_months_year_month_unique
        ON budget_months (year, month);
    `);
  }

  addColumnIfMissing(
    sqlite,
    'budget_lines',
    'month_id',
    'month_id integer REFERENCES budget_months(id) ON DELETE cascade',
  );

  // --- Timeline events (0007) ----------------------------------------------
  addColumnIfMissing(
    sqlite,
    'scenario_assumptions',
    'emergency_fund_floor_cents',
    'emergency_fund_floor_cents integer DEFAULT 0 NOT NULL',
  );
  addColumnIfMissing(sqlite, 'scenario_events', 'title', 'title text');
  addColumnIfMissing(sqlite, 'scenario_events', 'description', 'description text');
  addColumnIfMissing(sqlite, 'scenario_events', 'enabled', 'enabled integer DEFAULT 1 NOT NULL');

  if (tableExists(sqlite, 'scenario_events')) {
    sqlite.exec(`UPDATE scenario_events SET type = 'home_purchase' WHERE type = 'buy_home'`);
    sqlite.exec(`UPDATE scenario_events SET type = 'retirement' WHERE type = 'retire'`);
  }

  // --- Liability repayment (0008) ------------------------------------------
  addColumnIfMissing(
    sqlite,
    'liabilities',
    'repayment_type',
    "repayment_type text DEFAULT 'amortising' NOT NULL",
  );
  addColumnIfMissing(sqlite, 'liabilities', 'due_date', 'due_date text');

  // --- Budget category learning (0009) -------------------------------------
  if (!tableExists(sqlite, 'budget_category_rules')) {
    sqlite.exec(`
      CREATE TABLE IF NOT EXISTS budget_category_rules (
        id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
        match_key text NOT NULL,
        sample_label text,
        category_id integer NOT NULL REFERENCES budget_categories(id) ON DELETE cascade,
        hit_count integer DEFAULT 1 NOT NULL,
        created_at integer DEFAULT (unixepoch()) NOT NULL,
        updated_at integer DEFAULT (unixepoch()) NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS budget_category_rules_match_key_unique
        ON budget_category_rules (match_key);
    `);
  }

  // --- Onboarding (0010) ---------------------------------------------------
  const hadOnboardingCol = columnExists(sqlite, 'settings', 'onboarding_completed_at');
  addColumnIfMissing(sqlite, 'settings', 'onboarding_completed_at', 'onboarding_completed_at integer');
  if (!hadOnboardingCol && tableExists(sqlite, 'users') && tableExists(sqlite, 'settings')) {
    sqlite.exec(`
      UPDATE settings
      SET onboarding_completed_at = unixepoch()
      WHERE EXISTS (SELECT 1 FROM users LIMIT 1)
        AND onboarding_completed_at IS NULL
    `);
  }
}
