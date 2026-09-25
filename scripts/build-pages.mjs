#!/usr/bin/env node
/**
 * Builds the client for GitHub Pages and writes it to the repository root,
 * which is what Pages serves for this repo (`/Task-Master/`).
 *
 *   npm run build:pages                      -> demo mode (localStorage)
 *   VITE_API_URL=https://api... npm run build:pages   -> talks to a deployed API
 */
import { execSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Remove the previous build (and the original static mock-up) from the root.
for (const entry of ['index.html', 'assets', '404.html', 'favicon.svg']) {
  rmSync(resolve(root, entry), { recursive: true, force: true });
}

execSync('npm run build:pages -w client', { cwd: root, stdio: 'inherit' });

// Static files from client/public (favicon etc.).
cpSync(resolve(root, 'client/public'), root, { recursive: true });
// HashRouter handles routing; 404.html is a safety net for mistyped paths.
copyFileSync(resolve(root, 'index.html'), resolve(root, '404.html'));
// Serve files as-is (no Jekyll processing of the build output).
writeFileSync(resolve(root, '.nojekyll'), '');

if (!existsSync(resolve(root, 'assets'))) {
  console.error('Build output is missing the assets/ directory');
  process.exit(1);
}
const mode = process.env.VITE_API_URL ? `api (${process.env.VITE_API_URL})` : 'demo';
console.warn(`\nGitHub Pages build written to the repository root in ${mode} mode.`);
