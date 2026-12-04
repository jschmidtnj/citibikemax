import { createSignal } from 'solid-js';
import type { Place } from '../types';

export interface SavedPlace extends Place {
  id: string;
  address?: string;
}

const STORAGE_KEY = 'angelroute_saved_places_v1';

export function loadSavedPlaces(): SavedPlace[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is SavedPlace =>
        Boolean(p && typeof p.id === 'string' && typeof p.label === 'string' && typeof p.lat === 'number' && typeof p.lng === 'number')
    );
  } catch {
    return [];
  }
}

function persistSavedPlaces(places: SavedPlace[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(places));
  } catch {
    // ignore storage quota / private mode errors
  }
}

const [savedPlacesSignal, setSavedPlacesSignal] = createSignal<SavedPlace[]>(
  loadSavedPlaces()
);

export const savedPlaces = savedPlacesSignal;

export function addSavedPlace(customLabel: string, place: Place): SavedPlace {
  const label = customLabel.trim() || place.label;
  const entry: SavedPlace = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label,
    address: place.label !== label ? place.label : undefined,
    lat: place.lat,
    lng: place.lng,
  };
  const next = [entry, ...savedPlacesSignal()];
  setSavedPlacesSignal(next);
  persistSavedPlaces(next);
  return entry;
}

export function removeSavedPlace(id: string): void {
  const next = savedPlacesSignal().filter((p) => p.id !== id);
  setSavedPlacesSignal(next);
  persistSavedPlaces(next);
}

export function moveSavedPlace(id: string, direction: 'up' | 'down'): void {
  const list = [...savedPlacesSignal()];
  const idx = list.findIndex((p) => p.id === id);
  if (idx === -1) return;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= list.length) return;
  [list[idx], list[targetIdx]] = [list[targetIdx], list[idx]];
  setSavedPlacesSignal(list);
  persistSavedPlaces(list);
}

export function isPlaceSaved(place: Place | null): boolean {
  if (!place) return false;
  return savedPlacesSignal().some(
    (s) => Math.abs(s.lat - place.lat) < 0.0002 && Math.abs(s.lng - place.lng) < 0.0002
  );
}

export function clearSavedPlaces(): void {
  setSavedPlacesSignal([]);
  persistSavedPlaces([]);
}
