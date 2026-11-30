import { afterAll, afterEach, beforeAll } from 'vitest';
import { cleanup, configure } from '@testing-library/react';
// Registers the jest-dom matchers on Vitest's `expect` and adds their types.
import '@testing-library/jest-dom/vitest';
import { server } from './test/server';
import { resetMockApi } from './test/handlers';
import { tokenStore } from './api/tokenStore';
import { installDomPolyfills } from './test/domPolyfills';

installDomPolyfills();

// Memos load Milkdown lazily, and its first import in a test file can take over a
// second under coverage, past the 1 s that findBy and waitFor wait by default.
configure({ asyncUtilTimeout: 3000 });

// Every request must hit a handler: an unexpected call fails the test.
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));

afterEach(() => {
  cleanup();
  server.resetHandlers();
  resetMockApi();
  tokenStore.clear();
});

afterAll(() => server.close());
