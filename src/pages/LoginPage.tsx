import { useAuth } from '@/auth/useAuth';

export const LoginPage = () => {
  const { login } = useAuth();

  return (
    <div className="flex h-full items-center justify-center bg-slate-50">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-slate-800">GeonicDB GIS</h1>
        <p className="mt-2 text-sm text-slate-500">自治体オープンデータ編集システム</p>
        <button
          type="button"
          onClick={() => {
            void login(window.location.hash || '#/');
          }}
          className="mt-6 w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
        >
          ログイン
        </button>
      </div>
    </div>
  );
};
