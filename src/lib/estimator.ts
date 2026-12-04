import type {
  CalibrationConfig,
  CalibrationObservation,
  PointEstimate,
  PointOverride,
  PointType,
  RawStationInfo,
  RawStationStatus,
  Station,
} from '../types';
import { SpatialGrid } from './geo';

export const DEFAULT_CALIBRATION: CalibrationConfig = {
  pickupThreshold: 0.75,
  dropoffThreshold: 0.37,
  neighborWeight: 0.35,
  velocityWeight: 0.25,
  maxPoints: 6,
};

const CALIBRATION_KEY = 'angelroute_calibration_v2';
const OVERRIDES_KEY = 'angelroute_overrides_v1';
const OBSERVATIONS_KEY = 'angelroute_observations_v1';

export function loadCalibration(): CalibrationConfig {
  try {
    const raw = localStorage.getItem(CALIBRATION_KEY);
    if (!raw) return { ...DEFAULT_CALIBRATION };
    return { ...DEFAULT_CALIBRATION, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_CALIBRATION };
  }
}

export function saveCalibration(cfg: CalibrationConfig): void {
  try {
    localStorage.setItem(CALIBRATION_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export function loadOverrides(): Record<string, PointOverride> {
  try {
    const raw = localStorage.getItem(OVERRIDES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveOverrides(overrides: Record<string, PointOverride>): void {
  try {
    localStorage.setItem(OVERRIDES_KEY, JSON.stringify(overrides));
  } catch {
    // ignore
  }
}

export function loadObservations(): CalibrationObservation[] {
  try {
    const raw = localStorage.getItem(OBSERVATIONS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveObservations(obs: CalibrationObservation[]): void {
  try {
    localStorage.setItem(OBSERVATIONS_KEY, JSON.stringify(obs));
  } catch {
    // ignore
  }
}

function extractEbikeCount(st: RawStationStatus): number {
  if (typeof st.num_ebikes_available === 'number') {
    return st.num_ebikes_available;
  }
  if (st.vehicle_types_available) {
    // In Lyft GBFS 2.3 NYC, vehicle_type_id "2" is e-bike ("1" is classic)
    const ebikeEntry = st.vehicle_types_available.find(
      (v) => v.vehicle_type_id === '2' || v.vehicle_type_id.toLowerCase().includes('ebike')
    );
    if (ebikeEntry) return ebikeEntry.count;
  }
  return 0;
}

/**
 * Quantize a continuous intensity [0..1] into realistic Bike Angels point tiers:
 * 1, 2, 3, 4, or 6 points (calibrated against live NYC app snapshots where +1/+2
 * are most common and +4/+6 only trigger at extreme saturation/emptiness).
 */
function intensityToPoints(intensity: number, maxPoints: number): number {
  let pts = 1;
  if (intensity >= 0.95) pts = 6;
  else if (intensity >= 0.82) pts = 4;
  else if (intensity >= 0.66) pts = 3;
  else if (intensity >= 0.42) pts = 2;
  else pts = 1;
  return Math.min(pts, maxPoints);
}

/**
 * Modular Bike Angels points estimator.
 * Combines:
 *  1. Station fill ratio (bikes / active capacity)
 *  2. Neighborhood saturation within 350m (local rebalancing pressure)
 *  3. Rolling 15-minute velocity (filling/draining trend)
 *  4. Operational status (no pickup points if 0 bikes; no dropoff points if 0 docks)
 */
export function estimateStationPoints(
  fillRatio: number,
  neighborFillRatio: number,
  velocityPer15m: number | null,
  capacity: number,
  bikesAvailable: number,
  docksAvailable: number,
  isRenting: boolean,
  isReturning: boolean,
  cfg: CalibrationConfig,
  override?: PointOverride
): PointEstimate {
  if (override) {
    return {
      type: override.type,
      points: override.type === 'neutral' ? 0 : override.points,
      confidence: 1,
      reason: 'Manual point override',
      isOverride: true,
    };
  }

  // Normalize velocity relative to capacity: +0.25 means gaining 25% of capacity per 15m
  const normVel =
    velocityPer15m !== null && capacity > 0
      ? Math.max(-0.5, Math.min(0.5, velocityPer15m / Math.max(capacity, 10)))
      : 0;

  // Composite pressure score centered on fillRatio, nudged by neighborhood & velocity
  const effectiveFill = Math.max(
    0,
    Math.min(
      1,
      fillRatio * (1 - cfg.neighborWeight) +
        neighborFillRatio * cfg.neighborWeight +
        normVel * cfg.velocityWeight
    )
  );

  const pct = Math.round(fillRatio * 100);
  const areaPct = Math.round(neighborFillRatio * 100);
  const velStr =
    velocityPer15m !== null && Math.abs(velocityPer15m) >= 0.8
      ? ` • ${velocityPer15m > 0 ? '+' : ''}${velocityPer15m.toFixed(1)} bikes/15m`
      : '';

  // Pickup candidate (surplus bikes)
  if (effectiveFill >= cfg.pickupThreshold && bikesAvailable > 0 && isRenting) {
    const span = Math.max(0.05, 1 - cfg.pickupThreshold);
    const intensity = Math.min(1, (effectiveFill - cfg.pickupThreshold) / span);
    const points = intensityToPoints(intensity, cfg.maxPoints);

    // Higher confidence when station & neighborhood agree and fill is extreme
    const agreement = neighborFillRatio >= 0.65 ? 0.15 : 0;
    const velBoost = velocityPer15m !== null && velocityPer15m > 1 ? 0.1 : 0;
    const confidence = Math.min(0.92, 0.48 + intensity * 0.25 + agreement + velBoost);

    return {
      type: 'pickup',
      points,
      confidence,
      reason: `${pct}% full • area ${areaPct}%${velStr}`,
    };
  }

  // Drop-off candidate (needs bikes)
  if (effectiveFill <= cfg.dropoffThreshold && docksAvailable > 0 && isReturning) {
    const span = Math.max(0.05, cfg.dropoffThreshold);
    const intensity = Math.min(1, (cfg.dropoffThreshold - effectiveFill) / span);
    const points = intensityToPoints(intensity, cfg.maxPoints);

    const agreement = neighborFillRatio <= 0.35 ? 0.15 : 0;
    const velBoost = velocityPer15m !== null && velocityPer15m < -1 ? 0.1 : 0;
    const confidence = Math.min(0.92, 0.48 + intensity * 0.25 + agreement + velBoost);

    return {
      type: 'dropoff',
      points,
      confidence,
      reason: `${pct}% full • area ${areaPct}%${velStr}`,
    };
  }

  return {
    type: 'neutral',
    points: 0,
    confidence: 0.7,
    reason: `${pct}% full • balanced${velStr}`,
  };
}

/**
 * Merges GBFS station_information + station_status, computes neighborhood
 * fill ratios via a spatial grid, and runs the points estimator.
 */
export function buildStations(
  infoList: RawStationInfo[],
  statusList: RawStationStatus[],
  velocities: Map<string, number>,
  cfg: CalibrationConfig,
  overrides: Record<string, PointOverride>
): Station[] {
  const statusById = new Map<string, RawStationStatus>();
  for (const st of statusList) {
    statusById.set(st.station_id, st);
  }

  interface TempStation {
    id: string;
    name: string;
    lat: number;
    lng: number;
    capacity: number;
    bikesAvailable: number;
    ebikesAvailable: number;
    classicBikesAvailable: number;
    docksAvailable: number;
    isRenting: boolean;
    isReturning: boolean;
    lastReported: number;
    fillRatio: number;
    velocityPer15m: number | null;
  }

  const temp: TempStation[] = [];
  for (const info of infoList) {
    const st = statusById.get(info.station_id);
    if (!st) continue;
    const isInstalled = Boolean(st.is_installed);
    if (!isInstalled) continue;

    const bikes = st.num_bikes_available ?? 0;
    const docks = st.num_docks_available ?? 0;
    const activeTotal = bikes + docks;
    const capacity = Math.max(info.capacity || 0, activeTotal);
    if (capacity === 0) continue;

    const ebikes = Math.min(bikes, extractEbikeCount(st));
    const fillRatio = activeTotal > 0 ? bikes / activeTotal : 0;

    temp.push({
      id: info.station_id,
      name: info.name,
      lat: info.lat,
      lng: info.lon,
      capacity,
      bikesAvailable: bikes,
      ebikesAvailable: ebikes,
      classicBikesAvailable: Math.max(0, bikes - ebikes),
      docksAvailable: docks,
      isRenting: Boolean(st.is_renting),
      isReturning: Boolean(st.is_returning),
      lastReported: st.last_reported,
      fillRatio,
      velocityPer15m: velocities.has(info.station_id)
        ? velocities.get(info.station_id)!
        : null,
    });
  }

  const grid = new SpatialGrid(temp, 0.004);

  return temp.map((s) => {
    const neighbors = grid.queryRadius(s, 350);
    let sumFill = 0;
    let count = 0;
    for (const n of neighbors) {
      if (n.id === s.id) continue;
      sumFill += n.fillRatio;
      count++;
    }
    const neighborFillRatio = count > 0 ? sumFill / count : s.fillRatio;

    const estimate = estimateStationPoints(
      s.fillRatio,
      neighborFillRatio,
      s.velocityPer15m,
      s.capacity,
      s.bikesAvailable,
      s.docksAvailable,
      s.isRenting,
      s.isReturning,
      cfg,
      overrides[s.id]
    );

    return {
      ...s,
      neighborFillRatio,
      estimate,
    };
  });
}

export function getPointsForRole(station: Station, role: 'pickup' | 'dropoff'): number {
  return station.estimate.type === role ? station.estimate.points : 0;
}

/**
 * Official Bike Angels single-ride payout rule:
 * - Starting at a dropoff-only station OR ending at a pickup-only station => 0 pts (breaks streak)
 * - Otherwise => pickupPts(start) + dropoffPts(end)
 */
export function scoreBikeRide(
  start: Station,
  end: Station
): { basePoints: number; breaksStreak: boolean } {
  if (start.id === end.id) {
    return { basePoints: 0, breaksStreak: true };
  }
  if (start.estimate.type === 'dropoff' || end.estimate.type === 'pickup') {
    return { basePoints: 0, breaksStreak: true };
  }
  const pts =
    getPointsForRole(start, 'pickup') + getPointsForRole(end, 'dropoff');
  return {
    basePoints: pts,
    breaksStreak: pts === 0,
  };
}

export function observationsToCsv(obs: CalibrationObservation[]): string {
  const header = [
    'timestamp',
    'station_id',
    'station_name',
    'actual_type',
    'actual_points',
    'estimated_type',
    'estimated_points',
    'fill_ratio',
    'neighbor_fill_ratio',
    'velocity_per_15m',
    'capacity',
    'hour_of_day',
    'is_weekday',
  ].join(',');

  const rows = obs.map((o) =>
    [
      new Date(o.timestamp).toISOString(),
      o.stationId,
      `"${o.stationName.replace(/"/g, '""')}"`,
      o.actualType,
      o.actualPoints,
      o.estimatedType,
      o.estimatedPoints,
      o.fillRatio.toFixed(4),
      o.neighborFillRatio.toFixed(4),
      o.velocityPer15m !== null ? o.velocityPer15m.toFixed(2) : '',
      o.capacity,
      o.hourOfDay,
      o.isWeekday ? 1 : 0,
    ].join(',')
  );

  return [header, ...rows].join('\n');
}
