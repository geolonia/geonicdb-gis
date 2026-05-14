import { extractAttrValue } from '@/entities/attr';
import type { NgsiLdEntity } from '@/entities/types';
import type { CustomDataModel, PropertyDetail, ValueType } from './types';

const RESERVED = new Set(['id', 'type', '@context', 'createdAt', 'modifiedAt', 'observedAt', 'scope', 'expiresAt']);

export type FieldKind =
  | 'string'
  | 'number'
  | 'integer'
  | 'boolean'
  | 'array'
  | 'object'
  | 'geo'
  | 'relationship'
  | 'language'
  | 'unknown';

export interface FieldConfig {
  /** 属性名 (propertyDetails のキー) */
  name: string;
  /** UI 描画上の入力種別 */
  kind: FieldKind;
  /** 必須属性かどうか */
  required: boolean;
  /** 表示ラベル (description があればそれ、無ければ name) */
  label: string;
  /** ツールチップ等で使う詳細説明 */
  description?: string;
  /** 初期値 */
  defaultValue: unknown;
  /** enum が指定されていれば <select> 候補 */
  enumValues?: unknown[];
  /** 数値範囲・文字列長などの validation 制約をそのまま渡す */
  validation?: PropertyDetail['validation'];
  /** ngsi 側の元情報 (デバッグや高度な処理用に保持) */
  source: PropertyDetail;
}

const valueTypeToKind = (
  ngsiType: PropertyDetail['ngsiType'],
  valueType: ValueType,
): FieldKind => {
  if (ngsiType === 'GeoProperty') return 'geo';
  if (ngsiType === 'Relationship') return 'relationship';
  if (ngsiType === 'LanguageProperty') return 'language';
  // valueType は実データで PascalCase / lowercase / camelCase が混在するため正規化する
  switch (valueType.toLowerCase()) {
    case 'string':
    case 'text':
    case 'date':
    case 'datetime':
    case 'time':
      return 'string';
    case 'number':
    case 'float':
    case 'double':
      return 'number';
    case 'integer':
    case 'int':
      return 'integer';
    case 'boolean':
    case 'bool':
      return 'boolean';
    case 'array':
    case 'list':
      return 'array';
    case 'object':
    case 'json':
      return 'object';
    case 'geojson':
    case 'geo':
      return 'geo';
    default:
      return 'unknown';
  }
};

export const propertyToField = (name: string, detail: PropertyDetail): FieldConfig => ({
  name,
  kind: valueTypeToKind(detail.ngsiType, detail.valueType),
  required: detail.required ?? false,
  label: detail.description?.trim() || name,
  description: detail.description,
  defaultValue: detail.defaultValue,
  enumValues: detail.validation?.enum,
  validation: detail.validation,
  source: detail,
});

export const modelToFields = (model: CustomDataModel): FieldConfig[] =>
  Object.entries(model.propertyDetails)
    .map(([name, detail]) => propertyToField(name, detail))
    // 必須を上に、それ以外は元の宣言順を維持
    .sort((a, b) => Number(b.required) - Number(a.required));

/** propertyDetails に GeoProperty が 1 つでもあれば map 表示可能な型と判定 */
export const isGeoModel = (model: CustomDataModel | undefined | null): boolean => {
  if (!model) return false;
  return Object.values(model.propertyDetails).some((p) => p.ngsiType === 'GeoProperty');
};

/**
 * Custom Data Model 未定義の型でもフォームを描画できるよう、既存エンティティの
 * 属性形と値から FieldConfig を推測する。
 */
export const inferFieldsFromEntity = (entity: NgsiLdEntity): FieldConfig[] => {
  const fields: FieldConfig[] = [];
  for (const [name, attr] of Object.entries(entity)) {
    if (RESERVED.has(name)) continue;
    const ngsiType = (attr as { type?: string } | null)?.type ?? 'Property';
    let kind: FieldKind = 'unknown';
    if (ngsiType === 'GeoProperty') kind = 'geo';
    else if (ngsiType === 'Relationship') kind = 'relationship';
    else if (ngsiType === 'LanguageProperty') kind = 'language';
    else {
      const value = extractAttrValue(attr);
      if (typeof value === 'string') kind = 'string';
      else if (typeof value === 'boolean') kind = 'boolean';
      else if (typeof value === 'number')
        kind = Number.isInteger(value) ? 'integer' : 'number';
      else if (Array.isArray(value)) kind = 'array';
      else if (value && typeof value === 'object') kind = 'object';
    }
    fields.push({
      name,
      kind,
      required: false,
      label: name,
      defaultValue: undefined,
      source: { ngsiType: ngsiType as PropertyDetail['ngsiType'], valueType: kind } as PropertyDetail,
    });
  }
  return fields;
};
