import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useAuth } from '@/auth/useAuth';
import type { NgsiLdEntity } from './types';

const queryKey = (tenant: string | undefined, type: string | null) =>
  ['entities', tenant ?? '__none__', type ?? '__none__'];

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
      const list = (await db.getEntities({ type, limit })) as unknown[];
      return list as NgsiLdEntity[];
    },
  });
};
