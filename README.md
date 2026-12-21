# memotag-pwa

Memotag, a React + TypeScript + Vite PWA with Material UI, the frontend of [memotag-api](https://github.com/lucasdee/memotag-api): users register, log in, and create, share and tag memos and shopping lists.

Author: lucasdee

## Features

- **Memos** in markdown, with tags, shared with other users with a role each, searched by title and tags
- **Shopping lists** shared the same way, with items checked off together, prices per unit and totals in the list's currency
- **A shopping catalog** of categories in a shop's order and products to pick from, everyone's and your own
- **Nothing lost:** unsaved changes ask before leaving, are kept as drafts on the device, and survive edits someone else made meanwhile
- **English and Polish**, four themes (System, Light, Dark, Extra dark), and per-device settings such as keeping the screen on and a screen saver
- **Administration:** turning registration off and giving users global roles
- **Installable** as an app that takes text, links and markdown files from other apps' share menus, with an offline notice and a prompt before switching to a new version

The full list, screen by screen: [docs/features.md](docs/features.md).

## Quick start

Prerequisites: Node.js 26 and npm, and a running [memotag-api](https://github.com/lucasdee/memotag-api) (its `CORS_ORIGIN` must be `http://localhost:5173`).

```bash
npm install
cp .env.example .env   # optional: the API URL defaults to http://localhost:3000
npm run dev            # http://localhost:5173
```

Open the app at `localhost`, not `127.0.0.1`: the API's refresh cookie only reaches it on the same site ([docs/architecture.md](docs/architecture.md)).

## Scripts

| Script                                     | What it does                                                       |
| ------------------------------------------ | ------------------------------------------------------------------ |
| `npm run dev`                              | Vite dev server on port 5173                                       |
| `npm run build`, `npm run preview`         | Type-check and build into `dist/`, and serve the build             |
| `npm run test`, `npm run test:coverage`    | Unit tests in watch mode, or once with the 90% coverage thresholds |
| `npm run test:e2e:local`                   | End-to-end tests against a throwaway database in Docker            |
| `npm run lint`, `npm run format:check`     | ESLint and the Prettier check (`lint:fix` and `format` fix)        |
| `npm run i18n:check`, `npm run i18n:types` | Check the translations, and regenerate their key types             |
| `npm run docs:check`                       | Check that every link and anchor in the docs leads somewhere       |
| `npm run types:sync`                       | Copy the API's generated types from `../memotag-api`               |

## Documentation

| Document                                    | What's in it                                                                 |
| ------------------------------------------- | ---------------------------------------------------------------------------- |
| [features.md](docs/features.md)             | Everything the app does, screen by screen                                    |
| [architecture.md](docs/architecture.md)     | Connecting to the API, sessions, API types, the data flow, and the key files |
| [editing.md](docs/editing.md)               | Unsaved changes, drafts, conflicts: how no work gets lost                    |
| [shopping-lists.md](docs/shopping-lists.md) | Items checked off together, prices, the catalog                              |
| [pwa.md](docs/pwa.md)                       | Installing, updating and the offline notice                                  |
| [i18n.md](docs/i18n.md)                     | Languages: how texts work, adding and testing them, Polish style             |
| [development.md](docs/development.md)       | Running against the API, scripts, troubleshooting                            |
| [testing.md](docs/testing.md)               | Unit and end-to-end tests                                                    |
| [deployment.md](docs/deployment.md)         | Hosting, `.htaccess`, automatic deployment and its settings                  |
| [roadmap.md](docs/roadmap.md)               | Suggested next steps                                                         |

How the code is put together, its invariants and the git workflow are in [CLAUDE.md](CLAUDE.md).

## License

MIT
