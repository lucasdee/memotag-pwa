# Development

How to work on the app: running it against the API, building, testing, linting and checking the translations. The tests are in [testing.md](testing.md), how the code is laid out in [architecture.md](architecture.md), and its rules and the git workflow in [CLAUDE.md](../CLAUDE.md).

## Running against the API

1. Check out [memotag-api](https://github.com/lucasdee/memotag-api) next to this repo, as `../memotag-api`: the type sync, the E2E tests and CI expect it there (or in `API_DIR` and `API_TYPES_SRC`).
2. Start it as its README says, with `CORS_ORIGIN=http://localhost:5173` in its `.env`. For heavy manual testing, `RATE_LIMIT_ENABLED=false` there keeps its per-IP limits on login and register out of the way.
3. Start the app with `npm run dev`. It calls `VITE_API_URL`, `http://localhost:3000` unless `.env` says otherwise.
4. Open `http://localhost:5173`, not `127.0.0.1`: the refresh cookie is only sent within the same site (see [architecture.md](architecture.md#connecting-to-the-api)).
5. Register a user. To use the admin-only settings (registration, Roles), make it the first admin in the API's database ([memotag-api's deployment.md](https://github.com/lucasdee/memotag-api/blob/main/docs/deployment.md#first-deployment)).

## Scripts

Build and preview production output:

```bash
npm run build
npm run preview
```

Run tests and coverage:

```bash
npm run test
npm run test:coverage
```

Lint and check the formatting, or fix what can be fixed:

```bash
npm run lint
npm run format:check
npm run lint:fix
npm run format
```

Check the translations, and regenerate their key types after changing `src/i18n/locales/en/translation.json` (how texts and languages work, and how to add them: [i18n.md](i18n.md)):

```bash
npm run i18n:check
npm run i18n:types
```

Check that every link and `#anchor` in `README.md`, `CLAUDE.md` and `docs/` leads somewhere, including those between them and memotag-api's docs, both ways, when it is checked out next to this repo:

```bash
npm run docs:check
```

Copy the API's generated types after its `main` changed them (CI's `api-types` job fails until you do):

```bash
npm run types:sync
```

## Troubleshooting

- **Logging in works, but a reload signs you out:** the app runs at `127.0.0.1` and the API at `localhost`, or the other way round. The browser doesn't send the refresh cookie across them. Use `localhost` for both.
- **Every request fails with "Cannot reach the server":** the API isn't running, or its `CORS_ORIGIN` isn't the app's origin (`http://localhost:5173`); the browser's console shows a CORS error then.
- **Every test file fails with "No test suite found"** on Windows: Vitest was started from Git Bash, where the root resolves as `c:/…` instead of `C:/…`. Run it from PowerShell. It isn't a regression.
- **A date test fails on a Polish machine but passes in CI:** `toLocaleDateString(undefined)` in Node uses the machine's locale, not jsdom's `en-US`. Tests computing an expected date pass `'en-US'` (see [i18n.md](i18n.md#testing-quirks)).
- **`npm run i18n:check` fails:** see [i18n.md](i18n.md#when-i18ncheck-fails).
- **CI's `api-types` job fails** on a pull request that didn't touch the API types: the API's `main` changed them. Run `npm run types:sync` in a pull request of its own, with texts for any new error codes.
- **`git commit -m` breaks on a message with double quotes** in Windows PowerShell 5.1: write the message to a file and use `git commit -F`.
