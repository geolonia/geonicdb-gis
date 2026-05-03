/**
 * 本アプリは「自治体オープンデータの編集 GIS」であり、取り扱う NGSI-LD
 * エンティティを以下のスコープに限定する。エンティティの取得・作成・編集の
 * 全フローでこの定数を参照する。
 *
 * - 取得: scopeQ にこの scope と子孫を渡してフィルタ
 * - 作成: scope: [OPEN_DATA_SCOPE] を必ず付与
 * - 編集: 既存 scope を維持 (geonicdb は scope の更新を silently drop する制約あり)
 *
 * デフォルトは `/OpenData` 自身 + `/OpenData/<任意>` の子孫すべて。
 * .env.local で `VITE_OPEN_DATA_SCOPE` / `VITE_OPEN_DATA_SCOPE_QUERY` を
 * 設定すると上書きできる。
 */

const DEFAULT_SCOPE = '/OpenData';
/** NGSI-LD scopeQ 構文: `;` は OR、`/#` は子孫マッチ (parseScopeQuery 参照) */
const DEFAULT_SCOPE_QUERY = `${DEFAULT_SCOPE};${DEFAULT_SCOPE}/#`;

export const OPEN_DATA_SCOPE = import.meta.env.VITE_OPEN_DATA_SCOPE ?? DEFAULT_SCOPE;
export const OPEN_DATA_SCOPE_QUERY =
  import.meta.env.VITE_OPEN_DATA_SCOPE_QUERY ?? DEFAULT_SCOPE_QUERY;
