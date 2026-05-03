import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useAuth } from '@/auth/useAuth';
import { OPEN_DATA_SCOPE_QUERY } from '@/config';
import type { NgsiLdEntity } from './types';

const queryKey = (tenant: string | undefined, type: string | null) =>
  ['entities', tenant ?? '__none__', type ?? '__none__', OPEN_DATA_SCOPE_QUERY];

interface UseEntitiesOptions {
  type: string | null;
  limit?: number;
}

/**
 * SDK の `getEntities()` は scopeQ パラメータを受け付けないため、
 * `db.request()` で直接 `/ngsi-ld/v1/entities` を叩いてスコープ制限を掛ける。
 */
export const useEntities = ({
  type,
  limit = 1000,
}: UseEntitiesOptions): UseQueryResult<NgsiLdEntity[], Error> => {
  const { db, tenant, status } = useAuth();
  return useQuery({
    queryKey: [...queryKey(tenant, type), limit],
    enabled: status === 'authenticated' && !!db && !!type,
    queryFn: async () => {
      if (!db || !type) return [];
      const params = new URLSearchParams({
        type,
        limit: String(limit),
        scopeQ: OPEN_DATA_SCOPE_QUERY,
      });
      const list = (await db.request(
        'GET',
        `/ngsi-ld/v1/entities?${params.toString()}`,
      )) as NgsiLdEntity[];
      return list ?? [];
    },
  });
};
