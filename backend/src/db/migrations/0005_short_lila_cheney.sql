-- No-op. A prior drizzle-kit generation duplicated 0003/0004 (CREATE TABLE budget_*,
-- scenarios, ALTER family_members, etc.). Those objects already exist on databases
-- that applied 0003/0004 — re-running the CREATE broke the migrator and blocked 0006.
-- Keep this file so journal indices stay stable; real schema changes live in 0006+.
SELECT 1;
