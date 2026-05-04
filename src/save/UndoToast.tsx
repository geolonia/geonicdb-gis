import { useEffect, useRef, useState } from 'react';
import { Undo2 } from 'lucide-react';

interface UndoToastProps {
  message: string;
  /** ミリ秒。経過後に自動で消える */
  durationMs?: number;
  onUndo: () => void | Promise<void>;
  onDismiss: () => void;
}

export const UndoToast = ({
  message,
  durationMs = 5000,
  onUndo,
  onDismiss,
}: UndoToastProps) => {
  const [pending, setPending] = useState(false);
  // onDismiss は呼び出し側で毎 render 新しい関数 ref になりがちなので
  // ref で包んで auto-dismiss タイマーが再起動しないようにする
  const onDismissRef = useRef(onDismiss);
  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (pending) return;
    const timer = setTimeout(() => onDismissRef.current(), durationMs);
    return () => clearTimeout(timer);
  }, [durationMs, pending]);

  const handleUndo = async () => {
    setPending(true);
    try {
      await onUndo();
    } finally {
      onDismissRef.current();
    }
  };

  return (
    <div className="pointer-events-auto fixed bottom-4 left-1/2 z-40 -translate-x-1/2 rounded-lg bg-slate-900 px-4 py-2 text-sm text-white shadow-lg">
      <div className="flex items-center gap-3">
        <span>{message}</span>
        <button
          type="button"
          onClick={() => void handleUndo()}
          disabled={pending}
          className="inline-flex items-center gap-1 rounded-md border border-slate-600 px-2 py-0.5 text-xs hover:bg-slate-800 disabled:opacity-60"
        >
          <Undo2 size={12} />
          {pending ? '復元中…' : '元に戻す'}
        </button>
      </div>
    </div>
  );
};
