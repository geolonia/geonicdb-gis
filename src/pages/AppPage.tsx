import { MapView } from '@/map/MapView';
import { useAuth } from '@/auth/useAuth';

interface AppPageProps {
  geoloniaApiKey: string;
}

export const AppPage = ({ geoloniaApiKey }: AppPageProps) => {
  const { tenant, email, logout } = useAuth();

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2">
        <div>
          <h1 className="text-sm font-semibold text-slate-800">GeonicDB GIS</h1>
          <p className="text-xs text-slate-500">
            {tenant ?? '未指定テナント'} / {email ?? ''}
          </p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="rounded-md border border-slate-200 px-3 py-1 text-xs text-slate-600 hover:bg-slate-50"
        >
          ログアウト
        </button>
      </header>
      <main className="relative flex-1">
        <MapView apiKey={geoloniaApiKey} />
      </main>
    </div>
  );
};
