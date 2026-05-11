import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/useAuth';
import { OPEN_DATA_SCOPE_QUERY } from '@/config';
import { entityQueryKey } from '@/entities/useEntity';
import type { NgsiLdEntity } from '@/entities/types';

export type ConnectionState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected'
  | 'error';

export interface ConnectionStatus {
  state: ConnectionState;
  /** 直近のリトライ回数 / 失敗理由など (主にデバッグ用) */
  attempt?: number;
  errorMessage?: string;
}

interface UseEntitySubscriptionResult extends ConnectionStatus {
  /** 他者が直近に編集したエンティティ ID (UI で衝突警告などに使う) */
  lastForeignChange: { id: string; type: 'created' | 'updated' | 'deleted' } | null;
}

interface EntityEventLike {
  type: 'entityCreated' | 'entityUpdated' | 'entityDeleted';
  tenant: string;
  entityId: string;
  entityType: string;
  data: Record<string, unknown>;
  entity?: Record<string, unknown>;
  timestamp: string;
}

/**
 * 認証済みになったら WebSocket を確立し、`/OpenData` スコープのエンティティ
 * イベントを購読する。受信したイベントで React Query キャッシュを更新する。
 *
 * - entityCreated/Updated: setQueryData で単体キャッシュを更新 +
 *   ['entities'] を invalidate (リスト系を再取得)
 * - entityDeleted: removeQueries(['entity', tenant, id]) + ['entities'] invalidate
 *
 * NOTE: SDK 側のキャッシュ層 (#991) も entity event で自前 invalidate するため
 * 二重作用にはなるが、React Query 側にも明示反映することでフックを使うコンポーネント
 * (`useEntities` 等) が即時 refetch する。
 */
export const useEntitySubscription = (): UseEntitySubscriptionResult => {
  const { db, status, email, tenant } = useAuth();
  const queryClient = useQueryClient();
  const [conn, setConn] = useState<ConnectionStatus>({ state: 'idle' });
  const [lastForeignChange, setLastForeignChange] = useState<
    UseEntitySubscriptionResult['lastForeignChange']
  >(null);

  // 自分が起こしたイベントを区別するため、SDK が emit する EntityEvent の
  // entity.modifiedBy / data.modifiedBy などをログイン ID と比較する。
  const selfRef = useRef<string | null>(email ?? null);
  useEffect(() => {
    selfRef.current = email ?? null;
  }, [email]);

  useEffect(() => {
    if (status !== 'authenticated' || !db) return;
    let unmounted = false;

    const handleEntityEvent = (raw: unknown) => {
      const ev = raw as EntityEventLike;
      if (unmounted) return;
      const id = ev.entityId;
      if (!id) return;

      // 単体キャッシュを更新
      if (ev.type === 'entityCreated' || ev.type === 'entityUpdated') {
        if (ev.entity) {
          queryClient.setQueryData(
            entityQueryKey(tenant, id),
            ev.entity as NgsiLdEntity,
          );
        }
      } else if (ev.type === 'entityDeleted') {
        queryClient.removeQueries({
          queryKey: entityQueryKey(tenant, id),
        });
      }

      // 一覧キャッシュは全種類に影響しうるので一括 invalidate
      void queryClient.invalidateQueries({ queryKey: ['entities'] });
      void queryClient.invalidateQueries({ queryKey: ['entity-types'] });

      // 他者起因か自分起因かを (ベストエフォートで) 識別
      const author =
        ((ev.entity as { modifiedBy?: { value?: string } } | undefined)?.modifiedBy?.value) ??
        ((ev.entity as { createdBy?: { value?: string } } | undefined)?.createdBy?.value) ??
        null;
      const me = selfRef.current;
      const isForeign = !author || !me || author !== me;
      if (isForeign) {
        setLastForeignChange({
          id,
          type:
            ev.type === 'entityCreated'
              ? 'created'
              : ev.type === 'entityUpdated'
              ? 'updated'
              : 'deleted',
        });
      }
    };

    const handleConnected = () =>
      !unmounted && setConn({ state: 'connected' });
    const handleDisconnected = () =>
      !unmounted && setConn((c) => (c.state === 'reconnecting' ? c : { state: 'disconnected' }));
    const handleReconnecting = (raw: unknown) => {
      if (unmounted) return;
      const ev = raw as { attempt?: number };
      setConn({ state: 'reconnecting', attempt: ev.attempt });
    };
    const handleError = (raw: unknown) => {
      if (unmounted) return;
      const err = raw as Error;
      setConn((c) => ({ ...c, state: 'error', errorMessage: err?.message ?? String(err) }));
    };

    db.on('entityCreated', handleEntityEvent);
    db.on('entityUpdated', handleEntityEvent);
    db.on('entityDeleted', handleEntityEvent);
    db.on('connected', handleConnected);
    db.on('disconnected', handleDisconnected);
    db.on('reconnecting', handleReconnecting);
    db.on('error', handleError);

    setConn({ state: 'connecting' });
    db.subscribe({ scopeQ: OPEN_DATA_SCOPE_QUERY });
    void db
      .connect()
      .catch((err: unknown) => {
        if (unmounted) return;
        setConn({
          state: 'error',
          errorMessage: err instanceof Error ? err.message : String(err),
        });
      });

    return () => {
      unmounted = true;
      db.off('entityCreated', handleEntityEvent);
      db.off('entityUpdated', handleEntityEvent);
      db.off('entityDeleted', handleEntityEvent);
      db.off('connected', handleConnected);
      db.off('disconnected', handleDisconnected);
      db.off('reconnecting', handleReconnecting);
      db.off('error', handleError);
      db.disconnect();
    };
  }, [db, status, queryClient, tenant]);

  return { ...conn, lastForeignChange };
};
