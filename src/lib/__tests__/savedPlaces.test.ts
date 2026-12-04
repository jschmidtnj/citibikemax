import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  addSavedPlace,
  clearSavedPlaces,
  isPlaceSaved,
  loadSavedPlaces,
  moveSavedPlace,
  removeSavedPlace,
  savedPlaces,
} from '../savedPlaces';

const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
    },
  });
});

afterEach(() => {
  clearSavedPlaces();
});

describe('savedPlaces (localStorage)', () => {
  it('saves, persists, detects, and removes labeled locations', () => {
    const entry = addSavedPlace('Home', {
      label: 'Washington Square Park',
      lat: 40.7308,
      lng: -73.9973,
    });

    expect(entry.label).toBe('Home');
    expect(entry.address).toBe('Washington Square Park');
    expect(savedPlaces()).toHaveLength(1);
    expect(loadSavedPlaces()).toHaveLength(1);
    expect(isPlaceSaved({ label: 'Anything', lat: 40.7308, lng: -73.9973 })).toBe(true);

    removeSavedPlace(entry.id);
    expect(savedPlaces()).toHaveLength(0);
    expect(loadSavedPlaces()).toHaveLength(0);
    expect(isPlaceSaved({ label: 'Anything', lat: 40.7308, lng: -73.9973 })).toBe(false);
  });

  it('reorders saved places up and down and persists order', () => {
    const a = addSavedPlace('First', { label: 'A', lat: 40.71, lng: -73.99 });
    const b = addSavedPlace('Second', { label: 'B', lat: 40.72, lng: -73.98 });
    // Newest is prepended -> [b, a]
    expect(savedPlaces().map((p) => p.label)).toEqual(['Second', 'First']);

    moveSavedPlace(a.id, 'up');
    expect(savedPlaces().map((p) => p.label)).toEqual(['First', 'Second']);
    expect(loadSavedPlaces().map((p) => p.label)).toEqual(['First', 'Second']);

    moveSavedPlace(a.id, 'down');
    expect(savedPlaces().map((p) => p.label)).toEqual(['Second', 'First']);
    expect(b.label).toBe('Second');
  });
});
