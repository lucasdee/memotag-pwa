# Development

How to work on the app: running it against the API, building, testing, linting and checking the translations. The tests are in [testing.md](testing.md), how the code is laid out in [architecture.md](architecture.md), and its rules and the git workflow in [CLAUDE.md](../CLAUDE.md).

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
