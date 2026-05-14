import { useEffect, useMemo } from 'react';
import {
  useInfiniteQuery,
  useQuery,
  type UseInfiniteQueryResult,
} from '@tanstack/react-query';
import { useAuth } from '@/auth/useAuth';
import { OPEN_DATA_SCOPE_QUERY } from '@/config';
import type { NgsiLdEntity } from './types';

const PAGE_SIZE = 100;

const entitiesKey = (tenant: string | undefined, type: string | null) =>
  ['entities', tenant ?? '__none__', type ?? '__none__', OPEN_DATA_SCOPE_QUERY] as const;

const countKey = (tenant: string | undefined, type: string | null) =>
  ['entity-count', tenant ?? '__none__', type ?? '__none__', OPEN_DATA_SCOPE_QUERY] as const;

interface UseEntitiesOptions {
  type: string | null;
}

export interface UseEntitiesResult {
  /** これまでに取得したエンティティの累積。ページ取得が完了するたびに伸びる */
  entities: NgsiLdEntity[] | undefined;
  /** サーバ側で集計した総件数 (db.count)。取得前は undefined */
  total: number | undefined;
  /** 既にフェッチした件数 (= entities.length) */
  loaded: number;
  /** 1 ページ目を取得中 */
  isLoadingInitial: boolean;
  /** 2 ページ目以降を取得中 */
  isLoadingMore: boolean;
  /** すべて取得完了 (これ以上ページが無い) */
  isComplete: boolean;
  /** 任意の手動取得 (現状未使用) */
  fetchNextPage: UseInfiniteQueryResult<{ pages: NgsiLdEntity[][] }>['fetchNextPage'];
  error: Error | null;
}

/**
 * NGSI-LD entities をページネーションで段階的に取得するフック。
 * - 1 ページ 100 件、完了するまで自動で次ページを連続フェッチ
 * - 並行して db.count(...) で総件数を取得 (進捗バー表示用)
 * - scopeQ で /OpenData 配下に限定
 */
export const useEntities = ({ type }: UseEntitiesOptions): UseEntitiesResult => {
  const { db, tenant, status } = useAuth();
  const enabled = status === 'authenticated' && !!db && !!type;

  const infinite = useInfiniteQuery({
    queryKey: entitiesKey(tenant, type),
    enabled,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      if (!db || !type) return [] as NgsiLdEntity[];
      const list = (await db.getEntities({
        type,
        limit: PAGE_SIZE,
        offset: pageParam as number,
        scopeQ: OPEN_DATA_SCOPE_QUERY,
      })) as unknown as NgsiLdEntity[];
      return list ?? [];
    },
    getNextPageParam: (lastPage, allPages) => {
      if (!Array.isArray(lastPage) || lastPage.length < PAGE_SIZE) return undefined;
      // 累積件数を次ページの offset として渡す
      return allPages.reduce((acc, p) => acc + p.length, 0);
    },
  });

  // ページがまだあれば自動で次を取りに行く
  useEffect(() => {
    if (!enabled) return;
    if (infinite.hasNextPage && !infinite.isFetchingNextPage) {
      void infinite.fetchNextPage();
    }
  }, [enabled, infinite.hasNextPage, infinite.isFetchingNextPage, infinite.fetchNextPage]);

  // 並列で総件数を取得 (進捗表示用)。失敗しても致命的ではないので silent fail
  const countQuery = useQuery({
    queryKey: countKey(tenant, type),
    enabled,
    queryFn: async () => {
      if (!db || !type) return 0;
      return (await db.count({ type, scopeQ: OPEN_DATA_SCOPE_QUERY })) as unknown as number;
    },
    // count の頻繁な再フェッチは不要 (entities の更新時に invalidate される)
    staleTime: 30_000,
  });

  const entities = useMemo<NgsiLdEntity[] | undefined>(() => {
    if (!infinite.data) return undefined;
    return infinite.data.pages.flat();
  }, [infinite.data]);

  return {
    entities,
    total: typeof countQuery.data === 'number' ? countQuery.data : undefined,
    loaded: entities?.length ?? 0,
    isLoadingInitial: enabled && infinite.isLoading,
    isLoadingMore: !!infinite.isFetchingNextPage,
    isComplete:
      enabled &&
      !infinite.isLoading &&
      !infinite.hasNextPage &&
      !infinite.isFetchingNextPage,
    fetchNextPage: infinite.fetchNextPage,
    error: (infinite.error ?? countQuery.error) as Error | null,
  };
};
