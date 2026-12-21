import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { configDefaults } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * The commit the app is built from, shown on the Settings page's Local tab, or null outside a
 * git checkout. Its date rather than the build's, so building one commit twice gives the same
 * app: a new build of the same code isn't offered as a new version.
 */
const readAppBuild = () => {
  try {
    const [commit, date] = execSync('git log -1 --format=%h%n%cI', { encoding: 'utf8' })
      .trim()
      .split('\n');
    return { commit, date };
  } catch {
    return null;
  }
};

/** What the unit tests run as (Vitest sets VITEST): fixed, so they need no git. */
const TEST_BUILD = { commit: 'abc1234', date: '2026-12-01T12:00:00Z' };

// https://vite.dev/config/
export default defineConfig({
  define: {
    __APP_BUILD__: JSON.stringify(process.env.VITEST ? TEST_BUILD : readAppBuild()),
  },
  plugins: [
    react(),
    VitePWA({
      // A new version waits until the user reloads (UpdatePrompt), not reloading the app under them.
      registerType: 'prompt',
      // globPatterns below already precaches the manifest's icons.
      includeManifestIcons: false,
      workbox: {
        // Precaches the app shell, the fonts and the icons in public/.
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        // The first install serves the page it was installed from at once, as with autoUpdate,
        // so the lazy editor chunks load from the cache. Updates still wait for Reload.
        clientsClaim: true,
        // API responses are not cached: they are per user and need a fresh access token.
        runtimeCaching: [
          {
            // What other apps share (share_target below) comes as a POST, for its files, which
            // only the service worker can read. It keeps it in a cache for ShareTargetPage,
            // not in the address, which would stay in the browser's history. Workbox writes
            // both functions' source into sw.js, so they can't use anything from outside them.
            urlPattern: ({ url }) => url.pathname === '/share-target',
            method: 'POST',
            handler: async ({ request }) => {
              const cache = await caches.open('share-target');
              await cache.put('/share-target', new Response(await request.formData()));
              return Response.redirect('/share-target', 303);
            },
          },
          {
            urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'images-cache',
              expiration: {
                maxEntries: 60,
                maxAgeSeconds: 30 * 24 * 60 * 60,
              },
            },
          },
        ],
      },
      manifest: {
        name: 'Memotag',
        short_name: 'Memotag',
        description: 'Write memos in markdown, tag them, and share them with others.',
        theme_color: '#000000',
        background_color: '#000000',
        display: 'fullscreen',
        start_url: '/',
        // The installed app in the system's share sheet: text, links, and markdown or text
        // files. Android goes by the MIME types, other systems may go by the extensions.
        share_target: {
          action: '/share-target',
          method: 'POST',
          enctype: 'multipart/form-data',
          params: {
            title: 'title',
            text: 'text',
            url: 'url',
            files: [
              {
                name: 'files',
                accept: ['text/markdown', 'text/plain', '.md', '.markdown', '.txt'],
              },
            ],
          },
        },
        icons: [
          { src: 'logo192.png', sizes: '192x192', type: 'image/png' },
          { src: 'logo512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
    // The plugin's virtual module only exists in its builds: tests get a stub to drive.
    alias: {
      'virtual:pwa-register/react': fileURLToPath(
        new URL('./src/test/pwaRegister.ts', import.meta.url),
      ),
    },
    // e2e/ holds the Playwright tests (npm run test:e2e).
    exclude: [...configDefaults.exclude, 'e2e/**'],
    // DndSortList's CSS modules (src/components/DndSortList/).
    css: true,
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/main.tsx',
        'src/setupTests.ts',
        // Test helpers: the MSW server, render helpers and stubs.
        'src/test/**',
        // API types copied from memotag-api.
        'src/api/generated/**',
        '**/*.d.ts',
      ],
      thresholds: {
        lines: 90,
        branches: 90,
        functions: 90,
        statements: 90,
      },
    },
  },
});
