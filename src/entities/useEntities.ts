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
      const list = (await db.getEntities({
        type,
        limit,
        scopeQ: OPEN_DATA_SCOPE_QUERY,
      })) as unknown as NgsiLdEntity[];
      return list ?? [];
    },
  });
};
