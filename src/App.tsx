import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/auth/AuthProvider';
import { useAuth } from '@/auth/useAuth';
import { LoginPage } from '@/pages/LoginPage';
import { AppPage } from '@/pages/AppPage';

const baseUrl = import.meta.env.VITE_GEONICDB_URL ?? 'https://geonicdb.geolonia.com';
const geoloniaApiKey = import.meta.env.VITE_GEOLONIA_API_KEY ?? 'YOUR-API-KEY';

const RootRoutes = () => {
  const { status } = useAuth();

  if (status === 'loading') {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 text-sm text-slate-600">
        読み込み中...
      </div>
    );
  }

  return (
    <Routes>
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
  <AuthProvider baseUrl={baseUrl}>
    <HashRouter>
      <RootRoutes />
    </HashRouter>
  </AuthProvider>
);
