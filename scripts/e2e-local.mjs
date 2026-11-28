// Runs the end-to-end tests against a throwaway MariaDB in Docker instead of the database in
// the API's .env: starts e2e/compose.yml, applies the API's migrations, runs Playwright with
// the API pointed at it, and removes the database again.
//
//   npm run test:e2e:local                       all tests
//   npm run test:e2e:local -- e2e/auth.spec.ts   any Playwright arguments, such as a file or --ui
//   npm run test:e2e:local -- --keep-db          leaves the database running for the next run
//
// Needs Docker. The API is found in ../insane-node-rest-api, or set API_DIR.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const apiDir = resolve(root, process.env.API_DIR ?? '../insane-node-rest-api');
const prismaCli = resolve(apiDir, 'node_modules/prisma/build/index.js');
const playwrightCli = resolve(root, 'node_modules/@playwright/test/cli.js');
const compose = ['compose', '-f', resolve(root, 'e2e/compose.yml')];

const args = process.argv.slice(2);
const keepDb = args.includes('--keep-db');
const playwrightArgs = args.filter((arg) => arg !== '--keep-db');

if (!existsSync(prismaCli)) {
  console.error(`No insane-node-rest-api with installed dependencies in ${apiDir}.`);
  console.error('Check it out next to this repo and run `npm install` there, or set API_DIR.');
  process.exit(1);
}

// The same values as e2e/compose.yml. The API's .env is still read for the rest (JWT secrets
// and so on), but dotenv never overrides variables that are already set.
const env = {
  ...process.env,
  DATABASE_HOST: '127.0.0.1',
  DATABASE_PORT: process.env.E2E_DB_PORT ?? '3307',
  DATABASE_USER: 'root',
  DATABASE_PASSWORD: 'e2e',
  DATABASE_NAME: 'memotag_e2e',
  SHADOW_DATABASE_NAME: 'memotag_e2e_shadow',
  ACCESS_LOG_ENABLED: 'false',
  RATE_LIMIT_ENABLED: 'false',
  // playwright.config.ts then starts its own API instead of using one already running,
  // which could be connected to another database.
  E2E_DB: 'docker',
};

/** Runs a command, showing its output. Returns its exit code. */
const run = (command, commandArgs, options = {}) => {
  const result = spawnSync(command, commandArgs, { stdio: 'inherit', env, ...options });
  if (result.error) throw result.error;
  return result.status ?? 1;
};

// Ctrl+C also reaches the child processes; this process stays alive to remove the database.
process.on('SIGINT', () => {});

console.log('Starting the database (e2e/compose.yml)...');
if (run('docker', [...compose, 'up', '--detach', '--wait']) !== 0) {
  console.error('Could not start the database. Is Docker running?');
  process.exit(1);
}

let status = 1;
try {
  console.log('Applying the API migrations...');
  if (run(process.execPath, [prismaCli, 'migrate', 'deploy'], { cwd: apiDir }) === 0) {
    status = run(process.execPath, [playwrightCli, 'test', ...playwrightArgs], { cwd: root });
  }
} finally {
  if (keepDb) {
    console.log('The database keeps running; `docker compose -f e2e/compose.yml down` removes it.');
  } else {
    run('docker', [...compose, 'down']);
  }
}
process.exit(status);
