// Direct access to the test database, for what no endpoint offers: making a test user an admin,
// which only an admin can do through the API, and skipping the pause between emailed codes.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { createConnection } from 'mariadb';
import type { Role } from '../../src/api/types';
import { USERNAME_PREFIX } from './users';

/**
 * The connection the API uses. CI and `npm run test:e2e:local` set DATABASE_* for the API and
 * Playwright alike; `npm run test:e2e` leaves them in the API's .env, read here the same way.
 */
const databaseSettings = () => {
  let vars: NodeJS.ProcessEnv = process.env;
  if (!vars.DATABASE_HOST) {
    const apiDir = resolve(process.env.API_DIR ?? '../memotag-api');
    vars = { ...parseEnv(readFileSync(resolve(apiDir, '.env'), 'utf8')), ...process.env };
  }
  return {
    host: vars.DATABASE_HOST,
    port: Number(vars.DATABASE_PORT ?? 3306),
    user: vars.DATABASE_USER,
    password: vars.DATABASE_PASSWORD,
    database: vars.DATABASE_NAME,
  };
};

/** Sets a test user's global role, such as ADMIN, which lets them change the system settings. */
export const setGlobalRole = async (username: string, role: Role) => {
  // Guards the one write the tests make outside the API against touching a real user.
  if (!username.startsWith(USERNAME_PREFIX)) throw new Error(`Not a test user: ${username}`);
  const connection = await createConnection(databaseSettings());
  try {
    const { affectedRows } = (await connection.query(
      'UPDATE users SET role = ? WHERE username = ?',
      [role, username],
    )) as { affectedRows: number };
    if (affectedRows !== 1) throw new Error(`No user ${username} to make ${role}`);
  } finally {
    await connection.end();
  }
};

/**
 * Lets the API send a test user a new code that confirms their email address at once. It sends
 * none for a minute after the last, a pause the tests shouldn't wait for, and measures it from
 * the code's expiry: moving the expiry a minute earlier is a code sent a minute earlier.
 */
export const endResendPause = async (username: string) => {
  if (!username.startsWith(USERNAME_PREFIX)) throw new Error(`Not a test user: ${username}`);
  const connection = await createConnection(databaseSettings());
  try {
    const { affectedRows } = (await connection.query(
      `UPDATE users SET emailCodeExpiresAt = emailCodeExpiresAt - INTERVAL 1 MINUTE
       WHERE username = ? AND emailVerifiedAt IS NULL`,
      [username],
    )) as { affectedRows: number };
    if (affectedRows !== 1) throw new Error(`${username} isn't waiting for a code`);
  } finally {
    await connection.end();
  }
};
