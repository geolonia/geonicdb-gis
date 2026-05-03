import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/auth/useAuth';
import { consumeReturnTo } from '@/api/pkce';

export const AuthCallbackPage = () => {
  const { handleCallback } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    if (!code) {
      setError('認可コードが見つかりません');
      return;
    }
    handleCallback(code)
      .then(() => {
        const returnTo = consumeReturnTo();
        navigate(returnTo?.replace(/^#/, '') ?? '/', { replace: true });
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'ログインに失敗しました');
      });
  }, [handleCallback, navigate]);

  return (
    <div className="flex h-full items-center justify-center bg-slate-50">
      <div className="text-sm text-slate-600">
        {error ? <span className="text-red-600">{error}</span> : 'ログイン処理中...'}
      </div>
    </div>
  );
};
