import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useCustomDataModels } from '@/data-models/useCustomDataModels';
import { useEntityTypes } from './useEntityTypes';
import type { GeoJsonGeometry } from './types';

interface CreateEntityDialogProps {
  /** 作成対象の geometry。GeoProperty を持たない型では undefined */
  geometry?: GeoJsonGeometry;
  /** 既定で選択する型 (サイドバーでハイライト中の型) */
  defaultType?: string | null;
  busy?: boolean;
  error?: string | null;
  onSubmit: (type: string) => void;
  onClose: () => void;
}

const summarizeGeometry = (g: GeoJsonGeometry): string => {
  switch (g.type) {
    case 'Point': {
      const [lng, lat] = g.coordinates as [number, number];
      return `Point: ${lng.toFixed(6)}, ${lat.toFixed(6)}`;
    }
    case 'LineString':
      return `LineString (${g.coordinates.length} 頂点)`;
    case 'Polygon': {
      const ring = g.coordinates[0] ?? [];
      return `Polygon (外周 ${Math.max(ring.length - 1, 0)} 頂点)`;
    }
    default:
      return g.type;
  }
};

export const CreateEntityDialog = ({
  geometry,
  defaultType,
  busy,
  error,
  onSubmit,
  onClose,
}: CreateEntityDialogProps) => {
  const modelsQ = useCustomDataModels();
  const typesQ = useEntityTypes();

  const types = (() => {
    const set = new Set<string>();
    for (const m of modelsQ.data ?? []) set.add(m.type);
    for (const t of typesQ.data ?? []) set.add(t.typeName);
    return Array.from(set).sort();
  })();

  const [selected, setSelected] = useState<string>(defaultType ?? types[0] ?? '');
  const [customType, setCustomType] = useState<string>('');
  const useCustom = selected === '__custom__';

  useEffect(() => {
    if (!selected && types.length > 0) setSelected(types[0]);
  }, [types, selected]);

  const submit = () => {
    const type = useCustom ? customType.trim() : selected;
    if (!type) return;
    onSubmit(type);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/30">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-5 shadow-xl">
        <div className="mb-3 flex items-start justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-800">エンティティを新規作成</h2>
            <p className="mt-1 font-mono text-[11px] text-slate-500">
              {geometry ? summarizeGeometry(geometry) : '位置情報なし'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="rounded p-1 text-slate-500 hover:bg-slate-100"
          >
            <X size={16} />
          </button>
        </div>

        <label className="block text-sm">
          <span className="text-slate-700">型</span>
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            disabled={busy}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-slate-500 focus:outline-none disabled:bg-slate-50"
          >
            {types.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
            <option value="__custom__">— 新しい型を入力 —</option>
          </select>
        </label>

        {useCustom && (
          <label className="mt-2 block text-sm">
            <span className="text-slate-700">新しい型名 (PascalCase 推奨)</span>
            <input
              type="text"
              value={customType}
              onChange={(e) => setCustomType(e.target.value)}
              placeholder="例: PublicBench"
              disabled={busy}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm focus:border-slate-500 focus:outline-none disabled:bg-slate-50"
            />
          </label>
        )}

        {error && <p className="mt-3 text-xs text-red-600">{error}</p>}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-md border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-60"
          >
            キャンセル
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={busy || (!useCustom ? !selected : !customType.trim())}
            className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60"
          >
            {busy ? '作成中…' : '作成'}
          </button>
        </div>
      </div>
    </div>
  );
};
