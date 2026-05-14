import { useEffect, useMemo } from 'react';
import { useCustomDataModels } from './useCustomDataModels';
import { useEntityTypes } from '@/entities/useEntityTypes';
import { OPEN_DATA_SCOPE } from '@/config';
import type { CustomDataModel } from './types';
import type { EntityTypeInfo } from '@/entities/useEntityTypes';

interface TypeRow {
  typeName: string;
  hasModel: boolean;
  model?: CustomDataModel;
  attributeNames?: string[];
}

const buildRows = (
  models: CustomDataModel[] | undefined,
  types: EntityTypeInfo[] | undefined,
): TypeRow[] => {
  const byName = new Map<string, TypeRow>();
  for (const m of models ?? []) {
    byName.set(m.type, { typeName: m.type, hasModel: true, model: m });
  }
  for (const t of types ?? []) {
    const existing = byName.get(t.typeName);
    if (existing) {
      existing.attributeNames = t.attributeNames;
    } else {
      byName.set(t.typeName, {
        typeName: t.typeName,
        hasModel: false,
        attributeNames: t.attributeNames,
      });
    }
  }
  return Array.from(byName.values()).sort((a, b) => {
    if (a.hasModel !== b.hasModel) return a.hasModel ? -1 : 1;
    return a.typeName.localeCompare(b.typeName);
  });
};

interface TypeSelectorProps {
  selectedType: string | null;
  onSelect: (type: string | null) => void;
  entityCount?: number;
}

/** サイドバーに置くコンパクトな型選択 UI (dropdown + 簡易メタ情報のみ) */
export const TypeSelector = ({ selectedType, onSelect, entityCount }: TypeSelectorProps) => {
  const modelsQ = useCustomDataModels();
  const typesQ = useEntityTypes();

  const rows = useMemo(() => buildRows(modelsQ.data, typesQ.data), [modelsQ.data, typesQ.data]);

  useEffect(() => {
    if (selectedType || rows.length === 0) return;
    const withData = rows.find((r) => r.attributeNames && r.attributeNames.length > 0);
    onSelect((withData ?? rows[0]).typeName);
  }, [rows, selectedType, onSelect]);

  if (modelsQ.isLoading || typesQ.isLoading) {
    return <div className="p-4 text-sm text-slate-500">読み込み中…</div>;
  }

  const error = modelsQ.error ?? typesQ.error;
  if (error) {
    return (
      <div className="p-4 text-sm">
        <p className="text-red-600">取得に失敗しました</p>
        <p className="mt-1 text-xs text-slate-500">{error.message}</p>
        <button
          type="button"
          onClick={() => {
            void modelsQ.refetch();
            void typesQ.refetch();
          }}
          className="mt-3 rounded-md border border-slate-200 px-3 py-1 text-xs text-slate-600 hover:bg-slate-50"
        >
          再試行
        </button>
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="p-4 text-sm text-slate-500">
        <p>エンティティ型が見つかりません</p>
        <p className="mt-2 text-xs">
          このテナントには Custom Data Model も既存エンティティもありません。
        </p>
      </div>
    );
  }

  const selected = rows.find((r) => r.typeName === selectedType) ?? rows[0];
  const fetching = modelsQ.isFetching || typesQ.isFetching;

  return (
    <div className="flex h-full flex-col p-3">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-800">エンティティ型</h2>
        {fetching && <span className="text-[10px] text-slate-400">同期中…</span>}
      </div>
      <p className="mt-1 text-[11px] text-slate-500">
        scope <code className="rounded bg-slate-100 px-1 font-mono">{OPEN_DATA_SCOPE}</code> 配下
      </p>

      <label className="mt-3 block">
        <span className="text-[11px] text-slate-500">表示中の型 ({rows.length})</span>
        <select
          value={selected.typeName}
          onChange={(e) => onSelect(e.target.value)}
          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 font-mono text-sm focus:border-slate-500 focus:outline-none"
        >
          {rows.map((r) => (
            <option key={r.typeName} value={r.typeName}>
              {r.typeName}
              {r.hasModel ? '' : ' (モデル未定義)'}
            </option>
          ))}
        </select>
      </label>

      {entityCount !== undefined && (
        <p className="mt-2 text-[11px] text-slate-500">
          該当: <span className="font-medium text-slate-700">{entityCount}</span> 件
        </p>
      )}

      {selected.model?.description && (
        <p className="mt-3 line-clamp-3 text-[11px] text-slate-500">
          {selected.model.description}
        </p>
      )}
      {!selected.hasModel && (
        <p className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] text-amber-800">
          Custom Data Model 未定義 (既存エンティティから推測)
        </p>
      )}
    </div>
  );
};
