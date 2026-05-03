import type { GeonicDB } from '@geolonia/geonicdb-sdk';
import type {
  CreateDataModelInput,
  CustomDataModel,
  UpdateDataModelInput,
} from './types';

// SDK には Custom Data Models 専用ラッパーが無いため、
// db.request() を薄く包んだ最小クライアントを用意する。

const PATH = '/custom-data-models';

export const listDataModels = async (
  db: GeonicDB,
  params: { limit?: number; offset?: number } = {},
): Promise<CustomDataModel[]> => {
  const search = new URLSearchParams();
  if (params.limit != null) search.set('limit', String(params.limit));
  if (params.offset != null) search.set('offset', String(params.offset));
  const query = search.toString();
  const path = query ? `${PATH}?${query}` : PATH;
  return (await db.request('GET', path)) as CustomDataModel[];
};

export const getDataModel = async (db: GeonicDB, type: string): Promise<CustomDataModel> => {
  return (await db.request('GET', `${PATH}/${encodeURIComponent(type)}`)) as CustomDataModel;
};

export const createDataModel = async (
  db: GeonicDB,
  input: CreateDataModelInput,
): Promise<CustomDataModel> => {
  return (await db.request('POST', PATH, input)) as CustomDataModel;
};

export const updateDataModel = async (
  db: GeonicDB,
  type: string,
  input: UpdateDataModelInput,
): Promise<CustomDataModel> => {
  return (await db.request(
    'PATCH',
    `${PATH}/${encodeURIComponent(type)}`,
    input,
  )) as CustomDataModel;
};

export const deleteDataModel = async (db: GeonicDB, type: string): Promise<void> => {
  await db.request('DELETE', `${PATH}/${encodeURIComponent(type)}`);
};
