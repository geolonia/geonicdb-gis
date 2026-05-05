import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/useAuth';
import type { GeoJsonGeometry } from './types';
import { entityQueryKey } from './useEntity';

const DEBOUNCE_MS = 500;

export type GeoSaveStatus = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

export interface GeoSaveState {
  status: GeoSaveStatus;
  error?: string;
}

interface UseUpdateGeometryArgs {
  entityId: string | null;
  /** 編集対象の GeoProperty 属性名 (デフォルト: 'location') */
  attrName?: string;
}

/**
 * 1 つの GeoProperty 属性をデバウンス付きで PATCH する。
 * 頂点ドラッグ中に大量に発火する `draw.update` を 500ms にまとめてサーバへ送る。
 */
export const useUpdateGeometry = ({ entityId, attrName = 'location' }: UseUpdateGeometryArgs) => {
  const { db, tenant } = useAuth();
  const queryClient = useQueryClient();
  const [state, setState] = useState<GeoSaveState>({ status: 'idle' });
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queuedRef = useRef<GeoJsonGeometry | null>(null);
  const inflightRef = useRef(false);

  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    queuedRef.current = null;
    setState({ status: 'idle' });
  }, [entityId]);

  const flush = useCallback(async () => {
    if (!db || !entityId) return;
    if (inflightRef.current) {
      timerRef.current = setTimeout(() => void flush(), DEBOUNCE_MS);
      return;
    }
    const geometry = queuedRef.current;
    queuedRef.current = null;
    if (!geometry) return;

    inflightRef.current = true;
    setState({ status: 'saving' });
    try {
      await db.updateEntity(entityId, {
        [attrName]: { type: 'GeoProperty', value: geometry },
      });
      setState({ status: 'saved' });
      await queryClient.invalidateQueries({ queryKey: entityQueryKey(tenant, entityId) });
      await queryClient.invalidateQueries({ queryKey: ['entities'] });
    } catch (err) {
      setState({
        status: 'error',
        error: err instanceof Error ? err.message : 'ジオメトリの保存に失敗しました',
      });
    } finally {
      inflightRef.current = false;
      if (queuedRef.current) {
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => void flush(), DEBOUNCE_MS);
      }
    }
  }, [db, entityId, attrName, queryClient, tenant]);

  const queueUpdate = useCallback(
    (geometry: GeoJsonGeometry) => {
      if (!entityId) return;
      queuedRef.current = geometry;
      setState((s) => (s.status === 'saving' ? s : { status: 'pending' }));
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => void flush(), DEBOUNCE_MS);
    },
    [entityId, flush],
  );

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  return { state, queueUpdate };
};
