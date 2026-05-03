import { useEffect, useRef } from 'react';
import type { GeoloniaGlobal, GeoloniaMap } from '@/types/geolonia';
import { installRoadShields } from './shields';

interface MapViewProps {
  styleUrl?: string;
  center?: [number, number];
  zoom?: number;
  className?: string;
}

const DEFAULT_STYLE = `${import.meta.env.BASE_URL}style/light.json`;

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

export const MapView = ({
  styleUrl = DEFAULT_STYLE,
  center = [139.7671, 35.6812],
  zoom = 11,
  className,
}: MapViewProps) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let map: GeoloniaMap | null = null;

    waitForGeolonia()
      .then((geolonia) => {
        if (cancelled || !container) return;
        const created = new geolonia.Map({ container, style: styleUrl, center, zoom });
        map = created;
        created.on('load', () => {
          try {
            installRoadShields(created);
          } catch (err) {
            console.error('[MapView] installRoadShields failed', err);
          }
        });
      })
      .catch((err: unknown) => {
        console.error('[MapView] failed to initialise', err);
      });

    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [styleUrl, center, zoom]);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{ width: '100%', height: '100%' }}
    />
  );
};
