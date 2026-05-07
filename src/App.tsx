import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/auth/AuthProvider';
import { useAuth } from '@/auth/useAuth';
import { LoginPage } from '@/pages/LoginPage';
import { AppPage } from '@/pages/AppPage';
import { DataModelAdminPage } from '@/data-models/DataModelAdminPage';

const baseUrl = import.meta.env.VITE_GEONICDB_URL ?? 'https://geonicdb.geolonia.com';

const RootRoutes = () => {
  const { status } = useAuth();

  if (status === 'loading') {
    return (
      <div className="flex h-full items-center justify-center bg-slate-50 text-sm text-slate-600">
        読み込み中...
      </div>
    );
  }

  if (status !== 'authenticated') {
    return (
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<AppPage />} />
      <Route path="/admin/data-models" element={<DataModelAdminPage />} />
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
