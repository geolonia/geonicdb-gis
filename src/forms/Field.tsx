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
 * 入力中に外部 value (= サーバ正本) でローカルを上書きされない controlled input フック。
 *
 * 設計:
 *  - ローカル state で入力を保持。input value はローカルにバインドする。
 *  - **focus 中は外部 → ローカル sync を停止** する。これをしないと PATCH 完了 →
 *    refetch → 外部値が更新 → useEffect でローカルが古い値に戻り、ユーザのタイプを
 *    丸ごと失うレース (backspace 後の上書き等) が頻発する。
 *  - **IME composition 中は onChange を抑止**。compositionstart/end で確定検知。
 *  - blur で focus を解除 → 次の external 変更で初めて同期される。
 *  - 他者 (WebSocket 経由) の変更との衝突は別途警告で扱う想定 (Phase 8 残課題)。
 */
const useImeText = (
  external: string,
  onChange: (v: string) => void,
): {
  bind: {
    value: string;
    onChange: (e: { target: { value: string } }) => void;
    onCompositionStart: () => void;
    onCompositionEnd: (e: CompositionEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
    onFocus: () => void;
    onBlur: () => void;
  };
} => {
  const [local, setLocal] = useState(external);
  const composingRef = useRef(false);
  const focusedRef = useRef(false);
  const externalRef = useRef(external);
  externalRef.current = external;

  // focus 中・composition 中は外部値を無視。それ以外で external が変わったらローカルへ反映。
  useEffect(() => {
    if (focusedRef.current || composingRef.current) return;
    setLocal((prev) => (prev === external ? prev : external));
  }, [external]);

  const handleChange = useCallback(
    (e: { target: { value: string } }) => {
      const v = e.target.value;
      setLocal(v);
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
      // composition 確定後の最終値を反映
      const v = (e.currentTarget as HTMLInputElement | HTMLTextAreaElement).value;
      setLocal(v);
      onChange(v);
    },
    [onChange],
  );

  const handleFocus = useCallback(() => {
    focusedRef.current = true;
  }, []);

  const handleBlur = useCallback(() => {
    focusedRef.current = false;
    // blur 時に external とずれていたら、サーバ未反映の差分を最後にもう一度送る
    // (PATCH が in-flight だった場合の取りこぼし対策)
    if (!composingRef.current && local !== externalRef.current) {
      onChange(local);
    }
  }, [local, onChange]);

  return {
    bind: {
      value: local,
      onChange: handleChange,
      onCompositionStart: handleCompositionStart,
      onCompositionEnd: handleCompositionEnd,
      onFocus: handleFocus,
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
  const handleStr = useCallback(
    (v: string) =>
      onChange(
        v
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    [onChange],
  );
  const { bind } = useImeText(external, handleStr);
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
  // 数値入力は IME 経由ではないが、focus 中は外部値で上書きしない。
  // また「空にした瞬間に null 化 → server validation で 422」を避けるため、
  // 空のときは onChange を呼ばずローカル表示だけ空にする。
  const externalStr = value === '' ? '' : String(value);
  const [local, setLocal] = useState(externalStr);
  const focusedRef = useRef(false);
  const externalRef = useRef(externalStr);
  externalRef.current = externalStr;

  useEffect(() => {
    if (focusedRef.current) return;
    setLocal((prev) => (prev === externalStr ? prev : externalStr));
  }, [externalStr]);

  const commit = useCallback(
    (raw: string) => {
      if (raw === '') return; // 空のときは更新を送らない
      const n = integer ? parseInt(raw, 10) : Number(raw);
      if (Number.isFinite(n)) onChange(n);
    },
    [integer, onChange],
  );

  return (
    <input
      type="number"
      value={local}
      onFocus={() => {
        focusedRef.current = true;
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setLocal(raw);
        commit(raw);
      }}
      onBlur={() => {
        focusedRef.current = false;
        // blur 時に空のままなら外部値へ戻す
        if (local === '' && externalStr !== '') setLocal(externalStr);
      }}
      step={integer ? 1 : 'any'}
      min={config.validation?.minimum}
      max={config.validation?.maximum}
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
  const external = value == null ? '' : JSON.stringify(value, null, 2);
  const [local, setLocal] = useState(external);
  const focusedRef = useRef(false);
  const composingRef = useRef(false);
  const externalRef = useRef(external);
  externalRef.current = external;

  useEffect(() => {
    if (focusedRef.current || composingRef.current) return;
    setLocal((prev) => (prev === external ? prev : external));
  }, [external]);

  const commit = useCallback(
    (text: string) => {
      if (!text) return; // 空時は送信しない (誤って属性を消さないため)
      try {
        onChange(JSON.parse(text));
      } catch {
        // 不正な JSON のまま保存しない
      }
    },
    [onChange],
  );

  return (
    <textarea
      value={local}
      onFocus={() => {
        focusedRef.current = true;
      }}
      onChange={(e) => setLocal(e.target.value)}
      onCompositionStart={() => {
        composingRef.current = true;
      }}
      onCompositionEnd={() => {
        composingRef.current = false;
      }}
      onBlur={() => {
        focusedRef.current = false;
        commit(local);
      }}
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
          // 空文字をそのまま送る (null 化は server 側の必須属性検証で意図せず弾かれるため避ける)。
          // 属性を削除したい場合は別途 DELETE attrs を提供する想定。
          onChange={(v) => onChange(v)}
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
