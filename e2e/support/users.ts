/** A user the tests register. The password is derived from the username (see passwordFor). */
export type TestUser = {
  username: string;
  email: string;
  /** null registers without a display name. */
  displayName: string | null;
  password: string;
};

/** A test user that is registered, with the uuid the API gave it. */
export type RegisteredUser = TestUser & { uuid: string };

/** Every test user's username starts with this; `npm run test:e2e:cleanup` deletes them all. */
export const USERNAME_PREFIX = 'e2e_';

/**
 * Test users' passwords follow from their usernames, so the cleanup script can sign in as
 * users a stopped run left behind and delete them. Only ever use this against a test database.
 * The username is reversed because a password may not contain it. With "Pw-" in front, the
 * password also has a lowercase and an uppercase letter, a digit (the "2" of "e2e") and a symbol,
 * and is at least 12 characters long, as the API's password rules require.
 */
export const passwordFor = (username: string) => `Pw-${[...username].reverse().join('')}`;

// Unique per worker process: the start time, plus the worker index and a counter per user.
const run = Date.now().toString(36);
let counter = 0;

/**
 * A new, unique user (not registered yet). `key` names its part in the test, such as
 * "author". The display name is unique too, so a heading can be matched exactly.
 */
export const makeUser = (
  workerIndex: number,
  key: string,
  displayName?: string | null,
): TestUser => {
  const id = `${run}_${workerIndex}${(counter++).toString(36)}`;
  const username = `${USERNAME_PREFIX}${id}_${key}`;
  return {
    username,
    email: `${username}@example.com`,
    displayName: displayName === undefined ? `E2E ${key} ${id}` : displayName,
    password: passwordFor(username),
  };
};

/** How the app shows a user in the assign dialog and the "Shared with" list. */
export const userLabel = (user: TestUser) =>
  user.displayName ? `${user.displayName} (@${user.username})` : `@${user.username}`;

/** The name the Profile tab's heading shows, and the Welcome page greets the user by. */
export const shownName = (user: TestUser) => user.displayName ?? user.username;
