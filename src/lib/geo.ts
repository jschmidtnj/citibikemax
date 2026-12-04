import type { LatLng } from '../types';

const EARTH_RADIUS_M = 6371000;
const DEG_TO_RAD = Math.PI / 180;

export function haversineMeters(a: LatLng, b: LatLng): number {
  const dLat = (b.lat - a.lat) * DEG_TO_RAD;
  const dLng = (b.lng - a.lng) * DEG_TO_RAD;
  const lat1 = a.lat * DEG_TO_RAD;
  const lat2 = b.lat * DEG_TO_RAD;

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Street-grid distance approximation for NYC (~1.26x straight-line).
 * Fast enough to evaluate thousands of station pairs in <2ms.
 */
export function streetMeters(a: LatLng, b: LatLng): number {
  return haversineMeters(a, b) * 1.26;
}

/** Walking speed ~4.7 km/h (~78 m/min) */
export function estimateWalkMin(streetDistM: number): number {
  return streetDistM / 78;
}

/** Classic Citi Bike ~13.2 km/h (220 m/min), e-bike ~16.5 km/h (275 m/min) */
export function estimateBikeMin(streetDistM: number, preferEbikes = false): number {
  const speedMPerMin = preferEbikes ? 275 : 220;
  return streetDistM / speedMPerMin;
}

/**
 * Lightweight spatial hash grid (~450m cells at NYC latitude)
 * for fast radius queries across ~2,200 stations.
 */
export class SpatialGrid<T extends LatLng> {
  private readonly cellSizeDeg: number;
  private readonly buckets = new Map<string, T[]>();

  constructor(items: T[], cellSizeDeg = 0.0045) {
    this.cellSizeDeg = cellSizeDeg;
    for (const item of items) {
      const key = this.keyFor(item.lat, item.lng);
      let arr = this.buckets.get(key);
      if (!arr) {
        arr = [];
        this.buckets.set(key, arr);
      }
      arr.push(item);
    }
  }

  private keyFor(lat: number, lng: number): string {
    const r = Math.floor(lat / this.cellSizeDeg);
    const c = Math.floor(lng / this.cellSizeDeg);
    return `${r}:${c}`;
  }

  queryRadius(center: LatLng, radiusM: number): T[] {
    const latDelta = radiusM / 111000;
    const lngDelta = radiusM / (111000 * Math.cos(center.lat * DEG_TO_RAD));

    const minR = Math.floor((center.lat - latDelta) / this.cellSizeDeg);
    const maxR = Math.floor((center.lat + latDelta) / this.cellSizeDeg);
    const minC = Math.floor((center.lng - lngDelta) / this.cellSizeDeg);
    const maxC = Math.floor((center.lng + lngDelta) / this.cellSizeDeg);

    const out: T[] = [];
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        const bucket = this.buckets.get(`${r}:${c}`);
        if (!bucket) continue;
        for (const item of bucket) {
          if (haversineMeters(center, item) <= radiusM) {
            out.push(item);
          }
        }
      }
    }
    return out;
  }
}
