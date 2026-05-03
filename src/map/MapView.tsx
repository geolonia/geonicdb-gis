import { useEffect, useRef } from 'react';
import { Map } from '@geolonia/embed';

interface MapViewProps {
  apiKey: string;
  center?: [number, number];
  zoom?: number;
  className?: string;
}

const STYLE_URL = `${import.meta.env.BASE_URL}style/light.json`;

const fetchStyleWithKey = async (apiKey: string): Promise<object> => {
  const res = await fetch(STYLE_URL);
  if (!res.ok) throw new Error(`Failed to load map style: ${res.status}`);
  const text = await res.text();
  return JSON.parse(text.replaceAll('YOUR-API-KEY', apiKey)) as object;
};

export const MapView = ({
  apiKey,
  center = [139.7671, 35.6812],
  zoom = 11,
  className,
}: MapViewProps) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<Map | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let map: Map | null = null;

    fetchStyleWithKey(apiKey)
      .then((style) => {
        if (cancelled || !container) return;
        map = new Map({ container, style, center, zoom });
        mapRef.current = map;
      })
      .catch((err) => {
        console.error('[MapView] failed to initialise', err);
      });

    return () => {
      cancelled = true;
      if (map) map.remove();
      mapRef.current = null;
    };
  }, [apiKey, center, zoom]);

  return <div ref={containerRef} className={className} style={{ width: '100%', height: '100%' }} />;
};
