import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useAuth } from '@/auth/useAuth';

export interface EntityTypeInfo {
  /** `urn:ngsi-ld:EntityType:<typeName>` */
  id: string;
  /** Always 'EntityType' */
  type: string;
  /** Entity type name (`AedLocation`, `Cafe`, ...) */
  typeName: string;
  /** Property/relationship names declared on existing entities of this type */
  attributeNames: string[];
  '@context'?: string | string[];
}

const queryKey = (tenant: string | undefined) => ['entity-types', tenant ?? '__none__'];

export const useEntityTypes = (): UseQueryResult<EntityTypeInfo[], Error> => {
  const { db, tenant, status } = useAuth();
  return useQuery({
    queryKey: queryKey(tenant),
    enabled: status === 'authenticated' && !!db,
    queryFn: async () => {
      if (!db) throw new Error('GeonicDB SDK not initialised');
      // `details=true` で attributeNames を含む拡張形式を取得
      const list = (await db.request(
        'GET',
        '/ngsi-ld/v1/types?details=true',
      )) as EntityTypeInfo[];
      return list ?? [];
    },
  });
};
