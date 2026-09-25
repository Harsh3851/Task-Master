import { config } from '@/config';
import { createApiSource } from './api/apiSource';
import { createDemoSource } from './demo/demoSource';
import type { DataSource } from './source';

/** The data source chosen at build time: API when VITE_API_URL is set, demo otherwise. */
export const data: DataSource =
  config.mode === 'api' ? createApiSource(config.apiUrl) : createDemoSource();

export type { DataSource } from './source';
export { ApiError, errorMessage } from './errors';
