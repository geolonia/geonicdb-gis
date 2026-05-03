import { useEffect, useMemo } from 'react';
import { useCustomDataModels } from './useCustomDataModels';
import { modelToFields } from './modelToFields';
import { useEntityTypes } from '@/entities/useEntityTypes';
import { OPEN_DATA_SCOPE } from '@/config';
import type { CustomDataModel } from './types';
import type { EntityTypeInfo } from '@/entities/useEntityTypes';

interface TypeRow {
  typeName: string;
  /** Custom Data Model 定義があるか */
  hasModel: boolean;
  /** モデル定義 (あれば) */
  model?: CustomDataModel;
  /** 既存エンティティに含まれる属性 (モデル未定義の型でも attributeNames から拾える) */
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
    // モデル定義あり → 上、その後アルファベット
    if (a.hasModel !== b.hasModel) return a.hasModel ? -1 : 1;
    return a.typeName.localeCompare(b.typeName);
  });
};

interface DataModelListProps {
  selectedType: string | null;
  onSelect: (type: string | null) => void;
  entityCount?: number;
}

export const DataModelList = ({
  selectedType,
  onSelect,
  entityCount,
}: DataModelListProps) => {
  const modelsQ = useCustomDataModels();
  const typesQ = useEntityTypes();

  const rows = useMemo(() => buildRows(modelsQ.data, typesQ.data), [modelsQ.data, typesQ.data]);

  // 初期選択: 実エンティティが既にある型を優先、無ければ先頭
  useEffect(() => {
    if (selectedType || rows.length === 0) return;
    const withData = rows.find((r) => r.attributeNames && r.attributeNames.length > 0);
    onSelect((withData ?? rows[0]).typeName);
  }, [rows, selectedType, onSelect]);

  if (modelsQ.isLoading || typesQ.isLoading) {
    return <div className="p-4 text-sm text-slate-500">エンティティ型を読み込み中...</div>;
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
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-200 p-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-800">エンティティ型 ({rows.length})</h2>
          {fetching && <span className="text-xs text-slate-400">同期中...</span>}
        </div>
        <p className="mt-1 text-[11px] text-slate-500">
          scope <code className="rounded bg-slate-100 px-1 font-mono">{OPEN_DATA_SCOPE}</code> 配下のみを対象
        </p>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <ul className="w-44 shrink-0 overflow-y-auto border-r border-slate-200 text-sm">
          {rows.map((r) => (
            <li key={r.typeName}>
              <button
                type="button"
                onClick={() => onSelect(r.typeName)}
                className={`block w-full px-3 py-2 text-left hover:bg-slate-50 ${
                  r.typeName === selected.typeName ? 'bg-slate-100 font-medium' : ''
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-slate-800">{r.typeName}</span>
                  {!r.hasModel && (
                    <span className="rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] text-amber-700">
                      モデル未定義
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-500">
                  {r.model?.domain ?? `${r.attributeNames?.length ?? 0} 属性`}
                </div>
              </button>
            </li>
          ))}
        </ul>

        <div className="flex-1 overflow-y-auto p-3 text-sm">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold text-slate-800">{selected.typeName}</h3>
              {selected.model ? (
                <>
                  <p className="text-xs text-slate-500">{selected.model.description}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    version {selected.model.version} ・{' '}
                    {selected.model.isActive ? 'active' : 'inactive'} ・{' '}
                    {selected.model.additionalProperties
                      ? 'additionalProperties: on'
                      : 'additionalProperties: off'}
                  </p>
                </>
              ) : (
                <p className="text-xs text-amber-700">
                  Custom Data Model 未定義（既存エンティティの属性から推測表示）
                </p>
              )}
            </div>
            {entityCount !== undefined && (
              <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                {entityCount} 件
              </span>
            )}
          </div>

          {selected.model ? (
            <table className="w-full text-xs">
              <thead className="text-slate-500">
                <tr>
                  <th className="border-b border-slate-200 px-2 py-1 text-left">name</th>
                  <th className="border-b border-slate-200 px-2 py-1 text-left">kind</th>
                  <th className="border-b border-slate-200 px-2 py-1 text-left">required</th>
                  <th className="border-b border-slate-200 px-2 py-1 text-left">description</th>
                </tr>
              </thead>
              <tbody>
                {modelToFields(selected.model).map((f) => (
                  <tr key={f.name} className="text-slate-700">
                    <td className="border-b border-slate-100 px-2 py-1 font-mono">{f.name}</td>
                    <td className="border-b border-slate-100 px-2 py-1">{f.kind}</td>
                    <td className="border-b border-slate-100 px-2 py-1">
                      {f.required ? '✓' : ''}
                    </td>
                    <td className="border-b border-slate-100 px-2 py-1 text-slate-500">
                      {f.description ?? ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <ul className="space-y-1 text-xs text-slate-700">
              {(selected.attributeNames ?? []).map((n) => (
                <li key={n} className="font-mono">
                  {n}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
