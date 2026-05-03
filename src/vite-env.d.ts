/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GEONICDB_URL?: string;
  readonly VITE_OAUTH_CLIENT_ID?: string;
  readonly VITE_GEOLONIA_API_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
