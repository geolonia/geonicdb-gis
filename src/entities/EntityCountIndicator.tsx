interface EntityCountIndicatorProps {
  loaded: number;
  total: number | undefined;
  /** すべて取得完了 (プログレスバーをフェードアウト) */
  done: boolean;
  /** 1 ページ目を取得中はスピナー風に薄く表示 */
  initialLoading: boolean;
}

/**
 * 地図 / リストの下に浮かべる "loaded / total" ピル。
 * pulse の entity-count パターン (背景のプログレスバー + 数値テキスト) を踏襲する。
 *
 * total が未取得のあいだは loaded のみ表示。完了時はプログレスバーをフェードして
 * 件数だけ残す。
 */
export const EntityCountIndicator = ({
  loaded,
  total,
  done,
  initialLoading,
}: EntityCountIndicatorProps) => {
  const pct =
    total === undefined ? 0 : total > 0 ? Math.min(100, (loaded / total) * 100) : 100;
  const text = total === undefined ? `${loaded}` : `${loaded} / ${total}`;
  const visible = initialLoading || loaded > 0 || total !== undefined;
  if (!visible) return null;
  return (
    <div
      className={`pointer-events-none absolute bottom-3 left-1/2 z-20 min-w-[140px] -translate-x-1/2 overflow-hidden rounded-full border border-slate-200 bg-white/95 font-mono text-[11px] shadow transition-opacity duration-300 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div
        className={`absolute inset-y-0 left-0 bg-emerald-500/30 transition-all duration-300 ease-out ${
          done ? 'opacity-0' : 'opacity-100'
        }`}
        style={{ width: `${pct}%` }}
      />
      <div className="relative px-3 py-1 text-center text-slate-700">
        {initialLoading && loaded === 0 ? '読み込み中…' : text}
      </div>
    </div>
  );
};
