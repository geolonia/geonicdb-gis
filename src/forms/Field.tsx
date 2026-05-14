import { useCallback, useEffect, useRef, useState, type CompositionEvent } from 'react';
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

/**
 * IME 入力 (日本語など) では composition 中に value を外部から差し替えると
 * 文字確定前のキャンディデートが消える。ローカル state で入力を保持し、
 * compositionend で初めて onChange を呼ぶことで IME と協調する。
 *
 * 外部 value (entity の正本) は composition 中でないときだけローカルへ反映する。
 */
const useImeText = (
  external: string,
  onChange: (v: string) => void,
): {
  value: string;
  bind: {
    value: string;
    onChange: (e: { target: { value: string } }) => void;
    onCompositionStart: (e: CompositionEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
    onCompositionEnd: (e: CompositionEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
    onBlur: () => void;
  };
} => {
  const [local, setLocal] = useState(external);
  const composingRef = useRef(false);
  const externalRef = useRef(external);
  externalRef.current = external;

  // 外部値が変わったときは、composition 中でなければローカルへ同期。
  // (例: WebSocket 経由で他者の変更が来た場合)
  useEffect(() => {
    if (composingRef.current) return;
    setLocal((prev) => (prev === external ? prev : external));
  }, [external]);

  const handleChange = useCallback(
    (e: { target: { value: string } }) => {
      const v = e.target.value;
      setLocal(v);
      // composition 中は確定前のキャンディデート文字列が入るため、
      // 外部 onChange (デバウンス保存) は呼ばない
      if (!composingRef.current) onChange(v);
    },
    [onChange],
  );

  const handleCompositionStart = useCallback(() => {
    composingRef.current = true;
  }, []);

  const handleCompositionEnd = useCallback(
    (e: CompositionEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      composingRef.current = false;
      const v = (e.currentTarget as HTMLInputElement | HTMLTextAreaElement).value;
      setLocal(v);
      onChange(v);
    },
    [onChange],
  );

  // フォーカス離脱時にも未確定の差分を強制 flush (デバウンス短縮)
  const handleBlur = useCallback(() => {
    if (composingRef.current) return;
    if (local !== externalRef.current) onChange(local);
  }, [local, onChange]);

  return {
    value: local,
    bind: {
      value: local,
      onChange: handleChange,
      onCompositionStart: handleCompositionStart,
      onCompositionEnd: handleCompositionEnd,
      onBlur: handleBlur,
    },
  };
};

const StringInput = ({
  config,
  value,
  onChange,
  disabled,
}: {
  config: FieldConfig;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) => {
  const enumValues = config.enumValues;
  const { bind } = useImeText(value, onChange);
  if (enumValues && enumValues.length > 0) {
    // <select> は IME 関係ないので外部 value 直結で OK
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
      {...bind}
      maxLength={config.validation?.maxLength}
      pattern={config.validation?.pattern}
      disabled={disabled}
      className={InputClasses}
    />
  );
};

const NumberInput = ({
  config,
  value,
  onChange,
  integer,
  disabled,
}: {
  config: FieldConfig;
  value: number | '';
  onChange: (v: number | null) => void;
  integer?: boolean;
  disabled?: boolean;
}) => {
  // 数値入力は IME 経由ではないが、外部 value 直接バインドだと
  // 「.」「-」入力中に弾かれることがあるのでローカル文字列に持ち、blur/Enter で確定。
  const externalStr = value === '' ? '' : String(value);
  const [local, setLocal] = useState(externalStr);
  const externalRef = useRef(externalStr);
  externalRef.current = externalStr;

  useEffect(() => {
    setLocal((prev) => (prev === externalStr ? prev : externalStr));
  }, [externalStr]);

  const commit = useCallback(
    (raw: string) => {
      if (raw === '') {
        onChange(null);
        return;
      }
      const n = integer ? parseInt(raw, 10) : Number(raw);
      if (Number.isFinite(n)) onChange(n);
    },
    [integer, onChange],
  );

  return (
    <input
      type="number"
      value={local}
      onChange={(e) => {
        const raw = e.target.value;
        setLocal(raw);
        commit(raw);
      }}
      onBlur={() => commit(local)}
      step={integer ? 1 : 'any'}
      min={config.validation?.minimum}
      max={config.validation?.maximum}
      disabled={disabled}
      className={InputClasses}
    />
  );
};

const RelationshipInput = ({
  value,
  onChange,
  disabled,
}: {
  value: unknown;
  onChange: (v: string) => void;
  disabled?: boolean;
}) => {
  const { bind } = useImeText(typeof value === 'string' ? value : '', onChange);
  return (
    <input
      type="text"
      {...bind}
      placeholder="urn:ngsi-ld:..."
      disabled={disabled}
      className={`${InputClasses} font-mono`}
    />
  );
};

const ArrayInput = ({
  value,
  onChange,
  disabled,
}: {
  value: unknown;
  onChange: (v: string[]) => void;
  disabled?: boolean;
}) => {
  const external = Array.isArray(value) ? value.map(String).join(', ') : '';
  const { bind } = useImeText(external, (v) =>
    onChange(
      v
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  );
  return (
    <input
      type="text"
      {...bind}
      placeholder="カンマ区切り"
      disabled={disabled}
      className={InputClasses}
    />
  );
};

const JsonTextarea = ({
  value,
  onChange,
  disabled,
}: {
  value: unknown;
  onChange: (v: unknown) => void;
  disabled?: boolean;
}) => {
  // JSON は局所文字列で持ち、Blur 時にだけ parse して onChange。
  // 入力中は IME 確定後でも常に文字列のままにする (途中 parse でエラー垂れ流しを避ける)
  const external = value == null ? '' : JSON.stringify(value, null, 2);
  const [local, setLocal] = useState(external);
  const composingRef = useRef(false);
  const externalRef = useRef(external);
  externalRef.current = external;

  useEffect(() => {
    if (composingRef.current) return;
    setLocal((prev) => (prev === external ? prev : external));
  }, [external]);

  const commit = useCallback(
    (text: string) => {
      if (!text) {
        onChange(null);
        return;
      }
      try {
        onChange(JSON.parse(text));
      } catch {
        // 不正な JSON のまま保存しない。ユーザは次の有効入力で再試行する想定
      }
    },
    [onChange],
  );

  return (
    <textarea
      value={local}
      onChange={(e) => setLocal(e.target.value)}
      onCompositionStart={() => {
        composingRef.current = true;
      }}
      onCompositionEnd={() => {
        composingRef.current = false;
      }}
      onBlur={() => commit(local)}
      rows={4}
      disabled={disabled}
      className={`${InputClasses} font-mono text-xs`}
    />
  );
};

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
      input = <ArrayInput value={value} onChange={onChange} disabled={disabled} />;
      break;
    case 'geo': {
      // 編集トリガーは EntityDetailPanel ヘッダの「地図で編集」ボタンから。
      // ここでは現在の geometry を読み取り表示する。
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
      input = <RelationshipInput value={value} onChange={onChange} disabled={disabled} />;
      break;
    case 'language':
    case 'object':
    case 'unknown':
    default:
      input = <JsonTextarea value={value} onChange={onChange} disabled={disabled} />;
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
