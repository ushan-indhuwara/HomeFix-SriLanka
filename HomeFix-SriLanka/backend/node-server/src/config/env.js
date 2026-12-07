import path from 'node:path';

export function loadConfig(env = process.env) {
  const port = Number(env.PORT || 8080);
  const dbName = env.MONGODB_DB_NAME || 'homefix';
  const jwtTtlSeconds = Number(env.HOMEFIX_JWT_TTL_SECONDS || 7200);
  const secretText = env.HOMEFIX_JWT_SECRET || '';
  let jwtKey;
  try {
    jwtKey = Buffer.from(secretText, 'base64');
  } catch {
    jwtKey = Buffer.alloc(0);
  }

  if (jwtKey.length < 32) {
    throw new Error('HOMEFIX_JWT_SECRET must be Base64 containing at least 32 bytes.');
  }
  if (!Number.isFinite(jwtTtlSeconds) || jwtTtlSeconds < 60) {
    throw new Error('HOMEFIX_JWT_TTL_SECONDS must be at least 60.');
  }
  if (!env.MONGODB_URI) {
    throw new Error('MONGODB_URI is required.');
  }

  const adminEmail = env.HOMEFIX_ADMIN_EMAIL ? String(env.HOMEFIX_ADMIN_EMAIL).trim().toLowerCase() : null;
  const adminPassword = env.HOMEFIX_ADMIN_PASSWORD ? String(env.HOMEFIX_ADMIN_PASSWORD) : null;
  if ((adminEmail && !adminPassword) || (!adminEmail && adminPassword)) {
    throw new Error('Both HOMEFIX_ADMIN_EMAIL and HOMEFIX_ADMIN_PASSWORD must be set together.');
  }
  if (adminPassword && adminPassword.length < 12) {
    throw new Error('HOMEFIX_ADMIN_PASSWORD must be at least 12 characters.');
  }

  const smtpUrl = env.HOMEFIX_SMTP_URL?.trim();
  const mailFrom = env.HOMEFIX_MAIL_FROM?.trim();
  if (Boolean(smtpUrl) !== Boolean(mailFrom)) {
    throw new Error('Set HOMEFIX_SMTP_URL and HOMEFIX_MAIL_FROM together.');
  }
  if (smtpUrl && !/^smtps?:\/\//i.test(smtpUrl)) {
    throw new Error('HOMEFIX_SMTP_URL must use smtp or smtps.');
  }

  return {
    resetMail: smtpUrl ? { smtpUrl, from: mailFrom } : null,
    port,
    mongodbUri: env.MONGODB_URI,
    dbName,
    uploadDirectory: path.resolve(env.HOMEFIX_UPLOAD_DIR || 'private-uploads'),
    jwtKey,
    jwtTtlSeconds,
    frontendOrigin: env.HOMEFIX_FRONTEND_ORIGIN || 'http://localhost:5173',
    exposeDevResetToken: String(env.HOMEFIX_EXPOSE_DEV_RESET_TOKEN || '').toLowerCase() === 'true',
    paymentProvider: String(env.HOMEFIX_PAYMENT_PROVIDER || 'SIMULATED').trim().toUpperCase() || 'SIMULATED',
    adminBootstrap: adminEmail && adminPassword ? { email: adminEmail, password: adminPassword } : null,
  };
}
