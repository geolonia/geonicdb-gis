import type { SaveState } from './useAutoSave';

const formatTime = (t: number): string => {
  const d = new Date(t);
  return d.toLocaleTimeString('ja-JP', { hour12: false });
};

export const SaveIndicator = ({ state }: { state: SaveState }) => {
  switch (state.status) {
    case 'idle':
      return <span className="text-xs text-slate-400">未編集</span>;
    case 'pending':
      return <span className="text-xs text-slate-500">入力中…</span>;
    case 'saving':
      return <span className="text-xs text-amber-600">保存中…</span>;
    case 'saved':
      return (
        <span className="text-xs text-emerald-600">
          保存済み {state.lastSavedAt ? formatTime(state.lastSavedAt) : ''}
        </span>
      );
    case 'error':
      return (
        <span className="text-xs text-red-600" title={state.error}>
          保存失敗{state.error ? ` (${state.error})` : ''}
        </span>
      );
  }
};
