# Deployment

How the built app is hosted, and how `main` reaches the `test` and `production` servers.

## Hosting

The app is a static site: `npm run build` writes it to `dist/`. On hosting with Apache or LiteSpeed (typical shared hosting with Node support), deploy the API as its own Node app on a subdomain:

| Part | Address (example)       | What runs there                                   |
| ---- | ----------------------- | ------------------------------------------------- |
| App  | `https://myapp.com`     | the contents of `dist/`, in the domain's web root |
| API  | `https://api.myapp.com` | memotag-api, as a Node app                        |

1. API: set `NODE_ENV=production` (the refresh cookie is then `Secure`, so both need HTTPS) and `CORS_ORIGIN=https://myapp.com`.
2. App: build with the API's address, e.g. `VITE_API_URL=https://api.myapp.com` in `.env.production.local`. It is built into the code, so changing it needs a new build. Upload the contents of `dist/`, including the hidden `.htaccess`.

The two are different hosts of one site, so the browser still sends the refresh-token cookie (`SameSite=Strict`). The API must be on a subdomain of the app's domain: on another domain the cookie isn't sent and sessions don't last.

`dist/.htaccess` (copied from `public/.htaccess`) needs `mod_rewrite` and `AllowOverride FileInfo`, both usual on shared hosting:

- Page URLs such as `/memos/<uuid>` exist only in the app, so any path that isn't a file answers with `index.html` and the router shows the page: links, reloads and shared links all work. A missing file in `assets/` stays a 404.
- A POST to `/share-target` is sent on to that page (303). What other apps share is posted there for the service worker; without one, the share is lost, but an empty new memo opens instead of an error.
- `index.html` and `sw.js` are sent with `Cache-Control: no-cache`, so browsers check them on every visit and a new release reaches users. The files in `assets/` have a hash in their names and can be cached.

The app must be at the root of its domain: under a subfolder it would also need Vite's `base` and the router's `basename`.

## Automatic deployment

`.github/workflows/deploy.yml` deploys `main` to two GitHub Environments, `test` and `production`. It starts after every successful CI run of a push to `main`, deploys to `test`, and then, after approval in the `production` environment, to production. Each deployment (`deploy-environment.yml`) builds with the environment's `VITE_API_URL` and uploads `dist/` over explicit FTPS in an order that never serves a page whose files are missing: `assets/` first, without deleting older files that open tabs may still load, then the other files, `index.html`, and `sw.js` last. It then checks that the server returns the `index.html` and `sw.js` just built, every asset `index.html` loads, and `index.html` for a page URL. Finally it deletes the hashed files (`assets/` and `workbox-*.js`) that none of the last three releases loads. Each release records its files in a list in `.releases/` on the server; nothing is deleted until three releases are recorded.

To redeploy or roll back, run the workflow by hand (Actions → Deploy → Run workflow) with the commit to deploy; it must be on `main`. Deploy API changes first: the app's production deployment should follow the API release it needs.

### Settings per environment

Each GitHub Environment (`test`, `production`) holds these:

| Name                               | Kind     | Used for                                                                 |
| ---------------------------------- | -------- | ------------------------------------------------------------------------ |
| `VITE_API_URL`                     | variable | The API's address, compiled into the build; an empty one fails the build |
| `APP_URL`                          | variable | The app's address, for the checks after the upload                       |
| `FTP_HOST`, `FTP_USER`, `FTP_PASS` | secret   | The FTPS upload                                                          |
| `FTP_PORT`                         | variable | The FTPS upload                                                          |
| `DEPLOY_PATH`                      | secret   | The web root on the server                                               |

A new build-time setting (`VITE_*`) must be added to the build step of `deploy-environment.yml` and to both environments.

### How a release reaches users

1. A pull request merges, CI passes on `main`, and the deployment uploads the release to `test`, then, after approval, to `production`.
2. The upload puts the new hashed files beside the old ones, then `index.html`, then `sw.js`. A page loaded during the upload gets either the old release or the new one, whole.
3. Open apps find the new `sw.js` when a page loads, and at least once an hour. The new version installs in the background, and the app asks to reload now or later (see [pwa.md](pwa.md)).
4. Tabs that stay on the old version keep working: its hashed files stay on the server for the next 3 releases.

## Findings

What we ran into, and why things are the way they are:

- **`workflow_run`, not a step in CI.** The deployment starts after CI's run has finished, so CI's `cancel-in-progress` (a newer push cancels an older run) can never stop an upload halfway. It deploys the commit CI tested, not the tip of `main`.
- **`secrets: inherit`** in `deploy.yml`: without it, the called workflow gets none of the environment's secrets.
- **One build per environment.** `VITE_API_URL` is compiled into the bundle, so each environment gets its own build. An empty one fails, rather than silently building an app that calls `localhost`.
- **The upload order matters.** `assets/` goes first, without deleting anything, as tabs on the previous release still load its lazy chunks (the markdown editors) on demand. `sw.js` goes last: the service worker precaches `index.html`, and one installed before the new `index.html` was up would keep the old page as the new release's.
- **The release check asks for exactly the files just built:** `index.html`, `sw.js`, every asset `index.html` loads, and the app's `index.html` for a page URL. That last check exists because the hosting once ignored `.htaccess`, and shared links and reloads of any page but `/` answered 404 until it was fixed (2026-12-10).
- **Hashed files piled up,** about 2 MB a release. Each release now records its hashed files in `.releases/` on the server, and once it is served, the files none of the last 3 releases loads are deleted. Nothing is deleted while fewer than 3 are recorded, or when the current release's own files aren't all among those kept. A rollback records the older commit as the newest release, so its files are kept.
- **A UTF-8 BOM at the start of `.htaccess`** makes Apache reject the file and answer every request with a 500. The file's header says to save it without one.
- **Apache's default MIME types don't include `.webmanifest`,** so the manifest went out without a `Content-Type`. `.htaccess` sends it as `application/manifest+json`.
- **Ports are variables, the rest secrets.** GitHub masks a secret's value wherever it appears in the log, and a short one such as `21` garbled unrelated lines.
