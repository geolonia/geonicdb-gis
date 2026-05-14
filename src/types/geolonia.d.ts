// Geolonia Embed API は CDN 経由で読み込まれ、グローバル `window.geolonia` を提供する。
// MapLibre GL JS 互換のクラスをすべて持つが、本アプリで使う最低限の型のみ宣言する。

type LngLat = [number, number];

export interface GeoloniaMapOptions {
  container: HTMLElement | string;
  style?: string | object;
  center?: LngLat;
  zoom?: number;
  hash?: boolean | string;
  interactive?: boolean;
  pitch?: number;
  bearing?: number;
}

export interface MapImageOptions {
  pixelRatio?: number;
  sdf?: boolean;
  stretchX?: Array<[number, number]>;
  stretchY?: Array<[number, number]>;
  content?: [number, number, number, number];
}

export interface MapImageData {
  width: number;
  height: number;
  data: Uint8Array | Uint8ClampedArray;
}

export interface GeoJsonSource {
  setData(data: unknown): void;
}

export interface GeoloniaMap {
  on(event: string, listener: (...args: unknown[]) => void): this;
  on(event: string, layerId: string, listener: (...args: unknown[]) => void): this;
  off(event: string, listener: (...args: unknown[]) => void): this;
  remove(): void;
  addControl(control: unknown, position?: string): this;
  addSource(id: string, source: unknown): this;
  addLayer(layer: unknown, beforeId?: string): this;
  getSource(id: string): GeoJsonSource | undefined;
  removeSource(id: string): void;
  removeLayer(id: string): void;
  getLayer(id: string): unknown;
  flyTo(options: { center: LngLat; zoom?: number }): this;
  setCenter(lngLat: LngLat): this;
  setZoom(zoom: number): this;
  hasImage(id: string): boolean;
  addImage(id: string, image: MapImageData, options?: MapImageOptions): void;
  removeImage(id: string): void;
  isStyleLoaded(): boolean;
  loaded(): boolean;
  fitBounds(
    bounds: [[number, number], [number, number]],
    options?: {
      padding?: number | { top: number; right: number; bottom: number; left: number };
      duration?: number;
      maxZoom?: number;
    },
  ): this;
  getCanvas(): HTMLCanvasElement;
}

export interface GeoloniaGlobal {
  Map: new (options: GeoloniaMapOptions | string) => GeoloniaMap;
  Marker: new (options?: unknown) => {
    setLngLat(lngLat: LngLat): unknown;
    addTo(map: GeoloniaMap): unknown;
    remove(): unknown;
  };
  Popup: new (options?: unknown) => {
    setLngLat(lngLat: LngLat): unknown;
    setHTML(html: string): unknown;
    addTo(map: GeoloniaMap): unknown;
  };
  NavigationControl: new () => unknown;
  GeolocateControl: new () => unknown;
  ScaleControl: new () => unknown;
  FullscreenControl: new () => unknown;
}

declare global {
  interface Window {
    geolonia?: GeoloniaGlobal;
  }
}

export {};
