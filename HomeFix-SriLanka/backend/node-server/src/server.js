import 'dotenv/config';
import nodemailer from 'nodemailer';
import { createPasswordResetEmailService } from './services/password-reset-email.service.js';
import { loadConfig } from './config/env.js';
import { connectDatabase } from './db/mongo.js';
import { buildRepositories, createApp } from './app.js';
import { MARKETPLACE_EXPIRY_INTERVAL_MS } from './constants/marketplace.js';

const config = loadConfig();
const db = await connectDatabase(config.mongodbUri, config.dbName);
const repositories = buildRepositories(db.collections, db.client);

const { app, services } = createApp({
  config,
  repositories,
  resetEmailService: config.resetMail && createPasswordResetEmailService({
    transport: nodemailer.createTransport(config.resetMail.smtpUrl),
    from: config.resetMail.from,
    frontendOrigin: config.frontendOrigin,
  }),
  ping: db.ping,
});

const bootstrapResult = await services.authService.bootstrapAdmin(config.adminBootstrap);
if (bootstrapResult.created) {
  console.log(JSON.stringify({ event: 'ADMIN_BOOTSTRAPPED', email: bootstrapResult.email }));
}

const server = app.listen(config.port, () => {
  console.log(`HomeFix Node API listening on port ${config.port}`);
});

async function expireMarketplaceRecords() {
  try {
    const result = await services.marketplaceExpiryService.expireStale();
    if (result.requests || result.quotations) {
      console.log(JSON.stringify({
        event: 'MARKETPLACE_RECORDS_EXPIRED',
        requests: result.requests,
        quotations: result.quotations,
      }));
    }
  } catch (error) {
    console.error(JSON.stringify({
      event: 'MARKETPLACE_EXPIRY_FAILED',
      error: error?.name || 'Error',
    }));
  }
}

void expireMarketplaceRecords();
const marketplaceExpiryTimer = setInterval(expireMarketplaceRecords, MARKETPLACE_EXPIRY_INTERVAL_MS);
marketplaceExpiryTimer.unref();

async function shutdown() {
  clearInterval(marketplaceExpiryTimer);
  server.close();
  await db.close();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
