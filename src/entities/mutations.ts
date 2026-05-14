import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/useAuth';
import { OPEN_DATA_SCOPE } from '@/config';
import type { GeoJsonGeometry, NgsiLdEntity } from './types';

const randomSuffix = (): string => {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return (crypto as { randomUUID: () => string }).randomUUID().split('-')[0];
  }
  return Math.random().toString(36).slice(2, 10);
};

export const buildEntityId = (type: string, suffix?: string): string =>
  `urn:ngsi-ld:${type}:${suffix ?? randomSuffix()}`;

interface CreateEntityArgs {
  type: string;
  /** GeoProperty を持たない型では省略可。指定があれば location 属性として設定する */
  geometry?: GeoJsonGeometry;
  /** 任意の追加属性 (省略時は location のみ) */
  extraAttrs?: Record<string, unknown>;
  /** 既存 ID で再作成したい場合 (Undo 用) */
  id?: string;
  /** 既存 scope を維持して再作成したい場合 (Undo 用) */
  scope?: string[];
}

export const useCreateEntity = () => {
  const { db } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ type, geometry, extraAttrs, id, scope }: CreateEntityArgs) => {
      if (!db) throw new Error('SDK 未初期化');
      const entityId = id ?? buildEntityId(type);
      const body: NgsiLdEntity = {
        '@context': 'https://uri.etsi.org/ngsi-ld/v1/ngsi-ld-core-context.jsonld',
        id: entityId,
        type,
        scope: scope ?? [OPEN_DATA_SCOPE],
        ...(geometry ? { location: { type: 'GeoProperty', value: geometry } } : {}),
        ...(extraAttrs ?? {}),
      } as NgsiLdEntity;
      await db.createEntity(body as unknown as Record<string, unknown>);
      return entityId;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['entities'] });
      void queryClient.invalidateQueries({ queryKey: ['entity-types'] });
    },
  });
};

export const useDeleteEntity = () => {
  const { db } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (entityId: string) => {
      if (!db) throw new Error('SDK 未初期化');
      await db.deleteEntity(entityId);
      return entityId;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['entities'] });
    },
  });
};
