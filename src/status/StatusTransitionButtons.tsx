import { useState } from 'react';
import { transitionsFrom, type Status } from './types';
import { useStatusTransition } from './useStatusTransition';

interface StatusTransitionButtonsProps {
  entityId: string;
  currentStatus: Status | null;
}

export const StatusTransitionButtons = ({
  entityId,
  currentStatus,
}: StatusTransitionButtonsProps) => {
  const { state, apply } = useStatusTransition(entityId);
  const [pendingTo, setPendingTo] = useState<Status | null>(null);
  const [comment, setComment] = useState('');
  const transitions = transitionsFrom(currentStatus);

  if (transitions.length === 0) {
    return (
      <p className="rounded-md border border-slate-200 bg-slate-50 p-2 text-[11px] text-slate-500">
        現在のステータスからの遷移はありません。
      </p>
    );
  }

  const handleClick = (to: Status, requiresComment?: boolean) => {
    if (requiresComment) {
      setPendingTo(to);
      setComment('');
    } else {
      void apply({ to });
    }
  };

  const submitWithComment = () => {
    if (!pendingTo) return;
    void apply({ to: pendingTo, comment: comment.trim() || undefined });
    setPendingTo(null);
    setComment('');
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {transitions.map((t) => (
          <button
            key={t.to}
            type="button"
            disabled={state.status === 'saving'}
            onClick={() => handleClick(t.to, t.requiresComment)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            {t.label}
          </button>
        ))}
      </div>
      {state.status === 'error' && (
        <p className="text-[11px] text-red-600">遷移失敗: {state.error}</p>
      )}
      {pendingTo && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-2">
          <label className="block text-[11px] text-amber-800">
            差し戻し理由
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              placeholder="例: 設置住所が空欄のため確認をお願いします"
              className="mt-1 w-full rounded-md border border-amber-200 px-2 py-1 text-xs focus:border-amber-500 focus:outline-none"
            />
          </label>
          <div className="mt-1.5 flex justify-end gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setPendingTo(null);
                setComment('');
              }}
              className="rounded-md border border-slate-200 px-2 py-0.5 text-slate-600 hover:bg-white"
            >
              キャンセル
            </button>
            <button
              type="button"
              onClick={submitWithComment}
              className="rounded-md bg-red-600 px-2 py-0.5 text-white hover:bg-red-700"
            >
              差し戻す
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
