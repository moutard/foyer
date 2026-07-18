import { createApp } from './app';
import { config } from './config';
import { runMigrations } from './db/client';
import { getConfiguredDbPath } from './db/location';

// Ensure the schema is present (handles a fresh or externally-synced database).
runMigrations();
console.log(`Database: ${getConfiguredDbPath()}`);

const app = createApp();

app.listen(config.port, () => {
  console.log(`Backend listening on http://localhost:${config.port}`);
});
