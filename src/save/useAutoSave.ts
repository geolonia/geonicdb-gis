import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/useAuth';
import { entityQueryKey } from '@/entities/useEntity';

const DEBOUNCE_MS = 500;

export type SaveStatus = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

export interface SaveState {
  status: SaveStatus;
  lastSavedAt?: number;
  error?: string;
}

interface UseAutoSaveArgs {
  entityId: string | null;
  /** queueAttrUpdate で値を渡す側は素の値（Property の場合は string/number 等） */
  buildAttribute: (name: string, value: unknown) => unknown;
}

/**
 * 属性変更を debounce してまとめて PATCH /entities/{id}/attrs に送る。
 * - 同一 window 内の複数属性変更は 1 回の PATCH に統合
 * - 楽観的更新は呼び出し側で React Query キャッシュを更新
 * - 保存後はサーバ側を真として再フェッチ (invalidate)
 */
export const useAutoSave = ({ entityId, buildAttribute }: UseAutoSaveArgs) => {
  const { db, tenant } = useAuth();
  const queryClient = useQueryClient();

  const [state, setState] = useState<SaveState>({ status: 'idle' });
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queuedRef = useRef<Record<string, unknown>>({});
  const inflightRef = useRef(false);

  // entityId が変わったら pending 中の変更を破棄する (別エンティティへ流れない)
  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    queuedRef.current = {};
    setState({ status: 'idle' });
  }, [entityId]);

  const flush = useCallback(async () => {
    if (!db || !entityId) return;
    if (inflightRef.current) {
      // 進行中なら次の tick で再評価
      timerRef.current = setTimeout(() => void flush(), DEBOUNCE_MS);
      return;
    }
    const queued = queuedRef.current;
    queuedRef.current = {};
    if (Object.keys(queued).length === 0) {
      setState((s) => ({ ...s, status: 'idle' }));
      return;
    }

    inflightRef.current = true;
    setState((s) => ({ ...s, status: 'saving', error: undefined }));

    try {
      // SDK の updateEntity は 204 / 空ボディに対応している
      await db.updateEntity(entityId, queued);
      setState({ status: 'saved', lastSavedAt: Date.now() });
      // サーバ正本で再フェッチ (canceled in-flight は問題なく扱われる)
      await queryClient.invalidateQueries({ queryKey: entityQueryKey(tenant, entityId) });
    } catch (err) {
      const message = err instanceof Error ? err.message : '保存に失敗しました';
      setState({ status: 'error', error: message });
    } finally {
      inflightRef.current = false;
      // flush 中に新しい変更がキューに入った場合に備えて再スケジュール
      if (Object.keys(queuedRef.current).length > 0) {
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => void flush(), DEBOUNCE_MS);
      }
    }
  }, [db, entityId, queryClient, tenant]);

  const queueAttrUpdate = useCallback(
    (name: string, rawValue: unknown) => {
      if (!entityId) return;
      queuedRef.current[name] = buildAttribute(name, rawValue);
      // 既に pending / saving のときは setState を呼ばない (同じ参照を返しても
      // React は reducer を実行する分のコストがある + 親再レンダ抑止のため明示的に no-op)
      setState((s) => {
        if (s.status === 'pending' || s.status === 'saving') return s;
        return { status: 'pending', error: undefined, lastSavedAt: s.lastSavedAt };
      });
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => void flush(), DEBOUNCE_MS);
    },
    [buildAttribute, entityId, flush],
  );

  // unmount cleanup
  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  return useMemo(
    () => ({ state, queueAttrUpdate, flushNow: flush }),
    [state, queueAttrUpdate, flush],
  );
};
