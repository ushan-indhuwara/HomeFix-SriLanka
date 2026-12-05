import 'dotenv/config';
import { loadConfig } from './config/env.js';
import { connectDatabase } from './db/mongo.js';
import { buildRepositories, createApp } from './app.js';

const config = loadConfig();
const db = await connectDatabase(config.mongodbUri, config.dbName);
const repositories = buildRepositories(db.collections);

const { app, services } = createApp({
  config,
  repositories,
  ping: db.ping,
});

const bootstrapResult = await services.authService.bootstrapAdmin(config.adminBootstrap);
if (bootstrapResult.created) {
  console.log(JSON.stringify({ event: 'ADMIN_BOOTSTRAPPED', email: bootstrapResult.email }));
}

const server = app.listen(config.port, () => {
  console.log(`HomeFix Node API listening on port ${config.port}`);
});

async function shutdown() {
  server.close();
  await db.close();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
