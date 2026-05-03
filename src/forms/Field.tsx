import type { FieldConfig } from '@/data-models/modelToFields';
import { extractAttrValue } from '@/entities/attr';

interface FieldProps {
  config: FieldConfig;
  /** Entity 属性の raw 値 (normalized 形式)。未設定なら undefined */
  rawAttribute: unknown;
  /** 値変更通知 (素の値、normalized は呼び出し側で組み立てる) */
  onChange: (value: unknown) => void;
  /** サーバから返されたバリデーションエラー (該当属性のみ) */
  error?: string;
  disabled?: boolean;
}

const InputClasses =
  'mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-slate-500 focus:outline-none disabled:bg-slate-50';

const StringInput = ({ config, value, onChange, disabled }: {
  config: FieldConfig;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) => {
  const enumValues = config.enumValues;
  if (enumValues && enumValues.length > 0) {
    return (
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className={InputClasses}
      >
        <option value="">— 選択 —</option>
        {enumValues.map((v) => (
          <option key={String(v)} value={String(v)}>
            {String(v)}
          </option>
        ))}
      </select>
    );
  }
  return (
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      maxLength={config.validation?.maxLength}
      pattern={config.validation?.pattern}
      disabled={disabled}
      className={InputClasses}
    />
  );
};

const NumberInput = ({ config, value, onChange, integer, disabled }: {
  config: FieldConfig;
  value: number | '';
  onChange: (v: number | null) => void;
  integer?: boolean;
  disabled?: boolean;
}) => (
  <input
    type="number"
    value={value === '' ? '' : value}
    onChange={(e) => {
      const raw = e.target.value;
      if (raw === '') return onChange(null);
      const n = integer ? parseInt(raw, 10) : Number(raw);
      onChange(Number.isFinite(n) ? n : null);
    }}
    step={integer ? 1 : 'any'}
    min={config.validation?.minimum}
    max={config.validation?.maximum}
    disabled={disabled}
    className={InputClasses}
  />
);

export const Field = ({ config, rawAttribute, onChange, error, disabled }: FieldProps) => {
  const value = extractAttrValue(rawAttribute);

  let input: JSX.Element;
  switch (config.kind) {
    case 'string':
      input = (
        <StringInput
          config={config}
          value={typeof value === 'string' ? value : value == null ? '' : String(value)}
          onChange={(v) => onChange(v === '' ? null : v)}
          disabled={disabled}
        />
      );
      break;
    case 'number':
    case 'integer':
      input = (
        <NumberInput
          config={config}
          value={typeof value === 'number' ? value : ''}
          onChange={onChange}
          integer={config.kind === 'integer'}
          disabled={disabled}
        />
      );
      break;
    case 'boolean':
      input = (
        <label className="mt-1 inline-flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={value === true}
            onChange={(e) => onChange(e.target.checked)}
            disabled={disabled}
            className="h-4 w-4 rounded border-slate-300"
          />
          <span className="text-slate-600">{value === true ? '有効' : '無効'}</span>
        </label>
      );
      break;
    case 'array':
      input = (
        <input
          type="text"
          value={Array.isArray(value) ? value.map(String).join(', ') : ''}
          onChange={(e) =>
            onChange(
              e.target.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            )
          }
          placeholder="カンマ区切り"
          disabled={disabled}
          className={InputClasses}
        />
      );
      break;
    case 'geo': {
      // Phase 4 ではジオメトリ編集は読み取りのみ。地図描画 / 編集 UI は Phase 5 で実装
      const coords =
        value && typeof value === 'object' && 'coordinates' in (value as Record<string, unknown>)
          ? (value as { coordinates: unknown }).coordinates
          : null;
      input = (
        <div className="mt-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700">
          {coords ? JSON.stringify(coords) : '(未設定)'}
        </div>
      );
      break;
    }
    case 'relationship':
      input = (
        <input
          type="text"
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder="urn:ngsi-ld:..."
          disabled={disabled}
          className={`${InputClasses} font-mono`}
        />
      );
      break;
    case 'language':
    case 'object':
    case 'unknown':
    default:
      input = (
        <textarea
          value={value == null ? '' : JSON.stringify(value, null, 2)}
          onChange={(e) => {
            const text = e.target.value;
            if (!text) return onChange(null);
            try {
              onChange(JSON.parse(text));
            } catch {
              // 部分入力中は無視 (確定したら再 parse される想定)
            }
          }}
          rows={4}
          disabled={disabled}
          className={`${InputClasses} font-mono text-xs`}
        />
      );
      break;
  }

  return (
    <div className="mb-3">
      <label className="block">
        <span className="text-xs text-slate-600">
          <span className="font-mono text-slate-800">{config.label}</span>
          {config.required && <span className="ml-1 text-red-500">*</span>}
        </span>
        {input}
      </label>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
};
