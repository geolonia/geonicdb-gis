/**
 * 本アプリは「自治体オープンデータの編集 GIS」であり、取り扱う NGSI-LD
 * エンティティを以下のスコープに限定する。エンティティの取得・作成・編集の
 * 全フローでこの定数を参照する。
 *
 * - 取得: scopeQ にこの scope と子孫を渡してフィルタ
 * - 作成: scope: [OPEN_DATA_SCOPE] を必ず付与
 * - 編集: 既存 scope を維持 (geonicdb は scope の更新を silently drop する制約あり)
 */
export const OPEN_DATA_SCOPE = '/OpenData';

/**
 * NGSI-LD scopeQ クエリ形式の文字列。
 *
 * `/OpenData` 自身の exact match と `/OpenData/#`（任意の子孫、例:
 * `/OpenData/Takamatsu/AED`）を `;` 区切り (OR) で並べる。
 *
 * 参考: geonicdb/src/core/entities/entity.repository.ts parseScopeQuery
 */
export const OPEN_DATA_SCOPE_QUERY = `${OPEN_DATA_SCOPE};${OPEN_DATA_SCOPE}/#`;
