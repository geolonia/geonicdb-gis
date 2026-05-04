import { useEffect, useRef } from 'react';
import type { GeoloniaGlobal, GeoloniaMap, GeoJsonSource } from '@/types/geolonia';
import type { NgsiLdEntity } from '@/entities/types';
import {
  computeBounds,
  entitiesToFeatureCollection,
  type EntityFeatureCollection,
} from '@/entities/geojson';
import { installRoadShields } from './shields';

interface MapViewProps {
  styleUrl?: string;
  center?: [number, number];
  zoom?: number;
  className?: string;
  entities?: NgsiLdEntity[];
  onFeatureClick?: (entityId: string) => void;
  /** 既存のマーカー以外（空き地）をクリックしたときに lng/lat を返す */
  onMapClick?: (lngLat: [number, number]) => void;
}

const DEFAULT_STYLE = `${import.meta.env.BASE_URL}style/light.json`;
const SOURCE_ID = 'entities';
const POINT_LAYER = 'entities-point';
const LINE_LAYER = 'entities-line';
const FILL_LAYER = 'entities-fill';
const FILL_OUTLINE_LAYER = 'entities-fill-outline';

const ACCENT = '#0d9488'; // teal-600
const ACCENT_HALO = '#ffffff';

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
  // Polygon fill (under others so points sit on top)
  if (!map.getLayer(FILL_LAYER)) {
    map.addLayer({
      id: FILL_LAYER,
      type: 'fill',
      source: SOURCE_ID,
      filter: ['==', ['geometry-type'], 'Polygon'],
      paint: {
        'fill-color': ACCENT,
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
        'line-color': ACCENT,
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
        'line-color': ACCENT,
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
        'circle-color': ACCENT,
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
}: MapViewProps) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<GeoloniaMap | null>(null);
  const loadedRef = useRef(false);
  const onFeatureClickRef = useRef(onFeatureClick);
  const onMapClickRef = useRef(onMapClick);
  // マーカークリック直後に発火する map 全体の click を抑止するためのフラグ
  const featureHitRef = useRef(false);

  // Keep latest click handlers without re-binding the listener
  useEffect(() => {
    onFeatureClickRef.current = onFeatureClick;
  }, [onFeatureClick]);
  useEffect(() => {
    onMapClickRef.current = onMapClick;
  }, [onMapClick]);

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

        created.on('load', () => {
          try {
            installRoadShields(created);
          } catch (err) {
            console.error('[MapView] installRoadShields failed', err);
          }
          installEntityLayers(created, EMPTY_FC);
          loadedRef.current = true;
          // Render whatever entities prop is current at this point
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

        // 空き地クリック (マーカー以外) で onMapClick を発火。レイヤー click が
        // 先に走って featureHitRef を立てるので、そのときは抑止する。
        created.on('click', (e: unknown) => {
          if (featureHitRef.current) {
            featureHitRef.current = false;
            return;
          }
          const ev = e as { lngLat?: { lng: number; lat: number } };
          if (ev.lngLat) onMapClickRef.current?.([ev.lngLat.lng, ev.lngLat.lat]);
        });
      })
      .catch((err: unknown) => {
        console.error('[MapView] failed to initialise', err);
      });

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      loadedRef.current = false;
    };
    // We deliberately omit `entities` here — entity rendering is handled by the
    // dedicated effect below so the map is not torn down on every refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [styleUrl]);

  // Update entity source whenever the data changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const fc = entitiesToFeatureCollection(entities ?? []);
    const source = map.getSource(SOURCE_ID) as GeoJsonSource | undefined;
    source?.setData(fc);
    // 取得結果が空でなければ全体が画面に収まるよう自動でズーム/パン
    const bounds = computeBounds(fc);
    if (bounds) {
      map.fitBounds(bounds, { padding: 80 });
    }
  }, [entities]);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{ width: '100%', height: '100%' }}
    />
  );
};
