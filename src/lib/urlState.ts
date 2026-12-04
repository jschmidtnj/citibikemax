import type { Place } from '../types';

export interface UrlRouteState {
  origin: Place | null;
  destination: Place | null;
  mode: 'single' | 'chain';
  maxWalkM: number;
  timeBudgetMin: number;
  maxLegs: number;
  currentMultiplier: 1 | 2 | 3;
  protectStreak: boolean;
  preferEbikes: boolean;
  preferBikeLanes: boolean;
}

export const DEFAULT_URL_STATE: UrlRouteState = {
  origin: null,
  destination: null,
  mode: 'single',
  maxWalkM: 450,
  timeBudgetMin: 35,
  maxLegs: 3,
  currentMultiplier: 1,
  protectStreak: true,
  preferEbikes: false,
  preferBikeLanes: true,
};

function parseCoord(raw: string | null, label: string | null): Place | null {
  if (!raw) return null;
  const parts = raw.split(',').map((s) => Number(s.trim()));
  if (parts.length !== 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) {
    return null;
  }
  const [lat, lng] = parts;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return {
    lat,
    lng,
    label: label?.trim() || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
  };
}

function clampInt(raw: string | null, fallback: number, min: number, max: number): number {
  if (!raw) return fallback;
  const n = parseInt(raw, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function parseUrlState(search: string): UrlRouteState {
  const params = new URLSearchParams(search);

  const origin = parseCoord(params.get('from'), params.get('fromLabel'));
  const destination = parseCoord(params.get('to'), params.get('toLabel'));
  const mode = params.get('mode') === 'chain' ? 'chain' : 'single';
  const maxWalkM = clampInt(params.get('walk'), DEFAULT_URL_STATE.maxWalkM, 200, 850);
  const timeBudgetMin = clampInt(params.get('budget'), DEFAULT_URL_STATE.timeBudgetMin, 15, 75);
  const maxLegs = clampInt(params.get('legs'), DEFAULT_URL_STATE.maxLegs, 2, 4);

  const multRaw = parseInt(params.get('streak') ?? '', 10);
  const currentMultiplier: 1 | 2 | 3 =
    multRaw === 2 || multRaw === 3 ? multRaw : 1;

  const protectStreak =
    params.has('safe') ? params.get('safe') !== '0' && params.get('safe') !== 'false' : true;
  const preferEbikes =
    params.get('ebike') === '1' || params.get('ebike') === 'true';
  const preferBikeLanes =
    params.has('lanes') ? params.get('lanes') !== '0' && params.get('lanes') !== 'false' : true;

  return {
    origin,
    destination,
    mode,
    maxWalkM,
    timeBudgetMin,
    maxLegs,
    currentMultiplier,
    protectStreak,
    preferEbikes,
    preferBikeLanes,
  };
}

export function serializeUrlState(state: UrlRouteState): string {
  const params = new URLSearchParams();

  if (state.origin) {
    params.set('from', `${state.origin.lat.toFixed(5)},${state.origin.lng.toFixed(5)}`);
    if (state.origin.label) params.set('fromLabel', state.origin.label);
  }
  if (state.destination) {
    params.set('to', `${state.destination.lat.toFixed(5)},${state.destination.lng.toFixed(5)}`);
    if (state.destination.label) params.set('toLabel', state.destination.label);
  }
  if (state.mode !== DEFAULT_URL_STATE.mode) {
    params.set('mode', state.mode);
  }
  if (state.maxWalkM !== DEFAULT_URL_STATE.maxWalkM) {
    params.set('walk', String(state.maxWalkM));
  }
  if (state.mode === 'chain' && state.timeBudgetMin !== DEFAULT_URL_STATE.timeBudgetMin) {
    params.set('budget', String(state.timeBudgetMin));
  }
  if (state.mode === 'chain' && state.maxLegs !== DEFAULT_URL_STATE.maxLegs) {
    params.set('legs', String(state.maxLegs));
  }
  if (state.currentMultiplier !== DEFAULT_URL_STATE.currentMultiplier) {
    params.set('streak', String(state.currentMultiplier));
  }
  if (state.protectStreak !== DEFAULT_URL_STATE.protectStreak) {
    params.set('safe', state.protectStreak ? '1' : '0');
  }
  if (state.preferEbikes !== DEFAULT_URL_STATE.preferEbikes) {
    params.set('ebike', state.preferEbikes ? '1' : '0');
  }
  if (state.preferBikeLanes !== DEFAULT_URL_STATE.preferBikeLanes) {
    params.set('lanes', state.preferBikeLanes ? '1' : '0');
  }

  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export function readWindowUrlState(): UrlRouteState {
  if (typeof window === 'undefined') return { ...DEFAULT_URL_STATE };
  return parseUrlState(window.location.search);
}

export function writeWindowUrlState(state: UrlRouteState): void {
  if (typeof window === 'undefined') return;
  const qs = serializeUrlState(state);
  const nextUrl = `${window.location.pathname}${qs}${window.location.hash}`;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (nextUrl !== currentUrl) {
    window.history.replaceState(null, '', nextUrl);
  }
}
