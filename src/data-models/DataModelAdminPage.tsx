import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Upload, X } from 'lucide-react';
import { useAuth } from '@/auth/useAuth';
import { useCustomDataModels } from './useCustomDataModels';
import {
  useCreateDataModel,
  useDeleteDataModel,
  useUpdateDataModel,
} from './mutations';
import { SEED_DATA_MODELS } from '@/seeds';
import type {
  CreateDataModelInput,
  CustomDataModel,
  NgsiType,
  PropertyDetail,
  ValueType,
} from './types';

const VALUE_TYPE_OPTIONS: ValueType[] = [
  'string',
  'number',
  'integer',
  'boolean',
  'array',
  'object',
  'geojson',
  'uri',
  'datetime',
];
const NGSI_TYPE_OPTIONS: NgsiType[] = ['Property', 'GeoProperty', 'Relationship', 'LanguageProperty'];

export const DataModelAdminPage = () => {
  const { tenant, email, logout } = useAuth();
  const modelsQ = useCustomDataModels();
  const createMutation = useCreateDataModel();
  const updateMutation = useUpdateDataModel();
  const deleteMutation = useDeleteDataModel();

  const [bulkLog, setBulkLog] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [creating, setCreating] = useState(false);
  const [addingAttrTo, setAddingAttrTo] = useState<CustomDataModel | null>(null);

  const existingTypes = useMemo(
    () => new Set((modelsQ.data ?? []).map((m) => m.type)),
    [modelsQ.data],
  );

  const handleBulkSeed = async () => {
    setBulkBusy(true);
    setBulkLog([]);
    for (const seed of SEED_DATA_MODELS) {
      if (existingTypes.has(seed.type)) {
        setBulkLog((l) => [...l, `↺ ${seed.type}: 既に存在 (skip)`]);
        continue;
      }
      try {
        await createMutation.mutateAsync(seed);
        setBulkLog((l) => [...l, `✓ ${seed.type}: 投入`]);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setBulkLog((l) => [...l, `✗ ${seed.type}: 失敗 — ${msg}`]);
      }
    }
    setBulkBusy(false);
  };

  const handleDelete = async (m: CustomDataModel) => {
    if (!window.confirm(`Custom Data Model "${m.type}" を削除します。よろしいですか？`)) return;
    try {
      await deleteMutation.mutateAsync(m.type);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : '削除に失敗しました');
    }
  };

  return (
    <div className="flex h-full flex-col bg-slate-50">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft size={14} /> 地図に戻る
          </Link>
          <div>
            <h1 className="text-sm font-semibold text-slate-800">データモデル管理</h1>
            <p className="text-xs text-slate-500">
              {tenant ?? '未指定テナント'} / {email ?? ''}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="rounded-md border border-slate-200 px-3 py-1 text-xs text-slate-600 hover:bg-slate-50"
        >
          ログアウト
        </button>
      </header>

      <main className="flex-1 overflow-y-auto p-4">
        <div className="mx-auto max-w-4xl space-y-4">
          <section className="rounded-md border border-slate-200 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-800">
                  初期テンプレート投入
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  AED / PointOfInterest / EvacuationShelter / HazardZone を一括投入。
                  既存モデルはスキップされます。
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleBulkSeed()}
                disabled={bulkBusy}
                className="flex shrink-0 items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-xs text-white hover:bg-slate-700 disabled:opacity-60"
              >
                <Upload size={14} /> {bulkBusy ? '投入中...' : 'テンプレ一括投入'}
              </button>
            </div>
            {bulkLog.length > 0 && (
              <ul className="mt-3 space-y-0.5 rounded-md bg-slate-50 p-2 font-mono text-[11px] text-slate-700">
                {bulkLog.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-md border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2">
              <h2 className="text-sm font-semibold text-slate-800">
                登録済みモデル ({modelsQ.data?.length ?? 0})
              </h2>
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50"
              >
                <Plus size={14} /> 新規モデル (JSON)
              </button>
            </div>
            {modelsQ.isLoading && (
              <p className="px-4 py-3 text-xs text-slate-500">読み込み中…</p>
            )}
            {modelsQ.error && (
              <p className="px-4 py-3 text-xs text-red-600">
                取得失敗: {modelsQ.error.message}
              </p>
            )}
            {modelsQ.data && modelsQ.data.length === 0 && (
              <p className="px-4 py-3 text-xs text-slate-500">
                まだモデルがありません。テンプレ一括投入を試してみてください。
              </p>
            )}
            <ul className="divide-y divide-slate-100">
              {(modelsQ.data ?? []).map((m) => (
                <li key={m.type} className="flex items-start justify-between gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-medium text-slate-800">
                        {m.type}
                      </span>
                      <span className="rounded-full border border-slate-200 px-1.5 py-0 text-[10px] text-slate-500">
                        v{m.version}
                      </span>
                      {!m.isActive && (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0 text-[10px] text-amber-700">
                          inactive
                        </span>
                      )}
                    </div>
                    {m.description && (
                      <p className="mt-0.5 text-xs text-slate-500">{m.description}</p>
                    )}
                    <p className="mt-1 text-[11px] text-slate-400">
                      {Object.keys(m.propertyDetails).length} 属性 ・ {m.domain}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setAddingAttrTo(m)}
                      className="flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-50"
                    >
                      <Plus size={12} /> 属性追加
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(m)}
                      disabled={deleteMutation.isPending}
                      className="flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] text-slate-700 hover:bg-red-50 hover:text-red-600 disabled:opacity-60"
                    >
                      <Trash2 size={12} /> 削除
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>

      {creating && (
        <CreateModelDialog
          onClose={() => setCreating(false)}
          onSubmit={async (input) => {
            await createMutation.mutateAsync(input);
            setCreating(false);
          }}
          busy={createMutation.isPending}
        />
      )}

      {addingAttrTo && (
        <AddAttrDialog
          model={addingAttrTo}
          onClose={() => setAddingAttrTo(null)}
          onSubmit={async (name, detail) => {
            await updateMutation.mutateAsync({
              type: addingAttrTo.type,
              input: {
                propertyDetails: {
                  ...addingAttrTo.propertyDetails,
                  [name]: detail,
                },
              },
            });
            setAddingAttrTo(null);
          }}
          busy={updateMutation.isPending}
        />
      )}
    </div>
  );
};

interface CreateModelDialogProps {
  onClose: () => void;
  onSubmit: (input: CreateDataModelInput) => Promise<void>;
  busy?: boolean;
}

const SAMPLE_MODEL_JSON = `{
  "type": "MyType",
  "domain": "civic.misc",
  "description": "説明",
  "contextUrl": "https://uri.etsi.org/ngsi-ld/v1/ngsi-ld-core-context.jsonld",
  "isActive": true,
  "additionalProperties": false,
  "propertyDetails": {
    "location": {
      "ngsiType": "GeoProperty",
      "valueType": "geojson",
      "required": true
    },
    "name": {
      "ngsiType": "Property",
      "valueType": "string",
      "required": true,
      "validation": { "maxLength": 256 }
    }
  }
}`;

const CreateModelDialog = ({ onClose, onSubmit, busy }: CreateModelDialogProps) => {
  const [text, setText] = useState(SAMPLE_MODEL_JSON);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    let parsed: CreateDataModelInput;
    try {
      parsed = JSON.parse(text) as CreateDataModelInput;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'JSON が不正です');
      return;
    }
    if (!parsed.type || typeof parsed.type !== 'string') {
      setError('"type" フィールドが必要です');
      return;
    }
    try {
      await onSubmit(parsed);
    } catch (e) {
      setError(e instanceof Error ? e.message : '作成に失敗しました');
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/30 p-4">
      <div className="flex max-h-full w-full max-w-2xl flex-col rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 p-3">
          <h2 className="text-sm font-semibold text-slate-800">新規モデル (JSON)</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="rounded p-1 text-slate-500 hover:bg-slate-100"
          >
            <X size={16} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={busy}
            rows={20}
            className="w-full rounded-md border border-slate-200 p-2 font-mono text-xs focus:border-slate-500 focus:outline-none disabled:bg-slate-50"
          />
          {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 p-3">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-md border border-slate-200 px-3 py-1 text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-60"
          >
            キャンセル
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={busy}
            className="rounded-md bg-slate-900 px-3 py-1 text-xs font-medium text-white hover:bg-slate-700 disabled:opacity-60"
          >
            {busy ? '作成中...' : '作成'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface AddAttrDialogProps {
  model: CustomDataModel;
  onClose: () => void;
  onSubmit: (name: string, detail: PropertyDetail) => Promise<void>;
  busy?: boolean;
}

const AddAttrDialog = ({ model, onClose, onSubmit, busy }: AddAttrDialogProps) => {
  const [name, setName] = useState('');
  const [ngsiType, setNgsiType] = useState<NgsiType>('Property');
  const [valueType, setValueType] = useState<ValueType>('string');
  const [required, setRequired] = useState(false);
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (!name.trim()) {
      setError('属性名は必須です');
      return;
    }
    if (model.propertyDetails[name]) {
      setError(`属性 "${name}" は既に存在します`);
      return;
    }
    const detail: PropertyDetail = {
      ngsiType,
      valueType: ngsiType === 'GeoProperty' ? 'geojson' : valueType,
      required,
      description: description.trim() || undefined,
    };
    try {
      await onSubmit(name.trim(), detail);
    } catch (e) {
      setError(e instanceof Error ? e.message : '追加に失敗しました');
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/30 p-4">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-4 shadow-xl">
        <div className="mb-3 flex items-start justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-800">属性を追加</h2>
            <p className="mt-0.5 text-[11px] text-slate-500">対象: <code className="font-mono">{model.type}</code></p>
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

        <label className="block text-xs">
          <span className="text-slate-700">属性名</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={busy}
            placeholder="例: installer"
            className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1 font-mono text-xs focus:border-slate-500 focus:outline-none disabled:bg-slate-50"
          />
        </label>

        <label className="mt-3 block text-xs">
          <span className="text-slate-700">NGSI 型</span>
          <select
            value={ngsiType}
            onChange={(e) => setNgsiType(e.target.value as NgsiType)}
            disabled={busy}
            className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1 text-xs focus:border-slate-500 focus:outline-none disabled:bg-slate-50"
          >
            {NGSI_TYPE_OPTIONS.map((v) => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </label>

        {ngsiType === 'Property' && (
          <label className="mt-3 block text-xs">
            <span className="text-slate-700">値型</span>
            <select
              value={valueType}
              onChange={(e) => setValueType(e.target.value as ValueType)}
              disabled={busy}
              className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1 text-xs focus:border-slate-500 focus:outline-none disabled:bg-slate-50"
            >
              {VALUE_TYPE_OPTIONS.map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </label>
        )}

        <label className="mt-3 inline-flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={required}
            onChange={(e) => setRequired(e.target.checked)}
            disabled={busy}
            className="h-3.5 w-3.5 rounded border-slate-300"
          />
          <span className="text-slate-700">必須属性にする</span>
        </label>

        <label className="mt-3 block text-xs">
          <span className="text-slate-700">説明 (任意)</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={busy}
            rows={2}
            placeholder="ツールチップ / フィールドラベルとして表示されます"
            className="mt-1 w-full rounded-md border border-slate-200 px-2 py-1 text-xs focus:border-slate-500 focus:outline-none disabled:bg-slate-50"
          />
        </label>

        {error && <p className="mt-2 text-[11px] text-red-600">{error}</p>}

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-md border border-slate-200 px-3 py-1 text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-60"
          >
            キャンセル
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={busy}
            className="rounded-md bg-slate-900 px-3 py-1 text-xs font-medium text-white hover:bg-slate-700 disabled:opacity-60"
          >
            {busy ? '追加中...' : '追加'}
          </button>
        </div>
      </div>
    </div>
  );
};
