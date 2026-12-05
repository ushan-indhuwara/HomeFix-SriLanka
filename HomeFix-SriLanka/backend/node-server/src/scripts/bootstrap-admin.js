import 'dotenv/config';
import { loadConfig } from '../config/env.js';
import { connectDatabase } from '../db/mongo.js';
import { createUserRepository } from '../repositories/user.repository.js';
import { createAuthService } from '../services/auth.service.js';

const config = loadConfig();

if (!config.adminBootstrap) {
  throw new Error(
    'Set both HOMEFIX_ADMIN_EMAIL and HOMEFIX_ADMIN_PASSWORD before bootstrapping an admin.',
  );
}

const db = await connectDatabase(config.mongodbUri, config.dbName);

try {
  const authService = createAuthService({
    userRepository: createUserRepository(db.collections.users),
    jwtKey: config.jwtKey,
    jwtTtlSeconds: config.jwtTtlSeconds,
  });

  const result = await authService.bootstrapAdmin(config.adminBootstrap);
  console.log(JSON.stringify({
    event: result.created ? 'ADMIN_BOOTSTRAPPED' : 'ADMIN_BOOTSTRAP_SKIPPED',
    email: result.email || config.adminBootstrap.email,
    reason: result.reason,
  }));
} finally {
  await db.close();
}
