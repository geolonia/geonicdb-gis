// GeonicDB の Custom Data Models API
// (geonicdb/src/api/custom-data-models/schemas/custom-data-model.schemas.ts と同期)

export type NgsiType = 'Property' | 'GeoProperty' | 'Relationship' | 'LanguageProperty';

export type ValueType =
  | 'String'
  | 'Number'
  | 'Integer'
  | 'Boolean'
  | 'Array'
  | 'Object'
  | 'GeoJSON'
  | string;

export interface ValidationRules {
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  pattern?: string;
  enum?: unknown[];
}

export interface PropertyDetail {
  ngsiType: NgsiType;
  valueType: ValueType;
  example?: unknown;
  required?: boolean;
  defaultValue?: unknown;
  validation?: ValidationRules;
  indexed?: boolean;
  description?: string;
  '@context'?: string;
}

export interface CustomDataModel {
  id: string;
  type: string;
  tenantId: string;
  domain: string;
  description: string;
  contextUrl?: string;
  propertyDetails: Record<string, PropertyDetail>;
  isActive: boolean;
  additionalProperties: boolean;
  jsonSchema?: Record<string, unknown>;
  version: number;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export type CreateDataModelInput = Omit<
  CustomDataModel,
  'id' | 'tenantId' | 'version' | 'createdAt' | 'createdBy' | 'updatedAt' | 'updatedBy'
>;

export type UpdateDataModelInput = Partial<Omit<CreateDataModelInput, 'type'>>;
