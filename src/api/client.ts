import { useEffect, useMemo } from 'react';
import { GeonicDB } from '@geolonia/geonicdb-sdk';
import { useAuth } from '@/auth/useAuth';

export interface ClientConfig {
  baseUrl: string;
}

export const useGeonicDb = (config: ClientConfig): GeonicDB | null => {
  const { accessToken, tenant } = useAuth();

  const db = useMemo(() => {
    if (!accessToken || !tenant) return null;
    return new GeonicDB({ baseUrl: config.baseUrl, tenant });
  }, [accessToken, tenant, config.baseUrl]);

  useEffect(() => {
    if (db && accessToken) {
      db.setCredentials({ token: accessToken });
    }
  }, [db, accessToken]);

  return db;
};
