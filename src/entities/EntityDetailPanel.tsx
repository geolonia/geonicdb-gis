import { useCallback, useMemo } from 'react';
import { MapPin, Trash2, X } from 'lucide-react';
import { SchemaDrivenForm } from '@/forms/SchemaDrivenForm';
import { SaveIndicator } from '@/save/SaveIndicator';
import { useAutoSave } from '@/save/useAutoSave';
import { useEntity } from './useEntity';
import { extractAttrValue } from './attr';
import { inferFieldsFromEntity, modelToFields } from '@/data-models/modelToFields';
import { StatusBadge } from '@/status/StatusBadge';
import { StatusTransitionButtons } from '@/status/StatusTransitionButtons';
import { getEntityStatus } from '@/status/types';
import { formatRelative, formatTimestamp } from '@/util/datetime';
import type { CustomDataModel } from '@/data-models/types';
import type { GeoJsonGeometry, NgsiLdEntity } from './types';

interface EntityDetailPanelProps {
  entityId: string | null;
  /** 選択中エンティティの type に対応する Custom Data Model (なければ undefined) */
  model?: CustomDataModel;
  onClose: () => void;
  onDelete?: (entity: NgsiLdEntity) => void;
  /** 地図で geometry を編集する操作の開始 / 終了 */
  isEditingGeometry?: boolean;
  onStartGeoEdit?: (entityId: string, geometry: GeoJsonGeometry) => void;
  onStopGeoEdit?: () => void;
}

const buildPropertyAttribute = (originalAttr: unknown, value: unknown): unknown => {
  // GeoProperty / Relationship / LanguageProperty は Phase 4 では編集対象外。
  // 元の attr が normalized 形式ならその構造を維持して value のみ差し替え。
  if (originalAttr && typeof originalAttr === 'object' && !Array.isArray(originalAttr)) {
    const obj = originalAttr as Record<string, unknown>;
    if (obj.type === 'Relationship') return { type: 'Relationship', object: value };
    if (obj.type === 'LanguageProperty') return { type: 'LanguageProperty', languageMap: value };
    if (obj.type === 'GeoProperty') return { type: 'GeoProperty', value };
    if (typeof obj.type === 'string') return { type: obj.type, value };
  }
  return { type: 'Property', value };
};

export const EntityDetailPanel = ({
  entityId,
  model,
  onClose,
  onDelete,
  isEditingGeometry,
  onStartGeoEdit,
  onStopGeoEdit,
}: EntityDetailPanelProps) => {
  const { data: entity, isLoading, error } = useEntity(entityId);

  const buildAttribute = useCallback(
    (name: string, value: unknown) => buildPropertyAttribute(entity?.[name], value),
    [entity],
  );

  const { state: saveState, queueAttrUpdate } = useAutoSave({
    entityId,
    buildAttribute,
  });

  const fields = useMemo(() => {
    if (!entity) return [];
    if (model) return modelToFields(model);
    return inferFieldsFromEntity(entity);
  }, [entity, model]);

  const locationGeometry = useMemo<GeoJsonGeometry | null>(() => {
    if (!entity) return null;
    const loc = entity.location as { type?: string; value?: GeoJsonGeometry } | undefined;
    if (loc?.type === 'GeoProperty' && loc.value) return loc.value;
    return null;
  }, [entity]);

  if (!entityId) return null;

  return (
    <aside className="flex w-[24rem] shrink-0 flex-col border-l border-slate-200 bg-white">
      <header className="flex items-start justify-between border-b border-slate-200 p-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-slate-800">
              {entity?.type ?? '読み込み中…'}
            </h3>
            {entity && <StatusBadge status={getEntityStatus(entity)} />}
          </div>
          <p className="truncate font-mono text-[11px] text-slate-500" title={entityId}>
            {entityId}
          </p>
          {entity && (
            <dl className="mt-1 space-y-0.5 text-[10px] text-slate-500">
              {extractAttrValue(entity.createdAt) != null && (
                <div className="flex gap-1.5">
                  <dt className="text-slate-400">作成:</dt>
                  <dd title={formatTimestamp(extractAttrValue(entity.createdAt))}>
                    {formatTimestamp(extractAttrValue(entity.createdAt))}
                  </dd>
                </div>
              )}
              {extractAttrValue(entity.modifiedAt) != null && (
                <div className="flex gap-1.5">
                  <dt className="text-slate-400">更新:</dt>
                  <dd title={formatTimestamp(extractAttrValue(entity.modifiedAt))}>
                    {formatTimestamp(extractAttrValue(entity.modifiedAt))}
                    <span className="ml-1 text-slate-400">
                      ({formatRelative(extractAttrValue(entity.modifiedAt))})
                    </span>
                  </dd>
                </div>
              )}
            </dl>
          )}
          <div className="mt-1">
            <SaveIndicator state={saveState} />
          </div>
        </div>
        <div className="flex items-start gap-1">
          {entity && locationGeometry && onStartGeoEdit && (
            <button
              type="button"
              onClick={() =>
                isEditingGeometry
                  ? onStopGeoEdit?.()
                  : onStartGeoEdit(entity.id, locationGeometry)
              }
              aria-label={isEditingGeometry ? 'ジオメトリ編集を終了' : '地図でジオメトリを編集'}
              title={isEditingGeometry ? '編集を終了' : '地図で編集'}
              className={`rounded p-1 ${
                isEditingGeometry
                  ? 'bg-teal-600 text-white hover:bg-teal-700'
                  : 'text-slate-500 hover:bg-slate-100'
              }`}
            >
              <MapPin size={16} />
            </button>
          )}
          {entity && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(entity)}
              aria-label="このエンティティを削除"
              title="削除"
              className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 size={16} />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="詳細を閉じる"
            className="rounded p-1 text-slate-500 hover:bg-slate-100"
          >
            <X size={16} />
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-3">
        {isLoading && <p className="text-sm text-slate-500">読み込み中…</p>}
        {error && (
          <p className="text-sm text-red-600">
            取得に失敗: {error.message}
          </p>
        )}
        {entity && (
          <>
            {!model && (
              <p className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] text-amber-800">
                Custom Data Model 未定義のため、属性形は既存値から推測しています。
              </p>
            )}
            {isEditingGeometry && (
              <p className="mb-3 rounded-md border border-teal-200 bg-teal-50 px-2 py-1 text-[11px] text-teal-800">
                地図で頂点をドラッグするとジオメトリが自動保存されます。
              </p>
            )}
            <section className="mb-4 rounded-md border border-slate-200 bg-slate-50 p-2">
              <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                ステータス
              </h4>
              <StatusTransitionButtons
                entityId={entity.id}
                currentStatus={getEntityStatus(entity)}
              />
              {(() => {
                const sb = extractAttrValue(entity.submittedBy);
                const sat = extractAttrValue(entity.submittedAt);
                const rb = extractAttrValue(entity.reviewedBy);
                const rat = extractAttrValue(entity.reviewedAt);
                const rc = extractAttrValue(entity.reviewComment);
                const pa = extractAttrValue(entity.publishedAt);
                if (!sb && !rb && !pa && !rc) return null;
                return (
                  <dl className="mt-2 space-y-0.5 text-[10px] text-slate-600">
                    {Boolean(sb || sat) && (
                      <div className="flex gap-1.5">
                        <dt className="text-slate-400">依頼:</dt>
                        <dd>
                          {String(sb ?? '?')}
                          {sat ? ` (${String(sat)})` : ''}
                        </dd>
                      </div>
                    )}
                    {Boolean(rb || rat) && (
                      <div className="flex gap-1.5">
                        <dt className="text-slate-400">レビュー:</dt>
                        <dd>
                          {String(rb ?? '?')}
                          {rat ? ` (${String(rat)})` : ''}
                        </dd>
                      </div>
                    )}
                    {pa != null && (
                      <div className="flex gap-1.5">
                        <dt className="text-slate-400">公開:</dt>
                        <dd>{String(pa)}</dd>
                      </div>
                    )}
                    {rc != null && (
                      <div className="flex gap-1.5">
                        <dt className="text-slate-400">理由:</dt>
                        <dd className="text-red-700">{String(rc)}</dd>
                      </div>
                    )}
                  </dl>
                );
              })()}
            </section>
            <SchemaDrivenForm
              entity={entity}
              fields={fields}
              onAttrChange={queueAttrUpdate}
            />
            <details className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-2 text-xs">
              <summary className="cursor-pointer text-slate-600">scope</summary>
              <pre className="mt-2 overflow-x-auto whitespace-pre-wrap font-mono text-[11px] text-slate-700">
                {JSON.stringify(entity.scope, null, 2)}
              </pre>
            </details>
          </>
        )}
      </div>
    </aside>
  );
};
