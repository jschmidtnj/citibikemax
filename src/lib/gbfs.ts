import type { RawStationInfo, RawStationStatus } from '../types';

const STATION_INFO_URL =
  'https://gbfs.lyft.com/gbfs/2.3/bkn/en/station_information.json';
const STATION_STATUS_URL =
  'https://gbfs.lyft.com/gbfs/2.3/bkn/en/station_status.json';

const HISTORY_STORAGE_KEY = 'angelroute_gbfs_history_v1';
const MAX_HISTORY_AGE_MS = 35 * 60 * 1000; // keep 35 minutes of snapshots
const MIN_SNAPSHOT_GAP_MS = 50 * 1000; // at most ~1 snapshot per minute

export interface StatusSnapshot {
  ts: number; // ms
  bikes: Record<string, number>;
}

let cachedStationInfo: RawStationInfo[] | null = null;
let cachedStationInfoAt = 0;

export interface GbfsPayload {
  info: RawStationInfo[];
  status: RawStationStatus[];
  lastUpdated: number; // unix seconds
  ttl: number;
  velocities: Map<string, number>; // bikes / 15m
  historyDepthMin: number;
}

function loadHistory(): StatusSnapshot[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StatusSnapshot[];
    const cutoff = Date.now() - MAX_HISTORY_AGE_MS;
    return parsed.filter((s) => s.ts >= cutoff);
  } catch {
    return [];
  }
}

function saveHistory(snapshots: StatusSnapshot[]): void {
  try {
    // Keep at most 18 snapshots (~18-30 min) so localStorage stays compact (<400KB)
    const trimmed = snapshots.slice(-18);
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore quota errors in private browsing
  }
}

function recordAndComputeVelocities(
  statuses: RawStationStatus[]
): { velocities: Map<string, number>; historyDepthMin: number } {
  const now = Date.now();
  const history = loadHistory();

  const currentBikes: Record<string, number> = {};
  for (const st of statuses) {
    currentBikes[st.station_id] = st.num_bikes_available;
  }

  const last = history[history.length - 1];
  if (!last || now - last.ts >= MIN_SNAPSHOT_GAP_MS) {
    history.push({ ts: now, bikes: currentBikes });
    saveHistory(history);
  }

  const velocities = new Map<string, number>();
  if (history.length < 2) {
    return { velocities, historyDepthMin: 0 };
  }

  // Pick the snapshot closest to 15 minutes ago (or oldest available if >= 2 min old)
  const targetTs = now - 15 * 60 * 1000;
  let baseline = history[0];
  let bestDiff = Math.abs(baseline.ts - targetTs);

  for (let i = 1; i < history.length - 1; i++) {
    const diff = Math.abs(history[i].ts - targetTs);
    if (diff < bestDiff) {
      bestDiff = diff;
      baseline = history[i];
    }
  }

  const elapsedMin = (now - baseline.ts) / 60000;
  if (elapsedMin < 1.5) {
    return { velocities, historyDepthMin: elapsedMin };
  }

  const scaleTo15m = 15 / elapsedMin;
  for (const st of statuses) {
    const prev = baseline.bikes[st.station_id];
    if (prev !== undefined) {
      velocities.set(st.station_id, (st.num_bikes_available - prev) * scaleTo15m);
    }
  }

  return { velocities, historyDepthMin: Math.round(elapsedMin) };
}

export async function fetchGbfsData(forceInfoRefresh = false): Promise<GbfsPayload> {
  const now = Date.now();
  const needInfo =
    forceInfoRefresh || !cachedStationInfo || now - cachedStationInfoAt > 15 * 60 * 1000;

  const [infoJson, statusJson] = await Promise.all([
    needInfo
      ? fetch(STATION_INFO_URL).then((r) => {
          if (!r.ok) throw new Error(`GBFS station_information HTTP ${r.status}`);
          return r.json();
        })
      : Promise.resolve(null),
    fetch(STATION_STATUS_URL).then((r) => {
      if (!r.ok) throw new Error(`GBFS station_status HTTP ${r.status}`);
      return r.json();
    }),
  ]);

  if (infoJson?.data?.stations) {
    cachedStationInfo = infoJson.data.stations as RawStationInfo[];
    cachedStationInfoAt = now;
  }

  const info = cachedStationInfo ?? [];
  const status = (statusJson?.data?.stations ?? []) as RawStationStatus[];
  const { velocities, historyDepthMin } = recordAndComputeVelocities(status);

  return {
    info,
    status,
    lastUpdated: statusJson?.last_updated ?? Math.floor(now / 1000),
    ttl: statusJson?.ttl ?? 60,
    velocities,
    historyDepthMin,
  };
}
