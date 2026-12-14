/** The commit the app was built from (vite.config.ts), or null outside a git checkout. */
declare const __APP_BUILD__: { commit: string; date: string } | null;

interface ImportMetaEnv {
  /** Base URL of memotag-api, without a trailing slash. */
  readonly VITE_API_URL?: string;
}
