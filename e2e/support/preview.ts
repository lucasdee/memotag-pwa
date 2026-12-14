import { execFile, spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { promisify } from 'node:util';

const VITE = resolve('node_modules/vite/bin/vite.js');
const CONFIG = resolve('e2e/support/preview.vite.config.ts');

/**
 * Builds the app for production into `outDir`, as version `buildId` (shown by the page's
 * `meta[name="e2e-build"]`). The dev server the other specs use registers no service worker,
 * so updating the app can only be tested on a build.
 */
export const buildApp = async (outDir: string, buildId: string) => {
  await promisify(execFile)(
    process.execPath,
    [VITE, 'build', '--config', CONFIG, '--outDir', outDir, '--emptyOutDir', '--logLevel', 'warn'],
    { env: { ...process.env, VITE_API_URL: '/api', E2E_BUILD_ID: buildId } },
  );
};

/** A port no one listens on, so specs running side by side get one each. */
const freePort = () =>
  new Promise<number>((done, fail) => {
    const server = createServer().listen(0, () => {
      const { port } = server.address() as { port: number };
      server.close(() => done(port));
    });
    server.on('error', fail);
  });

/**
 * Serves what `buildApp` wrote to `outDir` with `vite preview`, which reads it from disk on
 * every request: building again replaces the app being served. Resolves once it answers.
 */
export const serveApp = async (outDir: string) => {
  const port = await freePort();
  const server = spawn(
    process.execPath,
    [
      VITE,
      'preview',
      '--config',
      CONFIG,
      '--outDir',
      outDir,
      '--port',
      String(port),
      '--strictPort',
    ],
    { stdio: 'ignore' },
  );
  const url = `http://localhost:${port}`;
  const stop = () => void server.kill();
  for (let tries = 0; ; tries++) {
    try {
      if ((await fetch(url)).ok) return { url, stop };
    } catch {
      // Not listening yet.
    }
    if (tries === 100 || server.exitCode !== null) {
      stop();
      throw new Error(`vite preview did not start on ${url}`);
    }
    await new Promise((wait) => setTimeout(wait, 200));
  }
};
