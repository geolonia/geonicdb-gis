import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/auth/AuthProvider';
import { useAuth } from '@/auth/useAuth';
import { LoginPage } from '@/pages/LoginPage';
import { AppPage } from '@/pages/AppPage';
import { AuthCallbackPage } from '@/pages/AuthCallbackPage';
import type { OAuthConfig } from '@/api/pkce';

const baseUrl = import.meta.env.VITE_GEONICDB_URL ?? '';

const oauthConfig: OAuthConfig = {
  authorizeUrl: `${baseUrl}/oauth/authorize`,
  tokenUrl: `${baseUrl}/oauth/token`,
  clientId: import.meta.env.VITE_OAUTH_CLIENT_ID ?? '',
  redirectUri: `${window.location.origin}${import.meta.env.BASE_URL}#/auth/callback`,
  scope: 'openid profile email',
};

const geoloniaApiKey = import.meta.env.VITE_GEOLONIA_API_KEY ?? '';

const RootRoutes = () => {
  const { status } = useAuth();

  return (
    <Routes>
      <Route path="/auth/callback" element={<AuthCallbackPage />} />
      <Route
        path="/"
        element={
          status === 'authenticated' ? (
            <AppPage geoloniaApiKey={geoloniaApiKey} />
          ) : (
            <LoginPage />
          )
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export const App = () => (
  <AuthProvider config={oauthConfig}>
    <HashRouter>
      <RootRoutes />
    </HashRouter>
  </AuthProvider>
);
