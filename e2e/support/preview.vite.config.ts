import { defineConfig, mergeConfig } from 'vite';
import baseConfig from '../../vite.config';
import { API_URL } from './api';

/**
 * The app's production build, for the spec about updating it (`e2e/support/preview.ts`). Two
 * builds differ only in `E2E_BUILD_ID`, written into index.html, which the service worker
 * precaches: a new id is a new version, and a page shows which one it runs.
 */
const buildId = process.env.E2E_BUILD_ID ?? 'e2e';

/** Ends a hold of the precache downloads; nothing while none is on. */
let endHold: (() => void) | null = null;
let hold = Promise.resolve();

export default mergeConfig(
  baseConfig,
  defineConfig({
    plugins: [
      {
        name: 'e2e-build-id',
        transformIndexHtml: (html) =>
          html.replace('</head>', `<meta name="e2e-build" content="${buildId}" /></head>`),
      },
      {
        // GET /__e2e/hold holds back /index.html until GET /__e2e/release, so a test can see a
        // new version installing: it is the one file of a new build the service worker
        // downloads (the others keep their names), and pages ask for / instead. Playwright's
        // routing doesn't reach the worker's requests.
        name: 'e2e-hold-install',
        configurePreviewServer: (server) => {
          server.middlewares.use((request, response, next) => {
            if (request.url === '/__e2e/hold') {
              hold = new Promise((done) => (endHold = done));
              response.end();
            } else if (request.url === '/__e2e/release') {
              endHold?.();
              response.end();
            } else if (request.url === '/index.html') {
              void hold.then(() => next());
            } else {
              next();
            }
          });
        },
      },
    ],
    // The build calls the API at /api (VITE_API_URL), so the preview forwards it there: the API
    // allows only the dev server's origin (CORS), and this way the calls are same-origin.
    preview: {
      proxy: {
        '/api': { target: API_URL, changeOrigin: true, rewrite: (path) => path.slice(4) },
      },
    },
  }),
);
