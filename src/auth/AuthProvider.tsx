import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { GeonicDB, type RefreshedCredentials } from '@geolonia/geonicdb-sdk';

const STORAGE_KEY = 'geonicdb-gis.auth';

interface StoredAuth {
  baseUrl: string;
  tenant: string;
  email: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

const loadStored = (): StoredAuth | null => {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredAuth;
  } catch {
    return null;
  }
};

const persist = (auth: StoredAuth): void => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
};

const clear = (): void => {
  localStorage.removeItem(STORAGE_KEY);
};

export interface LoginParams {
  tenant: string;
  email: string;
  password: string;
}

export interface AuthState {
  status: 'loading' | 'unauthenticated' | 'authenticated';
  db: GeonicDB | null;
  tenant?: string;
  email?: string;
  login: (params: LoginParams) => Promise<void>;
  logout: () => void;
}

export const AuthContext = createContext<AuthState | null>(null);

interface AuthProviderProps {
  baseUrl: string;
  children: ReactNode;
}

export const AuthProvider = ({ baseUrl, children }: AuthProviderProps) => {
  const [auth, setAuth] = useState<StoredAuth | null>(null);
  const [status, setStatus] = useState<AuthState['status']>('loading');
  const dbRef = useRef<GeonicDB | null>(null);

  const wireTokenRefresh = useCallback((db: GeonicDB, base: StoredAuth) => {
    db.on('tokenRefresh', (creds: RefreshedCredentials) => {
      const next: StoredAuth = {
        ...base,
        accessToken: creds.token,
        refreshToken: creds.refreshToken ?? base.refreshToken,
        expiresAt: Date.now() + creds.expiresIn * 1000,
      };
      persist(next);
      setAuth(next);
    });
  }, []);

  // Restore session on mount
  useEffect(() => {
    const stored = loadStored();
    if (!stored || stored.baseUrl !== baseUrl) {
      setStatus('unauthenticated');
      return;
    }
    const db = new GeonicDB({ baseUrl: stored.baseUrl, tenant: stored.tenant });
    db.setCredentials({
      token: stored.accessToken,
      refreshToken: stored.refreshToken,
      expiresIn: Math.max(0, Math.floor((stored.expiresAt - Date.now()) / 1000)),
    });
    wireTokenRefresh(db, stored);
    dbRef.current = db;
    setAuth(stored);
    setStatus('authenticated');
  }, [baseUrl, wireTokenRefresh]);

  const login = useCallback<AuthState['login']>(
    async ({ tenant, email, password }) => {
      const db = new GeonicDB({ baseUrl, tenant });
      const data = await db.login(email, password);
      const stored: StoredAuth = {
        baseUrl,
        tenant,
        email,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        expiresAt: Date.now() + data.expiresIn * 1000,
      };
      persist(stored);
      wireTokenRefresh(db, stored);
      dbRef.current = db;
      setAuth(stored);
      setStatus('authenticated');
    },
    [baseUrl, wireTokenRefresh],
  );

  const logout = useCallback<AuthState['logout']>(() => {
    dbRef.current?.logout();
    dbRef.current = null;
    clear();
    setAuth(null);
    setStatus('unauthenticated');
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      status,
      db: dbRef.current,
      tenant: auth?.tenant,
      email: auth?.email,
      login,
      logout,
    }),
    [status, auth, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
