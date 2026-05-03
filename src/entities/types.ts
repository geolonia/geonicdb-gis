// NGSI-LD のエンティティ表現は normalized 形式 (デフォルト) を扱う。
// 各属性は { type: 'Property' | 'GeoProperty' | ..., value: ... } の形を取る。

export type GeoJsonGeometry =
  | { type: 'Point'; coordinates: [number, number] | [number, number, number] }
  | { type: 'LineString'; coordinates: Array<[number, number]> }
  | { type: 'Polygon'; coordinates: Array<Array<[number, number]>> }
  | { type: 'MultiPoint'; coordinates: Array<[number, number]> }
  | { type: 'MultiLineString'; coordinates: Array<Array<[number, number]>> }
  | { type: 'MultiPolygon'; coordinates: Array<Array<Array<[number, number]>>> };

export type NgsiLdAttribute =
  | { type: 'Property'; value: unknown; observedAt?: string; unitCode?: string; [k: string]: unknown }
  | { type: 'GeoProperty'; value: GeoJsonGeometry; [k: string]: unknown }
  | { type: 'Relationship'; object: string; [k: string]: unknown }
  | { type: 'LanguageProperty'; languageMap: Record<string, string>; [k: string]: unknown };

export interface NgsiLdEntity {
  id: string;
  type: string;
  '@context'?: string | string[];
  // 属性は任意のキーで現れる。NGSI-LD の予約フィールド以外は属性扱い。
  [key: string]: unknown;
}
