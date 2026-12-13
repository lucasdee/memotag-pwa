import { afterAll, afterEach, beforeAll } from 'vitest';
import { cleanup, configure } from '@testing-library/react';
// Registers the jest-dom matchers on Vitest's `expect` and adds their types.
import '@testing-library/jest-dom/vitest';
import { server } from './test/server';
import { resetMockApi } from './test/handlers';
import { tokenStore } from './api/tokenStore';
import { installDomPolyfills } from './test/domPolyfills';
import i18n, { initI18n } from './i18n/i18n';
import { forgetStoredFlags } from './hooks/useStoredFlag';

installDomPolyfills();

// The app's texts, as main.tsx loads them before rendering.
await initI18n();

// Memos load Milkdown (and CodeMirror) lazily, and the first import in a test file can
// take seconds under coverage with every worker busy, past the 1 s that findBy and
// waitFor wait by default.
configure({ asyncUtilTimeout: 5000 });

// Every request must hit a handler: an unexpected call fails the test.
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));

afterEach(async () => {
  cleanup();
  // Back to jsdom's browser language, for a test that switched to Polish.
  await i18n.changeLanguage('en');
  server.resetHandlers();
  resetMockApi();
  tokenStore.clear();
  // The markdown editor remembers its mode there, and the app its theme and language.
  localStorage.clear();
  forgetStoredFlags();
});

afterAll(() => server.close());
