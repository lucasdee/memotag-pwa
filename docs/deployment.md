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
- `index.html` and `sw.js` are sent with `Cache-Control: no-cache`, so browsers check them on every visit and a new release reaches users. The files in `assets/` have a hash in their names and can be cached.

The app must be at the root of its domain: under a subfolder it would also need Vite's `base` and the router's `basename`.

## Automatic deployment

`.github/workflows/deploy.yml` deploys `main` to two GitHub Environments, `test` and `production`. It starts after every successful CI run of a push to `main`, deploys to `test`, and then, after approval in the `production` environment, to production. Each deployment (`deploy-environment.yml`) builds with the environment's `VITE_API_URL` and uploads `dist/` over explicit FTPS in an order that never serves a page whose files are missing: `assets/` first, without deleting older files that open tabs may still load, then the other files, `index.html`, and `sw.js` last. It then checks that the server returns the `index.html` and `sw.js` just built, every asset `index.html` loads, and `index.html` for a page URL. Finally it deletes the hashed files (`assets/` and `workbox-*.js`) that none of the last three releases loads. Each release records its files in a list in `.releases/` on the server; nothing is deleted until three releases are recorded.

To redeploy or roll back, run the workflow by hand (Actions → Deploy → Run workflow) with the commit to deploy; it must be on `main`. Deploy API changes first: the app's production deployment should follow the API release it needs.
