/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GEONICDB_URL?: string;
  readonly VITE_OAUTH_CLIENT_ID?: string;
  readonly VITE_GEOLONIA_API_KEY?: string;
  /** 新規エンティティ作成時に付ける scope (例: '/OpenData' or '/OpenData/Takamatsu') */
  readonly VITE_OPEN_DATA_SCOPE?: string;
  /** scopeQ クエリ文字列 (例: '/OpenData;/OpenData/#' で自身+子孫) */
  readonly VITE_OPEN_DATA_SCOPE_QUERY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
