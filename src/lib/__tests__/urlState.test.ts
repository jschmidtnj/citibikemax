import { describe, expect, it } from 'vitest';
import { DEFAULT_URL_STATE, parseUrlState, serializeUrlState } from '../urlState';

describe('urlState query params', () => {
  it('returns blank origin/destination and defaults for empty query string', () => {
    expect(parseUrlState('')).toEqual(DEFAULT_URL_STATE);
    expect(serializeUrlState(DEFAULT_URL_STATE)).toBe('');
  });

  it('round-trips origin, destination, and non-default filters cleanly', () => {
    const state = {
      origin: { label: 'Home', lat: 40.7308, lng: -73.9973 },
      destination: { label: 'Work', lat: 40.7527, lng: -73.9772 },
      mode: 'chain' as const,
      maxWalkM: 600,
      timeBudgetMin: 50,
      maxLegs: 4,
      currentMultiplier: 3 as const,
      protectStreak: false,
      preferEbikes: true,
      preferBikeLanes: false,
    };

    const qs = serializeUrlState(state);
    expect(qs).toContain('from=40.73080%2C-73.99730');
    expect(qs).toContain('mode=chain');
    expect(qs).toContain('walk=600');
    expect(qs).toContain('ebike=1');
    expect(qs).toContain('lanes=0');

    const parsed = parseUrlState(qs);
    expect(parsed.origin?.label).toBe('Home');
    expect(parsed.origin?.lat).toBeCloseTo(40.7308, 4);
    expect(parsed.destination?.label).toBe('Work');
    expect(parsed.mode).toBe('chain');
    expect(parsed.maxWalkM).toBe(600);
    expect(parsed.timeBudgetMin).toBe(50);
    expect(parsed.maxLegs).toBe(4);
    expect(parsed.currentMultiplier).toBe(3);
    expect(parsed.protectStreak).toBe(false);
    expect(parsed.preferEbikes).toBe(true);
    expect(parsed.preferBikeLanes).toBe(false);
  });

  it('ignores malformed coordinates and clamps out-of-range numbers', () => {
    const parsed = parseUrlState('?from=notacoord&walk=9999&streak=99');
    expect(parsed.origin).toBeNull();
    expect(parsed.maxWalkM).toBe(850);
    expect(parsed.currentMultiplier).toBe(1);
  });
});
