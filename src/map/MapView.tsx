import { useEffect, useRef } from 'react';
import MapboxDraw from '@mapbox/mapbox-gl-draw';
import type { GeoloniaGlobal, GeoloniaMap, GeoJsonSource } from '@/types/geolonia';
import type { GeoJsonGeometry, NgsiLdEntity } from '@/entities/types';
import {
  computeBounds,
  entitiesToFeatureCollection,
  type EntityFeatureCollection,
} from '@/entities/geojson';
import { installRoadShields } from './shields';

export type DrawMode = 'line' | 'polygon' | null;

export interface EditingFeature {
  entityId: string;
  geometry: GeoJsonGeometry;
}

interface MapViewProps {
  styleUrl?: string;
  center?: [number, number];
  zoom?: number;
  className?: string;
  entities?: NgsiLdEntity[];
  onFeatureClick?: (entityId: string) => void;
  /** 既存のマーカー以外（空き地）をクリックしたときに lng/lat を返す。drawMode と editing が両方 null のときのみ発火 */
  onMapClick?: (lngLat: [number, number]) => void;
  /** Draw モード。null なら通常のクリック動作 */
  drawMode?: DrawMode;
  /** Draw が完了したときに新しい geometry を返す。直後に drawMode を null に戻すこと */
  onGeometryDrawn?: (geometry: GeoJsonGeometry) => void;
  /** 既存エンティティの geometry を地図で編集する。null なら編集モードを抜ける */
  editing?: EditingFeature | null;
  /** editing 中、頂点ドラッグなどで geometry が更新されると発火。debounce は呼び出し側で */
  onEditedGeometry?: (entityId: string, geometry: GeoJsonGeometry) => void;
  /** この値が変わるたびに、次の非空 entities 更新で fitBounds を再実行する */
  fitKey?: string | number | null;
  /** false の間は地図 (パン / ズーム / クリック) を操作不可にする */
  interactive?: boolean;
}

const DEFAULT_STYLE = `${import.meta.env.BASE_URL}style/light.json`;
const SOURCE_ID = 'entities';
const POINT_LAYER = 'entities-point';
const LINE_LAYER = 'entities-line';
const FILL_LAYER = 'entities-fill';
const FILL_OUTLINE_LAYER = 'entities-fill-outline';
/** 編集中は Draw が同じ feature を hot で描画するので静的レイヤー側は隠す */
const EDITING_FEATURE_KEY = 'editing';

const ACCENT = '#0d9488'; // teal-600 (default — ステータス未設定エンティティ用)
const ACCENT_HALO = '#ffffff';

// status 属性値ベースのデータ駆動色 (status/types.ts の STATUS_COLOR と一致させる)
const STATUS_COLOR_EXPR: unknown[] = [
  'match',
  ['get', 'status'],
  'draft', '#94a3b8',
  'in_review', '#f59e0b',
  'published', '#10b981',
  'rejected', '#ef4444',
  'archived', '#cbd5e1',
  ACCENT,
];

const waitForGeolonia = (timeoutMs = 5000): Promise<GeoloniaGlobal> =>
  new Promise((resolve, reject) => {
    const start = Date.now();
    const tick = (): void => {
      if (window.geolonia) {
        resolve(window.geolonia);
        return;
      }
      if (Date.now() - start > timeoutMs) {
        reject(new Error(`Geolonia Embed API did not load within ${timeoutMs}ms`));
        return;
      }
      setTimeout(tick, 50);
    };
    tick();
  });

const EMPTY_FC: EntityFeatureCollection = { type: 'FeatureCollection', features: [] };

const installEntityLayers = (map: GeoloniaMap, fc: EntityFeatureCollection): void => {
  if (!map.getSource(SOURCE_ID)) {
    map.addSource(SOURCE_ID, { type: 'geojson', data: fc });
  }
  // 編集中のエンティティを除外するフィルタ ('editing-id' プロパティを持つ feature を除く)
  const baseFilter = (geomType: string): unknown[] => [
    'all',
    ['==', ['geometry-type'], geomType],
    ['!=', ['get', 'id'], ['get', EDITING_FEATURE_KEY, ['literal', { editing: '' }]]],
  ];
  void baseFilter; // フィルタはもっと単純に: editing entity を別 source に出す方針も取れるが、ここは Draw 側で hot に出るので static は隠す必要なし
  // Polygon fill (under others so points sit on top)
  if (!map.getLayer(FILL_LAYER)) {
    map.addLayer({
      id: FILL_LAYER,
      type: 'fill',
      source: SOURCE_ID,
      filter: ['==', ['geometry-type'], 'Polygon'],
      paint: {
        'fill-color': STATUS_COLOR_EXPR,
        'fill-opacity': 0.15,
      },
    });
  }
  if (!map.getLayer(FILL_OUTLINE_LAYER)) {
    map.addLayer({
      id: FILL_OUTLINE_LAYER,
      type: 'line',
      source: SOURCE_ID,
      filter: ['==', ['geometry-type'], 'Polygon'],
      paint: {
        'line-color': STATUS_COLOR_EXPR,
        'line-width': 1.5,
      },
    });
  }
  if (!map.getLayer(LINE_LAYER)) {
    map.addLayer({
      id: LINE_LAYER,
      type: 'line',
      source: SOURCE_ID,
      filter: ['==', ['geometry-type'], 'LineString'],
      paint: {
        'line-color': STATUS_COLOR_EXPR,
        'line-width': 2,
      },
    });
  }
  if (!map.getLayer(POINT_LAYER)) {
    map.addLayer({
      id: POINT_LAYER,
      type: 'circle',
      source: SOURCE_ID,
      filter: ['==', ['geometry-type'], 'Point'],
      paint: {
        'circle-radius': 6,
        'circle-color': STATUS_COLOR_EXPR,
        'circle-stroke-color': ACCENT_HALO,
        'circle-stroke-width': 2,
      },
    });
  }
};

export const MapView = ({
  styleUrl = DEFAULT_STYLE,
  center = [139.7671, 35.6812],
  zoom = 11,
  className,
  entities,
  onFeatureClick,
  onMapClick,
  drawMode = null,
  onGeometryDrawn,
  editing = null,
  onEditedGeometry,
  fitKey = null,
  interactive = true,
}: MapViewProps) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<GeoloniaMap | null>(null);
  const drawRef = useRef<MapboxDraw | null>(null);
  const loadedRef = useRef(false);
  const onFeatureClickRef = useRef(onFeatureClick);
  const onMapClickRef = useRef(onMapClick);
  const onGeometryDrawnRef = useRef(onGeometryDrawn);
  const onEditedGeometryRef = useRef(onEditedGeometry);
  const drawModeRef = useRef<DrawMode>(drawMode);
  const editingRef = useRef<EditingFeature | null>(editing);
  const editingFeatureIdRef = useRef<string | null>(null);
  // マーカークリック直後に発火する map 全体の click を抑止するためのフラグ
  const featureHitRef = useRef(false);

  // Keep latest handlers without re-binding the listener
  useEffect(() => {
    onFeatureClickRef.current = onFeatureClick;
  }, [onFeatureClick]);
  useEffect(() => {
    onMapClickRef.current = onMapClick;
  }, [onMapClick]);
  useEffect(() => {
    onGeometryDrawnRef.current = onGeometryDrawn;
  }, [onGeometryDrawn]);
  useEffect(() => {
    onEditedGeometryRef.current = onEditedGeometry;
  }, [onEditedGeometry]);

  // Initialise the map once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;

    waitForGeolonia()
      .then((geolonia) => {
        if (cancelled || !container) return;
        const created = new geolonia.Map({ container, style: styleUrl, center, zoom });
        mapRef.current = created;

        // mapbox-gl-draw を組み込む。組み込みコントロールは使わず、自前 UI から
        // changeMode() を呼んで切り替える (CSS クラス衝突を回避)
        const draw = new MapboxDraw({
          displayControlsDefault: false,
          controls: {},
        });
        created.addControl(draw as unknown as Parameters<GeoloniaMap['addControl']>[0]);
        drawRef.current = draw;

        created.on('load', () => {
          try {
            installRoadShields(created);
          } catch (err) {
            console.error('[MapView] installRoadShields failed', err);
          }
          installEntityLayers(created, EMPTY_FC);
          loadedRef.current = true;
          const source = created.getSource(SOURCE_ID) as GeoJsonSource | undefined;
          source?.setData(entitiesToFeatureCollection(entities ?? []));
        });

        for (const layerId of [POINT_LAYER, LINE_LAYER, FILL_LAYER]) {
          created.on('click', layerId, (e: unknown) => {
            featureHitRef.current = true;
            const ev = e as { features?: Array<{ properties?: { id?: string } }> };
            const id = ev.features?.[0]?.properties?.id;
            if (id) onFeatureClickRef.current?.(id);
          });
          created.on('mouseenter', layerId, () => {
            created.getCanvas().style.cursor = 'pointer';
          });
          created.on('mouseleave', layerId, () => {
            created.getCanvas().style.cursor = '';
          });
        }

        // 空き地クリック (マーカー以外、Draw / 編集 非アクティブ時) で onMapClick 発火
        created.on('click', (e: unknown) => {
          if (drawModeRef.current || editingRef.current) return;
          if (featureHitRef.current) {
            featureHitRef.current = false;
            return;
          }
          const ev = e as { lngLat?: { lng: number; lat: number } };
          if (ev.lngLat) onMapClickRef.current?.([ev.lngLat.lng, ev.lngLat.lat]);
        });

        // 新規描画完了
        created.on('draw.create', (e: unknown) => {
          const ev = e as { features?: Array<{ geometry?: GeoJsonGeometry; id?: string }> };
          const f = ev.features?.[0];
          if (!f?.geometry) return;
          if (f.id != null) draw.delete(String(f.id));
          onGeometryDrawnRef.current?.(f.geometry);
        });

        // 既存 geometry の編集 (頂点ドラッグ等)
        created.on('draw.update', (e: unknown) => {
          const ev = e as { features?: Array<{ geometry?: GeoJsonGeometry; id?: string }> };
          const f = ev.features?.[0];
          const editId = editingRef.current?.entityId;
          const drawId = editingFeatureIdRef.current;
          if (!f?.geometry || !editId || !drawId || String(f.id) !== drawId) return;
          onEditedGeometryRef.current?.(editId, f.geometry);
        });
      })
      .catch((err: unknown) => {
        console.error('[MapView] failed to initialise', err);
      });

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      drawRef.current = null;
      loadedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [styleUrl]);

  // fitKey が変わったら「次の非空 entities 更新で fit する」フラグを立てる。
  // (React Query のキャッシュにヒットすると 0 を経由しないので、件数遷移では検知できない)
  const fitPendingRef = useRef(true);
  useEffect(() => {
    fitPendingRef.current = true;
  }, [fitKey]);

  // Update entity source whenever the data changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const fc = entitiesToFeatureCollection(entities ?? []);
    const source = map.getSource(SOURCE_ID) as GeoJsonSource | undefined;
    source?.setData(fc);
    // ページネーション中に毎回 fitBounds するとマップが暴れるので、
    // fitKey 変更後の最初の非空更新でだけ fit する。
    if (fitPendingRef.current && fc.features.length > 0) {
      fitPendingRef.current = false;
      const bounds = computeBounds(fc);
      if (bounds) map.fitBounds(bounds, { padding: 80, duration: 800 });
    }
  }, [entities]);

  // Drive Draw mode imperatively from React state (新規描画用)
  useEffect(() => {
    drawModeRef.current = drawMode;
    const draw = drawRef.current;
    if (!draw) return;
    // 編集中は draw mode で上書きしない (direct_select を維持)
    if (editingRef.current) return;
    if (drawMode === 'line') draw.changeMode('draw_line_string');
    else if (drawMode === 'polygon') draw.changeMode('draw_polygon');
    else draw.changeMode('simple_select');
  }, [drawMode]);

  // 既存 geometry の編集モード切替
  useEffect(() => {
    editingRef.current = editing;
    const draw = drawRef.current;
    if (!draw) return;

    // 既存の編集 feature をクリア
    if (editingFeatureIdRef.current) {
      try {
        draw.delete(editingFeatureIdRef.current);
      } catch {
        // 既に消えていれば無視
      }
      editingFeatureIdRef.current = null;
    }

    if (editing) {
      const ids = draw.add({
        type: 'Feature',
        geometry: editing.geometry,
        properties: {},
      } as unknown as GeoJSON.Feature);
      const id = ids[0];
      editingFeatureIdRef.current = id ?? null;
      if (id) {
        // direct_select で頂点を直接ドラッグできる状態にする
        draw.changeMode('direct_select', { featureId: id });
      }
    } else {
      // 編集解除時は通常モードへ戻す
      const dm = drawModeRef.current;
      if (dm === 'line') draw.changeMode('draw_line_string');
      else if (dm === 'polygon') draw.changeMode('draw_polygon');
      else draw.changeMode('simple_select');
    }
  }, [editing]);

  return (
    <div
      className={className}
      style={{ position: 'relative', width: '100%', height: '100%' }}
    >
      <div
        ref={containerRef}
        style={{ width: '100%', height: '100%' }}
      />
      {!interactive && (
        <div
          className="absolute inset-0 z-10 cursor-wait"
          aria-hidden="true"
          // 透過のオーバーレイ。pointer-events: auto で全クリック / ドラッグを
          // 吸収するため、loading 中は map.dragPan などを叩いても無効化される。
        />
      )}
    </div>
  );
};
