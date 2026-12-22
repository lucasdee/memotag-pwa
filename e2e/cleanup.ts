// Deletes the test users (usernames starting with e2e_) that stopped runs left behind, with
// their memos, through the API at E2E_API_URL (default http://localhost:3000). That API must
// be running, with RATE_LIMIT_ENABLED=false when there are many: every user costs a login.
//
//   npm run test:e2e:cleanup
//
// Only needed with the database in the API's .env (npm run test:e2e): the tests delete their
// own users, and the Docker database of npm run test:e2e:local is gone after every run.
import { request } from '@playwright/test';
import type { UserSummary } from '../src/api/types';
import { API_URL, deleteAccount, login, register } from './support/api.ts';
import { makeUser, passwordFor, USERNAME_PREFIX, type TestUser } from './support/users.ts';

const PAGE_SIZE = 50;

const api = await request.newContext();

/** The usernames of all test users but the caller's, through GET /users. */
const findTestUsers = async (accessToken: string) => {
  const usernames: string[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const response = await api.get(`${API_URL}/users`, {
      headers: { Connection: 'close', Authorization: `Bearer ${accessToken}` },
      params: { search: USERNAME_PREFIX, limit: PAGE_SIZE, offset },
    });
    if (!response.ok()) throw new Error(`Listing users: ${response.status()}`);
    const page = (await response.json()) as UserSummary[];
    // The search also matches display names, and "_" anywhere: keep only test usernames.
    usernames.push(
      ...page.map((user) => user.username).filter((name) => name.startsWith(USERNAME_PREFIX)),
    );
    if (page.length < PAGE_SIZE) return usernames;
  }
};

// A test user of its own, to search with: GET /users needs a signed-in caller.
const sweeper = makeUser(0, 'cleanup');
let status = 0;
try {
  await register(api, sweeper);
  try {
    const auth = await login(api, sweeper);
    if (!auth) throw new Error(`Could not log in ${sweeper.username}`);
    const usernames = await findTestUsers(auth.accessToken);
    console.log(`Found ${usernames.length} test users at ${API_URL}.`);

    const skipped: string[] = [];
    for (const username of usernames) {
      const user: TestUser = {
        username,
        email: '',
        displayName: null,
        password: passwordFor(username),
      };
      if (await deleteAccount(api, user)) console.log(`deleted ${username}`);
      else skipped.push(username);
    }
    console.log(`Deleted ${usernames.length - skipped.length} test users.`);
    if (skipped.length) {
      // Made before passwords followed from usernames, such as by the old E2E scripts, or
      // before passwordFor changed to meet the API's password rules.
      console.log(`Skipped ${skipped.length} whose password isn't passwordFor(username):`);
      for (const username of skipped) console.log(`  ${username}`);
    }
  } finally {
    await deleteAccount(api, sweeper);
  }
} catch (error) {
  status = 1;
  console.error(error instanceof Error ? error.message : error);
  if (error instanceof Error && / 429 /.test(error.message)) {
    console.error('The API limits logins: start it with RATE_LIMIT_ENABLED=false.');
  } else if (error instanceof Error && /ECONNREFUSED/.test(error.message)) {
    console.error(`No API at ${API_URL}: start memotag-api first.`);
  }
} finally {
  await api.dispose();
}
process.exit(status);
