import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/useAuth';
import { OPEN_DATA_SCOPE } from '@/config';
import type { NgsiLdEntity } from './types';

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
  lngLat: [number, number];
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
    mutationFn: async ({ type, lngLat, extraAttrs, id, scope }: CreateEntityArgs) => {
      if (!db) throw new Error('SDK 未初期化');
      const entityId = id ?? buildEntityId(type);
      const body: NgsiLdEntity = {
        '@context': 'https://uri.etsi.org/ngsi-ld/v1/ngsi-ld-core-context.jsonld',
        id: entityId,
        type,
        scope: scope ?? [OPEN_DATA_SCOPE],
        location: {
          type: 'GeoProperty',
          value: { type: 'Point', coordinates: lngLat },
        },
        ...(extraAttrs ?? {}),
      } as NgsiLdEntity;
      // SDK の `createEntity` は 201 / 空ボディを正しく扱う (db.request だと
      // res.json() で死ぬ)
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
      // 同様に SDK の deleteEntity を使う (空ボディ対応)
      await db.deleteEntity(entityId);
      return entityId;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['entities'] });
    },
  });
};
