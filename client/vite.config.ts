/// <reference types="vitest" />
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// `--mode pages` builds for GitHub Pages: served from /Task-Master/ and written
// to the repository root (see scripts/build-pages.mjs).
// `--mode api` (used by `npm run dev` at the root) points the client at the
// local API unless VITE_API_URL is already set.
export default defineConfig(({ mode }) => {
  const pages = mode === 'pages';
  if (mode === 'api') process.env.VITE_API_URL ??= 'http://localhost:4000';
  return {
    base: pages ? '/Task-Master/' : '/',
    plugins: [react()],
    resolve: {
      alias: { '@': resolve(__dirname, 'src') },
    },
    server: { port: 5173 },
    // The Pages build copies public/ itself (outDir is the repo root).
    publicDir: pages ? false : 'public',
    build: {
      ...(pages
        ? { outDir: resolve(__dirname, '..'), emptyOutDir: false, assetsDir: 'assets' }
        : { outDir: 'dist' }),
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            data: ['@tanstack/react-query', 'zod', 'react-hook-form', '@hookform/resolvers'],
            ui: ['@radix-ui/react-dialog', '@radix-ui/react-dropdown-menu', 'sonner'],
            dnd: ['@dnd-kit/core', '@dnd-kit/sortable', '@dnd-kit/utilities'],
            markdown: ['react-markdown', 'remark-gfm'],
          },
        },
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      css: false,
    },
  };
});
