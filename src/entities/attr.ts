/**
 * NGSI-LD 属性の normalized 表現 (`{ type, value, ... }`) から素の値を取り出す。
 * 異形 (Property / GeoProperty / Relationship / LanguageProperty / 配列) を吸収する。
 */
export const extractAttrValue = (attr: unknown): unknown => {
  if (attr == null) return attr;
  if (Array.isArray(attr)) {
    // 同名属性が複数 datasetId 持ちで配列化されているケース。先頭を採用 (datasetId 無しを優先)
    const first =
      attr.find((a) => a && typeof a === 'object' && !(a as Record<string, unknown>).datasetId) ??
      attr[0];
    return extractAttrValue(first);
  }
  if (typeof attr !== 'object') return attr;
  const obj = attr as Record<string, unknown>;
  if (obj.type === 'Relationship') return obj.object;
  if (obj.type === 'LanguageProperty') return obj.languageMap;
  if ('value' in obj) return obj.value;
  return attr;
};
