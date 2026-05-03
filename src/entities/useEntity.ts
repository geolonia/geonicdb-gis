import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useAuth } from '@/auth/useAuth';
import type { NgsiLdEntity } from './types';

export const entityQueryKey = (tenant: string | undefined, entityId: string | null) =>
  ['entity', tenant ?? '__none__', entityId ?? '__none__'];

export const useEntity = (entityId: string | null): UseQueryResult<NgsiLdEntity, Error> => {
  const { db, tenant, status } = useAuth();
  return useQuery({
    queryKey: entityQueryKey(tenant, entityId),
    enabled: status === 'authenticated' && !!db && !!entityId,
    queryFn: async () => {
      if (!db || !entityId) throw new Error('preconditions not met');
      return (await db.request(
        'GET',
        `/ngsi-ld/v1/entities/${encodeURIComponent(entityId)}`,
      )) as NgsiLdEntity;
    },
  });
};
