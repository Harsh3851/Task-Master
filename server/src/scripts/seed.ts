/**
 * Resets and reloads the demo workspace.
 *   npm run seed            (uses MONGODB_URI from server/.env)
 */
import mongoose from 'mongoose';
import { config } from '../config/env';
import { logger } from '../lib/logger';
import { seedDemoWorkspace } from '../services/seed.service';

async function run() {
  if (!config.MONGODB_URI) {
    logger.error(
      'Set MONGODB_URI to seed a database (the in-memory dev DB seeds itself on start).',
    );
    process.exit(1);
  }
  await mongoose.connect(config.MONGODB_URI);
  await seedDemoWorkspace({ reset: true });
  await mongoose.disconnect();
  logger.info('Done. Log in with the "Try the demo" button.');
}

run().catch((err) => {
  logger.error({ err }, 'Seeding failed');
  process.exit(1);
});
