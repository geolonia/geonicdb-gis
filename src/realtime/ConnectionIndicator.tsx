import type { ConnectionState } from './useEntitySubscription';

interface ConnectionIndicatorProps {
  state: ConnectionState;
  attempt?: number;
  errorMessage?: string;
}

const DOT_CLASS: Record<ConnectionState, string> = {
  idle: 'bg-slate-300',
  connecting: 'bg-amber-400 animate-pulse',
  connected: 'bg-emerald-500',
  reconnecting: 'bg-amber-500 animate-pulse',
  disconnected: 'bg-slate-400',
  error: 'bg-red-500',
};

const LABEL: Record<ConnectionState, string> = {
  idle: '未接続',
  connecting: '接続中…',
  connected: 'ライブ',
  reconnecting: '再接続中…',
  disconnected: '切断',
  error: '接続エラー',
};

export const ConnectionIndicator = ({
  state,
  attempt,
  errorMessage,
}: ConnectionIndicatorProps) => {
  const title =
    state === 'reconnecting' && attempt
      ? `再接続中 (試行 ${attempt})`
      : state === 'error' && errorMessage
      ? errorMessage
      : LABEL[state];
  return (
    <span
      title={title}
      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2 py-1 text-[11px] text-slate-600"
    >
      <span className={`inline-block h-2 w-2 rounded-full ${DOT_CLASS[state]}`} />
      {LABEL[state]}
      {state === 'reconnecting' && attempt ? ` (${attempt})` : ''}
    </span>
  );
};
