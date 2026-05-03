import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useAuth } from '@/auth/useAuth';
import { listDataModels } from './dataModelsClient';
import type { CustomDataModel } from './types';

const queryKey = (tenant: string | undefined) => ['custom-data-models', tenant ?? '__none__'];

export const useCustomDataModels = (): UseQueryResult<CustomDataModel[], Error> => {
  const { db, tenant, status } = useAuth();
  return useQuery({
    queryKey: queryKey(tenant),
    enabled: status === 'authenticated' && !!db,
    queryFn: async () => {
      if (!db) throw new Error('GeonicDB SDK not initialised');
      return listDataModels(db, { limit: 100 });
    },
  });
};
