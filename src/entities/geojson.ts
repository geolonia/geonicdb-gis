import type { GeoJsonGeometry, NgsiLdEntity } from './types';

export interface EntityFeature {
  type: 'Feature';
  id: string;
  geometry: GeoJsonGeometry;
  properties: {
    id: string;
    entityType: string;
    [k: string]: unknown;
  };
}

export interface EntityFeatureCollection {
  type: 'FeatureCollection';
  features: EntityFeature[];
}

const RESERVED = new Set(['id', 'type', '@context', 'createdAt', 'modifiedAt', 'observedAt']);
const PREFERRED_GEO_KEYS = ['location', 'geometry', 'area', 'observationSpace', 'operationSpace'];

const isGeoProperty = (
  attr: unknown,
): attr is { type: 'GeoProperty'; value: GeoJsonGeometry } => {
  if (!attr || typeof attr !== 'object') return false;
  const obj = attr as Record<string, unknown>;
  if (obj.type !== 'GeoProperty') return false;
  const value = obj.value;
  if (!value || typeof value !== 'object') return false;
  const geomType = (value as { type?: unknown }).type;
  return typeof geomType === 'string';
};

/** keyValues 形式 (`location` の値が直接 GeoJSON) もフォールバックで拾う */
const isPlainGeoJsonGeometry = (value: unknown): value is GeoJsonGeometry => {
  if (!value || typeof value !== 'object') return false;
  const t = (value as { type?: unknown }).type;
  if (typeof t !== 'string') return false;
  return ['Point', 'LineString', 'Polygon', 'MultiPoint', 'MultiLineString', 'MultiPolygon'].includes(t);
};

export const findGeometry = (entity: NgsiLdEntity): GeoJsonGeometry | null => {
  // 1) 規約上の地理プロパティ名を優先
  for (const key of PREFERRED_GEO_KEYS) {
    const v = entity[key];
    if (isGeoProperty(v)) return v.value;
    if (isPlainGeoJsonGeometry(v)) return v;
  }
  // 2) 任意属性をスキャン (最初に見つかった GeoProperty を採用)
  for (const [k, v] of Object.entries(entity)) {
    if (RESERVED.has(k)) continue;
    if (isGeoProperty(v)) return v.value;
    if (isPlainGeoJsonGeometry(v)) return v;
  }
  return null;
};

/** NGSI-LD 属性の `value` を素の値として取り出す (Property / GeoProperty / Relationship / LanguageProperty) */
const extractAttrValue = (attr: unknown): unknown => {
  if (!attr || typeof attr !== 'object') return attr;
  const obj = attr as Record<string, unknown>;
  if (obj.type === 'Relationship') return obj.object;
  if (obj.type === 'LanguageProperty') return obj.languageMap;
  if ('value' in obj) return obj.value;
  return attr;
};

type Bounds = [[number, number], [number, number]]; // [[w, s], [e, n]]

const expandBounds = (bounds: Bounds | null, lng: number, lat: number): Bounds => {
  if (!bounds) return [[lng, lat], [lng, lat]];
  return [
    [Math.min(bounds[0][0], lng), Math.min(bounds[0][1], lat)],
    [Math.max(bounds[1][0], lng), Math.max(bounds[1][1], lat)],
  ];
};

const accumulateGeometry = (geom: GeoJsonGeometry, init: Bounds | null): Bounds | null => {
  let bounds = init;
  const visit = (coords: unknown): void => {
    if (!Array.isArray(coords)) return;
    if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
      bounds = expandBounds(bounds, coords[0], coords[1]);
      return;
    }
    for (const c of coords) visit(c);
  };
  visit(geom.coordinates);
  return bounds;
};

export const computeBounds = (fc: EntityFeatureCollection): Bounds | null => {
  let bounds: Bounds | null = null;
  for (const f of fc.features) {
    bounds = accumulateGeometry(f.geometry, bounds);
  }
  return bounds;
};

export const entitiesToFeatureCollection = (
  entities: NgsiLdEntity[],
): EntityFeatureCollection => {
  const features: EntityFeature[] = [];
  for (const e of entities) {
    const geom = findGeometry(e);
    if (!geom) continue;
    // popup/legend 表示用に属性値だけ抜き出した plain object を properties に入れる
    const props: EntityFeature['properties'] = { id: e.id, entityType: e.type };
    for (const [k, v] of Object.entries(e)) {
      if (RESERVED.has(k)) continue;
      props[k] = extractAttrValue(v);
    }
    features.push({
      type: 'Feature',
      id: e.id,
      geometry: geom,
      properties: props,
    });
  }
  return { type: 'FeatureCollection', features };
};
