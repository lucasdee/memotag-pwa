import { defineConfig } from 'i18next-cli';

// i18next-cli, which `npm run i18n:check` runs in CI: it checks that the generated key types
// are up to date (`types --ci`), that no UI text is written in a component instead of the
// catalogs (`lint`), that every key the code uses has a text in every language (`status`), and
// that the catalogs hold no keys the code no longer uses (`status --unused`).
export default defineConfig({
  locales: ['en', 'pl'],
  extract: {
    input: ['src/**/*.{ts,tsx}'],
    // Tests and test helpers aren't UI, and the template leftover DndSortList isn't used by the app.
    ignore: [
      'src/**/test/**',
      'src/setupTests.ts',
      'src/components/DndSortList/**',
      'src/i18n/generated/**',
      'src/api/generated/**',
    ],
    // One namespace, `translation`: src/i18n/locales/en/translation.json and so on.
    output: 'src/i18n/locales/{{language}}/{{namespace}}.json',
    defaultNS: 'translation',
    primaryLanguage: 'en',
    // Keys built at run time from the API's codes and roles: `apiErrors.${code}`,
    // `assign.roleDescriptions.${role}` (and the lists' `assign.listRoleDescriptions`). The types
    // check those against ErrorCode and Role.
    preservePatterns: ['apiErrors.*', 'assign.roleDescriptions.*', 'assign.listRoleDescriptions.*'],
  },
  lint: {
    // Custom components' props (CenteredCard's title, SharedForm's submitLabel) are text too.
    acceptedTags: 'all',
    acceptedAttributes: [
      'label',
      'title',
      'alt',
      'aria-label',
      'helperText',
      'placeholder',
      'loadingText',
      'noOptionsText',
      'submitLabel',
      'discardLabel',
    ],
    checkTranslationPlaceholders: 'error',
  },
  status: {
    ignoreKeys: ['apiErrors.*', 'assign.roleDescriptions.*', 'assign.listRoleDescriptions.*'],
  },
  types: {
    input: ['src/i18n/locales/en/*.json'],
    output: 'src/i18n/generated/i18next.d.ts',
    resourcesFile: 'src/i18n/generated/resources.d.ts',
  },
});
