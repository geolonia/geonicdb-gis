declare module '@geolonia/embed' {
  type LngLat = [number, number];

  export interface MapOptions {
    container: HTMLElement | string;
    style?: string | object;
    center?: LngLat;
    zoom?: number;
    hash?: boolean | string;
    interactive?: boolean;
  }

  export class Map {
    constructor(options: MapOptions);
    on(event: string, listener: (...args: unknown[]) => void): this;
    off(event: string, listener: (...args: unknown[]) => void): this;
    remove(): void;
    addControl(control: unknown, position?: string): this;
    addSource(id: string, source: unknown): this;
    addLayer(layer: unknown, beforeId?: string): this;
    getSource(id: string): unknown;
    flyTo(options: { center: LngLat; zoom?: number }): this;
  }

  export class Marker {
    constructor(options?: unknown);
    setLngLat(lngLat: LngLat): this;
    addTo(map: Map): this;
    remove(): this;
  }

  export const geolonia: {
    Map: typeof Map;
    Marker: typeof Marker;
  };

  const _default: typeof geolonia;
  export default _default;
}
