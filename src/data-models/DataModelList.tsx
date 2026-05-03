import { useState } from 'react';
import { useCustomDataModels } from './useCustomDataModels';
import { modelToFields } from './modelToFields';

export const DataModelList = () => {
  const { data: models, isLoading, error, refetch, isFetching } = useCustomDataModels();
  const [selectedType, setSelectedType] = useState<string | null>(null);

  if (isLoading) {
    return <div className="p-4 text-sm text-slate-500">データモデルを読み込み中...</div>;
  }

  if (error) {
    return (
      <div className="p-4 text-sm">
        <p className="text-red-600">取得に失敗しました</p>
        <p className="mt-1 text-xs text-slate-500">{error.message}</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-3 rounded-md border border-slate-200 px-3 py-1 text-xs text-slate-600 hover:bg-slate-50"
        >
          再試行
        </button>
      </div>
    );
  }

  if (!models || models.length === 0) {
    return (
      <div className="p-4 text-sm text-slate-500">
        <p>データモデルが登録されていません</p>
        <p className="mt-2 text-xs">
          管理画面 (未実装) から `seeds/` のテンプレートを投入する想定。
        </p>
      </div>
    );
  }

  const selected = models.find((m) => m.type === selectedType) ?? models[0];
  const fields = modelToFields(selected);

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-200 p-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-800">データモデル ({models.length})</h2>
          {isFetching && <span className="text-xs text-slate-400">同期中...</span>}
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <ul className="w-44 shrink-0 overflow-y-auto border-r border-slate-200 text-sm">
          {models.map((m) => (
            <li key={m.type}>
              <button
                type="button"
                onClick={() => setSelectedType(m.type)}
                className={`block w-full px-3 py-2 text-left hover:bg-slate-50 ${
                  m.type === selected.type ? 'bg-slate-100 font-medium' : ''
                }`}
              >
                <div className="text-slate-800">{m.type}</div>
                <div className="text-xs text-slate-500">{m.domain}</div>
              </button>
            </li>
          ))}
        </ul>

        <div className="flex-1 overflow-y-auto p-3 text-sm">
          <div className="mb-3">
            <h3 className="font-semibold text-slate-800">{selected.type}</h3>
            <p className="text-xs text-slate-500">{selected.description}</p>
            <p className="mt-1 text-xs text-slate-400">
              version {selected.version} ・ {selected.isActive ? 'active' : 'inactive'} ・{' '}
              {selected.additionalProperties ? 'additionalProperties: on' : 'additionalProperties: off'}
            </p>
          </div>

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
              {fields.map((f) => (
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
        </div>
      </div>
    </div>
  );
};
