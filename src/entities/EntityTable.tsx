import { useMemo } from 'react';
import { Plus } from 'lucide-react';
import { extractAttrValue } from './attr';
import { StatusBadge } from '@/status/StatusBadge';
import { getEntityStatus } from '@/status/types';
import { modelToFields } from '@/data-models/modelToFields';
import { formatTimestamp } from '@/util/datetime';
import type { CustomDataModel } from '@/data-models/types';
import type { NgsiLdEntity } from './types';

const HIDDEN_KINDS = new Set(['geo', 'object', 'language', 'unknown']);
const MAX_COLUMNS = 4;

const truncateId = (id: string): string => {
  const parts = id.split(':');
  return parts.length > 1 ? parts[parts.length - 1] : id;
};

const fmtCell = (v: unknown): string => {
  if (v == null) return '';
  if (Array.isArray(v)) return v.map(String).join(', ');
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
};

interface EntityTableProps {
  entities: NgsiLdEntity[];
  model?: CustomDataModel;
  selectedEntityId: string | null;
  onSelect: (entityId: string) => void;
  onCreate: () => void;
  /** 読込み中であれば true */
  loading?: boolean;
}

export const EntityTable = ({
  entities,
  model,
  selectedEntityId,
  onSelect,
  onCreate,
  loading,
}: EntityTableProps) => {
  // モデルから表示しやすい属性 (string/number/boolean 系) を最大 MAX_COLUMNS 個まで選ぶ
  const columns = useMemo(() => {
    if (!model) {
      // モデル未定義: 既存エンティティから推測
      const counts = new Map<string, number>();
      for (const e of entities) {
        for (const k of Object.keys(e)) {
          if (['id', 'type', '@context', 'createdAt', 'modifiedAt', 'observedAt', 'scope', 'location'].includes(k)) continue;
          counts.set(k, (counts.get(k) ?? 0) + 1);
        }
      }
      return Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, MAX_COLUMNS)
        .map(([name]) => name);
    }
    return modelToFields(model)
      .filter((f) => !HIDDEN_KINDS.has(f.kind) && f.name !== 'status')
      .slice(0, MAX_COLUMNS)
      .map((f) => f.name);
  }, [model, entities]);

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2">
        <p className="text-xs text-slate-600">
          {entities.length} 件
          {loading && <span className="ml-2 text-slate-400">(同期中…)</span>}
        </p>
        <button
          type="button"
          onClick={onCreate}
          className="flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-xs text-white hover:bg-slate-700"
        >
          <Plus size={12} /> 新規作成
        </button>
      </div>
      <div className="flex-1 overflow-auto">
        {entities.length === 0 ? (
          <p className="p-6 text-center text-xs text-slate-500">
            エンティティがありません。「新規作成」から登録してください。
          </p>
        ) : (
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-slate-50 text-slate-500">
              <tr>
                <th className="border-b border-slate-200 px-2 py-1.5 text-left">id</th>
                <th className="border-b border-slate-200 px-2 py-1.5 text-left">status</th>
                {columns.map((c) => (
                  <th key={c} className="border-b border-slate-200 px-2 py-1.5 text-left font-mono">
                    {c}
                  </th>
                ))}
                <th className="border-b border-slate-200 px-2 py-1.5 text-left">作成</th>
                <th className="border-b border-slate-200 px-2 py-1.5 text-left">更新</th>
              </tr>
            </thead>
            <tbody>
              {entities.map((e) => {
                const isSelected = e.id === selectedEntityId;
                return (
                  <tr
                    key={e.id}
                    onClick={() => onSelect(e.id)}
                    className={`cursor-pointer hover:bg-slate-50 ${
                      isSelected ? 'bg-slate-100' : ''
                    }`}
                  >
                    <td
                      className="border-b border-slate-100 px-2 py-1.5 font-mono text-slate-700"
                      title={e.id}
                    >
                      {truncateId(e.id)}
                    </td>
                    <td className="border-b border-slate-100 px-2 py-1.5">
                      <StatusBadge status={getEntityStatus(e)} size="xs" />
                    </td>
                    {columns.map((c) => (
                      <td
                        key={c}
                        className="border-b border-slate-100 px-2 py-1.5 text-slate-700"
                      >
                        <span className="line-clamp-1 break-all">
                          {fmtCell(extractAttrValue(e[c]))}
                        </span>
                      </td>
                    ))}
                    <td
                      className="border-b border-slate-100 px-2 py-1.5 text-[10px] text-slate-500"
                      title={String(extractAttrValue(e.createdAt) ?? '')}
                    >
                      {formatTimestamp(extractAttrValue(e.createdAt))}
                    </td>
                    <td
                      className="border-b border-slate-100 px-2 py-1.5 text-[10px] text-slate-500"
                      title={String(extractAttrValue(e.modifiedAt) ?? '')}
                    >
                      {formatTimestamp(extractAttrValue(e.modifiedAt))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
