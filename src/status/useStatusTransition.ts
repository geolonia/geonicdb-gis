import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/useAuth';
import { entityQueryKey } from '@/entities/useEntity';
import type { Status } from './types';

export type TransitionState =
  | { status: 'idle' }
  | { status: 'saving' }
  | { status: 'error'; error: string };

interface ApplyArgs {
  to: Status;
  /** rejected 時のレビューコメント (省略可) */
  comment?: string;
}

/**
 * status と監査属性 (submittedAt/By, reviewedAt/By/Comment, publishedAt) を
 * まとめて PATCH /entities/{id}/attrs で更新する。
 *
 * 監査属性は遷移先によって付与する:
 *   draft → in_review : submittedAt/By
 *   in_review → published : reviewedAt/By, publishedAt
 *   in_review → rejected : reviewedAt/By, reviewComment
 */
export const useStatusTransition = (entityId: string | null) => {
  const { db, tenant, email } = useAuth();
  const queryClient = useQueryClient();
  const [state, setState] = useState<TransitionState>({ status: 'idle' });

  const apply = useCallback(
    async ({ to, comment }: ApplyArgs) => {
      if (!db || !entityId) return;
      const now = new Date().toISOString();
      const reviewer = email ?? 'unknown';
      const attrs: Record<string, unknown> = {
        status: { type: 'Property', value: to },
      };

      if (to === 'in_review') {
        attrs.submittedAt = { type: 'Property', value: now };
        attrs.submittedBy = { type: 'Property', value: reviewer };
      } else if (to === 'published') {
        attrs.reviewedAt = { type: 'Property', value: now };
        attrs.reviewedBy = { type: 'Property', value: reviewer };
        attrs.publishedAt = { type: 'Property', value: now };
      } else if (to === 'rejected') {
        attrs.reviewedAt = { type: 'Property', value: now };
        attrs.reviewedBy = { type: 'Property', value: reviewer };
        if (comment) {
          attrs.reviewComment = { type: 'Property', value: comment };
        }
      }

      setState({ status: 'saving' });
      try {
        await db.updateEntity(entityId, attrs);
        setState({ status: 'idle' });
        await queryClient.invalidateQueries({ queryKey: entityQueryKey(tenant, entityId) });
        await queryClient.invalidateQueries({ queryKey: ['entities'] });
      } catch (err) {
        setState({
          status: 'error',
          error: err instanceof Error ? err.message : 'ステータス遷移に失敗しました',
        });
      }
    },
    [db, entityId, email, queryClient, tenant],
  );

  return { state, apply };
};
