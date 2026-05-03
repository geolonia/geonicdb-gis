import { useEffect, useMemo, useState } from 'react';
import { MapView } from '@/map/MapView';
import { useAuth } from '@/auth/useAuth';
import { DataModelList } from '@/data-models/DataModelList';
import { useEntities } from '@/entities/useEntities';
import { useCustomDataModels } from '@/data-models/useCustomDataModels';
import { EntityDetailPanel } from '@/entities/EntityDetailPanel';

export const AppPage = () => {
  const { tenant, email, logout } = useAuth();
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);

  const { data: entities, isFetching: entitiesFetching } = useEntities({ type: selectedType });
  const { data: models } = useCustomDataModels();

  // 型を切り替えたら既存の選択は外す
  useEffect(() => {
    setSelectedEntityId(null);
  }, [selectedType]);

  const selectedModel = useMemo(
    () => models?.find((m) => m.type === selectedType),
    [models, selectedType],
  );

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
          <MapView entities={entities} onFeatureClick={setSelectedEntityId} />
          {entitiesFetching && (
            <div className="pointer-events-none absolute right-3 top-3 rounded-md bg-white/90 px-3 py-1 text-xs text-slate-600 shadow">
              エンティティを読み込み中...
            </div>
          )}
        </div>
        {selectedEntityId && (
          <EntityDetailPanel
            entityId={selectedEntityId}
            model={selectedModel}
            onClose={() => setSelectedEntityId(null)}
          />
        )}
      </main>
    </div>
  );
};
