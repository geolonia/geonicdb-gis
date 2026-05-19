import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Settings } from 'lucide-react';
import { MapView, type DrawMode, type EditingFeature } from '@/map/MapView';
import { useAuth } from '@/auth/useAuth';
import { TypeSelector } from '@/data-models/TypeSelector';
import { DataModelDetails } from '@/data-models/DataModelDetails';
import { useEntities } from '@/entities/useEntities';
import { useCustomDataModels } from '@/data-models/useCustomDataModels';
import { isGeoModel } from '@/data-models/modelToFields';
import { EntityDetailPanel } from '@/entities/EntityDetailPanel';
import { EntityTable } from '@/entities/EntityTable';
import { EntityCountIndicator } from '@/entities/EntityCountIndicator';
import { CreateEntityDialog } from '@/entities/CreateEntityDialog';
import { useCreateEntity, useDeleteEntity } from '@/entities/mutations';
import { useUpdateGeometry } from '@/entities/useUpdateGeometry';
import { findGeometry } from '@/entities/geojson';
import { UndoToast } from '@/save/UndoToast';
import { StatusFilterTabs, type StatusFilter } from '@/status/StatusFilterTabs';
import { getEntityStatus, STATUSES } from '@/status/types';
import { useEntitySubscription } from '@/realtime/useEntitySubscription';
import { ConnectionIndicator } from '@/realtime/ConnectionIndicator';
import type { GeoJsonGeometry, NgsiLdEntity } from '@/entities/types';

interface DeletedSnapshot {
  entity: NgsiLdEntity;
}

/** ダイアログを開く際の作成コンテキスト。geometry が無ければ非 geo 作成。 */
interface CreatingContext {
  geometry?: GeoJsonGeometry;
}

export const AppPage = () => {
  const { tenant, email, logout } = useAuth();
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [creating, setCreating] = useState<CreatingContext | null>(null);
  const [drawMode, setDrawMode] = useState<DrawMode>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [deletedSnapshot, setDeletedSnapshot] = useState<DeletedSnapshot | null>(null);
  const [editing, setEditing] = useState<EditingFeature | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [activeTab, setActiveTab] = useState<'entities' | 'data-model'>('entities');

  const entitiesQuery = useEntities({ type: selectedType });
  const entities = entitiesQuery.entities;
  const { data: models } = useCustomDataModels();
  const subscription = useEntitySubscription();

  const createMutation = useCreateEntity();
  const deleteMutation = useDeleteEntity();
  const { state: geoSaveState, queueUpdate: queueGeometryUpdate } = useUpdateGeometry({
    entityId: editing?.entityId ?? null,
  });

  // 型を切り替えたら既存の選択は外す & 編集モードを解除
  useEffect(() => {
    setSelectedEntityId(null);
    setEditing(null);
  }, [selectedType]);

  // 別のエンティティを選択 / クローズしたら編集モードを解除
  useEffect(() => {
    if (editing && editing.entityId !== selectedEntityId) {
      setEditing(null);
    }
  }, [selectedEntityId, editing]);

  const selectedModel = useMemo(
    () => models?.find((m) => m.type === selectedType),
    [models, selectedType],
  );

  // この型が GIS 表示対象 (= GeoProperty を持つ) かどうか。
  // モデル定義があれば propertyDetails から判定、無ければ既存エンティティから推測。
  const isGeoType = useMemo(() => {
    if (selectedModel) return isGeoModel(selectedModel);
    if (!entities || entities.length === 0) return true; // 既存データなしならデフォルトで地図モード
    return entities.some((e) => findGeometry(e) !== null);
  }, [selectedModel, entities]);

  // クライアント側でステータスフィルタを適用 (XACML が許可した範囲のさらなる絞り込み)
  const filteredEntities = useMemo(() => {
    if (!entities) return entities;
    if (statusFilter === 'all') return entities;
    if (statusFilter === 'unset') return entities.filter((e) => getEntityStatus(e) === null);
    return entities.filter((e) => getEntityStatus(e) === statusFilter);
  }, [entities, statusFilter]);

  const statusCounts = useMemo(() => {
    const counts: Partial<Record<StatusFilter, number>> = {
      all: entities?.length ?? 0,
      unset: 0,
    };
    for (const s of STATUSES) counts[s] = 0;
    for (const e of entities ?? []) {
      const s = getEntityStatus(e);
      if (s) counts[s] = (counts[s] ?? 0) + 1;
      else counts.unset = (counts.unset ?? 0) + 1;
    }
    return counts;
  }, [entities]);

  const handleCreate = async (type: string) => {
    if (!creating) return;
    setCreateError(null);
    try {
      const id = await createMutation.mutateAsync({ type, geometry: creating.geometry });
      setCreating(null);
      setSelectedType(type);
      setTimeout(() => setSelectedEntityId(id), 0);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : '作成に失敗しました');
    }
  };

  const handleDelete = async (entity: NgsiLdEntity) => {
    setSelectedEntityId(null);
    setEditing(null);
    setDeletedSnapshot({ entity });
    try {
      await deleteMutation.mutateAsync(entity.id);
    } catch (err) {
      console.error('[AppPage] delete failed', err);
      setDeletedSnapshot(null);
    }
  };

  const handleUndo = async () => {
    if (!deletedSnapshot) return;
    const e = deletedSnapshot.entity;
    const geometry = (e.location as { value?: GeoJsonGeometry } | undefined)?.value;
    const { id, type, scope, ...rest } = e;
    void id; void type; void scope;
    await createMutation.mutateAsync({
      type: e.type,
      geometry,
      id: e.id,
      scope: Array.isArray(e.scope) ? e.scope : undefined,
      extraAttrs: Object.fromEntries(
        Object.entries(rest).filter(([k]) =>
          !['@context', 'createdAt', 'modifiedAt', 'observedAt', 'location'].includes(k),
        ),
      ),
    });
    setSelectedEntityId(e.id);
  };

  const handleMapClick = (lngLat: [number, number]) => {
    setCreateError(null);
    setCreating({ geometry: { type: 'Point', coordinates: lngLat } });
  };

  const handleGeometryDrawn = (geometry: GeoJsonGeometry) => {
    setDrawMode(null);
    setCreateError(null);
    setCreating({ geometry });
  };

  const handleStartGeoEdit = (entityId: string, geometry: GeoJsonGeometry) => {
    setDrawMode(null);
    setEditing({ entityId, geometry });
  };

  const handleEditedGeometry = (entityId: string, geometry: GeoJsonGeometry) => {
    if (entityId !== editing?.entityId) return;
    queueGeometryUpdate(geometry);
  };

  const handleStartCreateNonGeo = () => {
    setCreateError(null);
    setCreating({});
  };

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2">
        <div>
          <h1 className="text-sm font-semibold text-slate-800">GeonicDB GIS</h1>
          <p className="text-xs text-slate-500">
            {tenant ?? '未指定テナント'} / {email ?? ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ConnectionIndicator
            state={subscription.state}
            attempt={subscription.attempt}
            errorMessage={subscription.errorMessage}
          />
          <Link
            to="/admin/data-models"
            className="flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50"
            title="データモデル管理"
          >
            <Settings size={14} /> データモデル
          </Link>
          <button
            type="button"
            onClick={logout}
            className="rounded-md border border-slate-200 px-3 py-1 text-xs text-slate-600 hover:bg-slate-50"
          >
            ログアウト
          </button>
        </div>
      </header>
      <div className="border-b border-slate-200 bg-white px-3 py-1.5">
        <StatusFilterTabs
          value={statusFilter}
          onChange={setStatusFilter}
          counts={statusCounts}
        />
      </div>
      <main className="flex flex-1 overflow-hidden">
        <aside className="w-56 shrink-0 border-r border-slate-200 bg-white">
          <TypeSelector
            selectedType={selectedType}
            onSelect={setSelectedType}
            entityCount={filteredEntities?.length}
          />
        </aside>
        <div className="relative flex flex-1 flex-col">
          <div className="flex shrink-0 items-center gap-1 border-b border-slate-200 bg-white px-3">
            <TabButton
              active={activeTab === 'entities'}
              onClick={() => setActiveTab('entities')}
              label={isGeoType ? '地図' : '一覧'}
            />
            <TabButton
              active={activeTab === 'data-model'}
              onClick={() => setActiveTab('data-model')}
              label="データモデル"
            />
          </div>
          <div className="relative flex-1 overflow-hidden">
          {activeTab === 'data-model' ? (
            <DataModelDetails type={selectedType} />
          ) : isGeoType ? (
            <>
              <MapView
                entities={filteredEntities}
                onFeatureClick={setSelectedEntityId}
                onMapClick={handleMapClick}
                drawMode={drawMode}
                onGeometryDrawn={handleGeometryDrawn}
                editing={editing}
                onEditedGeometry={handleEditedGeometry}
                fitKey={selectedType}
                interactive={
                  !entitiesQuery.isLoadingInitial && !entitiesQuery.isLoadingMore
                }
              />
              <EntityCountIndicator
                loaded={filteredEntities?.length ?? 0}
                total={
                  statusFilter === 'all' && entitiesQuery.total !== undefined
                    ? entitiesQuery.total
                    : filteredEntities?.length
                }
                done={entitiesQuery.isComplete && !entitiesQuery.isLoadingMore}
                initialLoading={entitiesQuery.isLoadingInitial}
              />
              <DrawToolbar mode={drawMode} editing={!!editing} onChange={setDrawMode} />
              {editing && (
                <GeoEditBanner
                  status={geoSaveState.status}
                  error={geoSaveState.error}
                  onDone={() => setEditing(null)}
                />
              )}
            </>
          ) : (
            <>
              <EntityTable
                entities={filteredEntities ?? []}
                model={selectedModel}
                selectedEntityId={selectedEntityId}
                onSelect={setSelectedEntityId}
                onCreate={handleStartCreateNonGeo}
                loading={entitiesQuery.isLoadingInitial || entitiesQuery.isLoadingMore}
              />
              <EntityCountIndicator
                loaded={filteredEntities?.length ?? 0}
                total={
                  statusFilter === 'all' && entitiesQuery.total !== undefined
                    ? entitiesQuery.total
                    : filteredEntities?.length
                }
                done={entitiesQuery.isComplete && !entitiesQuery.isLoadingMore}
                initialLoading={entitiesQuery.isLoadingInitial}
              />
            </>
          )}
          </div>
        </div>
        {selectedEntityId && (
          <EntityDetailPanel
            entityId={selectedEntityId}
            model={selectedModel}
            onClose={() => setSelectedEntityId(null)}
            onDelete={(e) => void handleDelete(e)}
            isEditingGeometry={!!editing && editing.entityId === selectedEntityId}
            onStartGeoEdit={handleStartGeoEdit}
            onStopGeoEdit={() => setEditing(null)}
          />
        )}
      </main>

      {creating && (
        <CreateEntityDialog
          geometry={creating.geometry}
          defaultType={selectedType}
          busy={createMutation.isPending}
          error={createError}
          onSubmit={(t) => void handleCreate(t)}
          onClose={() => {
            setCreating(null);
            setCreateError(null);
          }}
        />
      )}

      {deletedSnapshot && (
        <UndoToast
          message={`削除しました: ${deletedSnapshot.entity.id}`}
          onUndo={handleUndo}
          onDismiss={() => setDeletedSnapshot(null)}
        />
      )}
    </div>
  );
};

interface TabButtonProps {
  active: boolean;
  onClick: () => void;
  label: string;
}

const TabButton = ({ active, onClick, label }: TabButtonProps) => (
  <button
    type="button"
    onClick={onClick}
    className={`relative -mb-px border-b-2 px-3 py-2 text-xs transition-colors ${
      active
        ? 'border-teal-600 font-semibold text-slate-800'
        : 'border-transparent text-slate-500 hover:text-slate-700'
    }`}
  >
    {label}
  </button>
);

interface DrawToolbarProps {
  mode: DrawMode;
  editing: boolean;
  onChange: (mode: DrawMode) => void;
}

const DrawToolbar = ({ mode, editing, onChange }: DrawToolbarProps) => {
  const buttonClass = (active: boolean, disabled?: boolean) =>
    `rounded-md border px-2.5 py-1 text-xs ${
      disabled
        ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
        : active
        ? 'border-teal-600 bg-teal-600 text-white'
        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
    }`;
  return (
    <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-md bg-white/90 p-1 shadow">
      <span className="px-1 text-[11px] text-slate-500">作成:</span>
      <button
        type="button"
        disabled={editing}
        className={buttonClass(mode === null && !editing, editing)}
        onClick={() => onChange(null)}
      >
        Point (クリック)
      </button>
      <button
        type="button"
        disabled={editing}
        className={buttonClass(mode === 'line', editing)}
        onClick={() => onChange(mode === 'line' ? null : 'line')}
      >
        Line
      </button>
      <button
        type="button"
        disabled={editing}
        className={buttonClass(mode === 'polygon', editing)}
        onClick={() => onChange(mode === 'polygon' ? null : 'polygon')}
      >
        Polygon
      </button>
      {mode && !editing && (
        <span className="ml-1 text-[11px] text-slate-500">
          地図上で頂点をクリック / ダブルクリックで終了
        </span>
      )}
      {editing && (
        <span className="ml-1 text-[11px] text-teal-700">編集モード — 作成は終了後に</span>
      )}
    </div>
  );
};

interface GeoEditBannerProps {
  status: 'idle' | 'pending' | 'saving' | 'saved' | 'error';
  error?: string;
  onDone: () => void;
}

const GeoEditBanner = ({ status, error, onDone }: GeoEditBannerProps) => {
  const indicator =
    status === 'pending'
      ? '変更を保存中…'
      : status === 'saving'
      ? '保存中…'
      : status === 'saved'
      ? '保存済み'
      : status === 'error'
      ? `保存失敗: ${error ?? ''}`
      : '頂点をドラッグして編集';
  return (
    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3 rounded-md border border-teal-200 bg-white/95 px-3 py-1.5 text-xs shadow">
      <span className={status === 'error' ? 'text-red-600' : 'text-slate-700'}>{indicator}</span>
      <button
        type="button"
        onClick={onDone}
        className="rounded-md border border-teal-300 bg-teal-600 px-2 py-0.5 text-white hover:bg-teal-700"
      >
        編集を終える
      </button>
    </div>
  );
};
