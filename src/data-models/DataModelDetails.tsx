import { useMemo } from 'react';
import { useCustomDataModels } from './useCustomDataModels';
import { useEntityTypes } from '@/entities/useEntityTypes';
import { modelToFields } from './modelToFields';

interface DataModelDetailsProps {
  type: string | null;
}

/** 地図エリアのタブ「データモデル」の中身。propertyDetails 表 + メタ情報。 */
export const DataModelDetails = ({ type }: DataModelDetailsProps) => {
  const modelsQ = useCustomDataModels();
  const typesQ = useEntityTypes();

  const model = useMemo(
    () => modelsQ.data?.find((m) => m.type === type),
    [modelsQ.data, type],
  );
  const inferred = useMemo(
    () => typesQ.data?.find((t) => t.typeName === type),
    [typesQ.data, type],
  );

  if (!type) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-slate-500">
        左でエンティティ型を選択してください
      </div>
    );
  }

  if (!model && !inferred) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-slate-500">
        型情報を読み込み中…
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto bg-white p-4">
      <div className="mx-auto max-w-3xl">
        <header className="mb-4">
          <h2 className="font-mono text-lg font-semibold text-slate-800">{type}</h2>
          {model ? (
            <>
              {model.description && (
                <p className="mt-1 text-sm text-slate-600">{model.description}</p>
              )}
              <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                <span className="rounded-full border border-slate-200 px-2 py-0.5 text-slate-600">
                  v{model.version}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 ${
                    model.isActive
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-amber-200 bg-amber-50 text-amber-700'
                  }`}
                >
                  {model.isActive ? 'active' : 'inactive'}
                </span>
                <span className="rounded-full border border-slate-200 px-2 py-0.5 text-slate-600">
                  additionalProperties: {model.additionalProperties ? 'on' : 'off'}
                </span>
                <span className="rounded-full border border-slate-200 px-2 py-0.5 text-slate-600">
                  domain: {model.domain}
                </span>
                {model.contextUrl && (
                  <a
                    href={model.contextUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full border border-slate-200 px-2 py-0.5 text-slate-600 hover:bg-slate-50"
                  >
                    context ↗
                  </a>
                )}
              </div>
            </>
          ) : (
            <p className="mt-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-xs text-amber-800">
              Custom Data Model 未定義 — 既存エンティティの属性から推測しています
            </p>
          )}
        </header>

        {model ? (
          <table className="w-full text-sm">
            <thead className="text-xs text-slate-500">
              <tr>
                <th className="border-b border-slate-200 px-2 py-1.5 text-left font-medium">
                  属性
                </th>
                <th className="border-b border-slate-200 px-2 py-1.5 text-left font-medium">
                  種別
                </th>
                <th className="border-b border-slate-200 px-2 py-1.5 text-left font-medium">
                  必須
                </th>
                <th className="border-b border-slate-200 px-2 py-1.5 text-left font-medium">
                  説明
                </th>
              </tr>
            </thead>
            <tbody>
              {modelToFields(model).map((f) => (
                <tr key={f.name} className="text-slate-700">
                  <td className="border-b border-slate-100 px-2 py-1.5 font-mono text-xs">
                    {f.name}
                  </td>
                  <td className="border-b border-slate-100 px-2 py-1.5 text-xs">
                    {f.kind}
                    {f.enumValues && f.enumValues.length > 0 && (
                      <span className="ml-1 text-[10px] text-slate-400">enum</span>
                    )}
                  </td>
                  <td className="border-b border-slate-100 px-2 py-1.5 text-xs">
                    {f.required ? '✓' : ''}
                  </td>
                  <td className="border-b border-slate-100 px-2 py-1.5 text-xs text-slate-500">
                    {f.description ?? ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <ul className="space-y-1 text-xs text-slate-700">
            {(inferred?.attributeNames ?? []).map((n) => (
              <li key={n} className="font-mono">
                {n}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
