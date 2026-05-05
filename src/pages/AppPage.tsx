import { useEffect, useMemo, useState } from 'react';
import { MapView, type DrawMode } from '@/map/MapView';
import { useAuth } from '@/auth/useAuth';
import { DataModelList } from '@/data-models/DataModelList';
import { useEntities } from '@/entities/useEntities';
import { useCustomDataModels } from '@/data-models/useCustomDataModels';
import { EntityDetailPanel } from '@/entities/EntityDetailPanel';
import { CreateEntityDialog } from '@/entities/CreateEntityDialog';
import { useCreateEntity, useDeleteEntity } from '@/entities/mutations';
import { UndoToast } from '@/save/UndoToast';
import type { GeoJsonGeometry, NgsiLdEntity } from '@/entities/types';

interface DeletedSnapshot {
  entity: NgsiLdEntity;
}

export const AppPage = () => {
  const { tenant, email, logout } = useAuth();
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [pendingGeometry, setPendingGeometry] = useState<GeoJsonGeometry | null>(null);
  const [drawMode, setDrawMode] = useState<DrawMode>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [deletedSnapshot, setDeletedSnapshot] = useState<DeletedSnapshot | null>(null);

  const { data: entities, isFetching: entitiesFetching } = useEntities({ type: selectedType });
  const { data: models } = useCustomDataModels();

  const createMutation = useCreateEntity();
  const deleteMutation = useDeleteEntity();

  // 型を切り替えたら既存の選択は外す
  useEffect(() => {
    setSelectedEntityId(null);
  }, [selectedType]);

  const selectedModel = useMemo(
    () => models?.find((m) => m.type === selectedType),
    [models, selectedType],
  );

  const handleCreate = async (type: string) => {
    if (!pendingGeometry) return;
    setCreateError(null);
    try {
      const id = await createMutation.mutateAsync({ type, geometry: pendingGeometry });
      setPendingGeometry(null);
      setSelectedType(type);
      setTimeout(() => setSelectedEntityId(id), 0);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : '作成に失敗しました');
    }
  };

  const handleDelete = async (entity: NgsiLdEntity) => {
    setSelectedEntityId(null);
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
    const geometry =
      (e.location as { value?: GeoJsonGeometry })?.value ??
      ({ type: 'Point', coordinates: [139.7671, 35.6812] } as GeoJsonGeometry);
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
    setPendingGeometry({ type: 'Point', coordinates: lngLat });
  };

  const handleGeometryDrawn = (geometry: GeoJsonGeometry) => {
    setDrawMode(null);
    setCreateError(null);
    setPendingGeometry(geometry);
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
        <button
          type="button"
          onClick={logout}
          className="rounded-md border border-slate-200 px-3 py-1 text-xs text-slate-600 hover:bg-slate-50"
        >
          ログアウト
        </button>
      </header>
      <main className="flex flex-1 overflow-hidden">
        <aside className="w-[28rem] shrink-0 border-r border-slate-200 bg-white">
          <DataModelList
            selectedType={selectedType}
            onSelect={setSelectedType}
            entityCount={entities?.length}
          />
        </aside>
        <div className="relative flex-1">
          <MapView
            entities={entities}
            onFeatureClick={setSelectedEntityId}
            onMapClick={handleMapClick}
            drawMode={drawMode}
            onGeometryDrawn={handleGeometryDrawn}
          />
          {entitiesFetching && (
            <div className="pointer-events-none absolute right-3 top-3 rounded-md bg-white/90 px-3 py-1 text-xs text-slate-600 shadow">
              エンティティを読み込み中...
            </div>
          )}
          <DrawToolbar mode={drawMode} onChange={setDrawMode} />
        </div>
        {selectedEntityId && (
          <EntityDetailPanel
            entityId={selectedEntityId}
            model={selectedModel}
            onClose={() => setSelectedEntityId(null)}
            onDelete={(e) => void handleDelete(e)}
          />
        )}
      </main>

      {pendingGeometry && (
        <CreateEntityDialog
          geometry={pendingGeometry}
          defaultType={selectedType}
          busy={createMutation.isPending}
          error={createError}
          onSubmit={(t) => void handleCreate(t)}
          onClose={() => {
            setPendingGeometry(null);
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

interface DrawToolbarProps {
  mode: DrawMode;
  onChange: (mode: DrawMode) => void;
}

const DrawToolbar = ({ mode, onChange }: DrawToolbarProps) => {
  const buttonClass = (active: boolean) =>
    `rounded-md border px-2.5 py-1 text-xs ${
      active
        ? 'border-teal-600 bg-teal-600 text-white'
        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
    }`;
  return (
    <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-md bg-white/90 p-1 shadow">
      <span className="px-1 text-[11px] text-slate-500">作成:</span>
      <button
        type="button"
        className={buttonClass(mode === null)}
        onClick={() => onChange(null)}
      >
        Point (クリック)
      </button>
      <button
        type="button"
        className={buttonClass(mode === 'line')}
        onClick={() => onChange(mode === 'line' ? null : 'line')}
      >
        Line
      </button>
      <button
        type="button"
        className={buttonClass(mode === 'polygon')}
        onClick={() => onChange(mode === 'polygon' ? null : 'polygon')}
      >
        Polygon
      </button>
      {mode && (
        <span className="ml-1 text-[11px] text-slate-500">
          地図上で頂点をクリック / ダブルクリックで終了
        </span>
      )}
    </div>
  );
};
