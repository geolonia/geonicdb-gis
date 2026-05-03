import { createContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { beginAuthorize, exchangeCode, type OAuthConfig, type TokenResponse } from '@/api/pkce';

const TOKEN_STORAGE_KEY = 'geonicdb-gis.tokens';

interface StoredTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
}

const decodeJwtPayload = <T,>(token: string): T | null => {
  try {
    const payload = token.split('.')[1];
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
};

const loadStoredTokens = (): StoredTokens | null => {
  const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredTokens;
  } catch {
    return null;
  }
};

const persistTokens = (tokens: StoredTokens): void => {
  localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokens));
};

const clearTokens = (): void => {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
};

const tokensFromResponse = (res: TokenResponse): StoredTokens => ({
  accessToken: res.access_token,
  refreshToken: res.refresh_token,
  expiresAt: res.expires_in ? Date.now() + res.expires_in * 1000 : undefined,
});

export interface AuthState {
  status: 'loading' | 'unauthenticated' | 'authenticated';
  accessToken?: string;
  tenant?: string;
  email?: string;
  login: (returnTo?: string) => Promise<void>;
  logout: () => void;
  handleCallback: (code: string) => Promise<void>;
}

export const AuthContext = createContext<AuthState | null>(null);

interface JwtClaims {
  tenant?: string;
  tenantId?: string;
  email?: string;
  sub?: string;
}

interface AuthProviderProps {
  config: OAuthConfig;
  children: ReactNode;
}

export const AuthProvider = ({ config, children }: AuthProviderProps) => {
  const [tokens, setTokens] = useState<StoredTokens | null>(() => loadStoredTokens());
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (tokens) persistTokens(tokens);
  }, [tokens]);

  const claims = useMemo(
    () => (tokens ? decodeJwtPayload<JwtClaims>(tokens.accessToken) : null),
    [tokens],
  );

  const value: AuthState = useMemo(
    () => ({
      status: loading ? 'loading' : tokens ? 'authenticated' : 'unauthenticated',
      accessToken: tokens?.accessToken,
      tenant: claims?.tenant ?? claims?.tenantId,
      email: claims?.email ?? claims?.sub,
      login: async (returnTo) => {
        await beginAuthorize(config, returnTo);
      },
      logout: () => {
        clearTokens();
        setTokens(null);
      },
      handleCallback: async (code) => {
        setLoading(true);
        try {
          const res = await exchangeCode(config, code);
          setTokens(tokensFromResponse(res));
        } finally {
          setLoading(false);
        }
      },
    }),
    [tokens, claims, config, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
