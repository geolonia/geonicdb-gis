/** ISO 8601 文字列を "YYYY-MM-DD HH:mm" 形式 (ja-JP) で整形する */
export const formatTimestamp = (iso: unknown): string => {
  if (typeof iso !== 'string' || !iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => n.toString().padStart(2, '0');
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}`
  );
};

/** 「N 分前 / N 時間前 / N 日前」表現。1 週間以上は formatTimestamp にフォールバック */
export const formatRelative = (iso: unknown, now: number = Date.now()): string => {
  if (typeof iso !== 'string' || !iso) return '';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const diffSec = Math.round((now - t) / 1000);
  if (diffSec < 0) return formatTimestamp(iso);
  if (diffSec < 60) return 'たった今';
  if (diffSec < 60 * 60) return `${Math.floor(diffSec / 60)} 分前`;
  if (diffSec < 60 * 60 * 24) return `${Math.floor(diffSec / 3600)} 時間前`;
  if (diffSec < 60 * 60 * 24 * 7) return `${Math.floor(diffSec / 86400)} 日前`;
  return formatTimestamp(iso);
};
