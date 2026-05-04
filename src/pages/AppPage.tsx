import { useEffect, useMemo, useState } from 'react';
import { MapView } from '@/map/MapView';
import { useAuth } from '@/auth/useAuth';
import { DataModelList } from '@/data-models/DataModelList';
import { useEntities } from '@/entities/useEntities';
import { useCustomDataModels } from '@/data-models/useCustomDataModels';
import { EntityDetailPanel } from '@/entities/EntityDetailPanel';
import { CreateEntityDialog } from '@/entities/CreateEntityDialog';
import { useCreateEntity, useDeleteEntity } from '@/entities/mutations';
import { UndoToast } from '@/save/UndoToast';
import type { NgsiLdEntity } from '@/entities/types';

interface DeletedSnapshot {
  entity: NgsiLdEntity;
}

export const AppPage = () => {
  const { tenant, email, logout } = useAuth();
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [createAt, setCreateAt] = useState<[number, number] | null>(null);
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
    if (!createAt) return;
    setCreateError(null);
    try {
      const id = await createMutation.mutateAsync({ type, lngLat: createAt });
      setCreateAt(null);
      // 作成された型に切り替えて選択 (型が変わると selectedEntityId は useEffect で外れるので、後でセット)
      setSelectedType(type);
      // useEffect で selectedEntityId が null にされた直後に上書き
      setTimeout(() => setSelectedEntityId(id), 0);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : '作成に失敗しました');
    }
  };

  const handleDelete = async (entity: NgsiLdEntity) => {
    setSelectedEntityId(null);
    // Undo 用のスナップショットは先に積んでおく (DELETE 失敗時にロールバック)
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
    const lngLat: [number, number] =
      (e.location as { value?: { coordinates?: [number, number] } })?.value?.coordinates ??
      [139.7671, 35.6812];
    const { id, type, scope, ...rest } = e;
    void id; void type; void scope; // 名前衝突回避のため分離
    await createMutation.mutateAsync({
      type: e.type,
      lngLat,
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
            onMapClick={(lngLat) => {
              setCreateError(null);
              setCreateAt(lngLat);
            }}
          />
          {entitiesFetching && (
            <div className="pointer-events-none absolute right-3 top-3 rounded-md bg-white/90 px-3 py-1 text-xs text-slate-600 shadow">
              エンティティを読み込み中...
            </div>
          )}
          <div className="pointer-events-none absolute left-3 top-3 rounded-md bg-white/90 px-3 py-1 text-xs text-slate-600 shadow">
            地図上の任意位置をクリックで新規作成
          </div>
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

      {createAt && (
        <CreateEntityDialog
          lngLat={createAt}
          defaultType={selectedType}
          busy={createMutation.isPending}
          error={createError}
          onSubmit={(t) => void handleCreate(t)}
          onClose={() => {
            setCreateAt(null);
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
