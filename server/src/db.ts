import mongoose from 'mongoose';
import { config } from './config/env';
import { logger } from './lib/logger';

let stopMemoryServer: (() => Promise<unknown>) | null = null;

/**
 * Connects to MONGODB_URI. In development, when no URI is configured, an
 * in-memory MongoDB (mongodb-memory-server) is started instead so the API can
 * run without any database installed.
 */
export async function connectDatabase(): Promise<{ inMemory: boolean }> {
  mongoose.set('strictQuery', true);
  let uri = config.MONGODB_URI;
  let inMemory = false;

  if (!uri) {
    if (config.NODE_ENV === 'production') throw new Error('MONGODB_URI is required in production');
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const server = await MongoMemoryServer.create();
    stopMemoryServer = () => server.stop();
    uri = server.getUri('taskmaster');
    inMemory = true;
    logger.warn('MONGODB_URI not set - using an in-memory MongoDB (data is lost on restart)');
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  logger.info({ inMemory }, 'Connected to MongoDB');
  return { inMemory };
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  await stopMemoryServer?.();
}
