import { createApp } from './app';
import { config } from './config/env';
import { connectDatabase, disconnectDatabase } from './db';
import { logger } from './lib/logger';
import { ensureDemoWorkspace } from './services/seed.service';

async function main() {
  const { inMemory } = await connectDatabase();
  if (config.SEED_DEMO_ON_START || inMemory) await ensureDemoWorkspace();

  const server = createApp().listen(config.PORT, () => {
    logger.info(`Task Master API listening on http://localhost:${config.PORT}`);
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Shutting down');
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  logger.fatal({ err }, 'Failed to start server');
  process.exit(1);
});
