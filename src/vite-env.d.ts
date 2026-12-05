/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of memotag-api, without a trailing slash. */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
