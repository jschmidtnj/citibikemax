import { describe, expect, it } from 'vitest';
import type { Place, RoutingOptions, Station } from '../../types';
import { decodePolyline6, findMultiChainRoutes, findSingleRideRoutes } from '../routing';

function makeStation(overrides: Partial<Station> & { id: string; lat: number; lng: number }): Station {
  return {
    name: `Station ${overrides.id}`,
    capacity: 30,
    bikesAvailable: 15,
    ebikesAvailable: 4,
    classicBikesAvailable: 11,
    docksAvailable: 15,
    isRenting: true,
    isReturning: true,
    lastReported: 1700000000,
    fillRatio: 0.5,
    neighborFillRatio: 0.5,
    velocityPer15m: 0,
    estimate: {
      type: 'neutral',
      points: 0,
      confidence: 0.8,
      reason: 'test',
    },
    ...overrides,
  };
}

const BASE_OPTS: RoutingOptions = {
  mode: 'single',
  maxWalkM: 500,
  timeBudgetMin: 40,
  currentMultiplier: 1,
  protectStreak: true,
  minBikeBuffer: 2,
  minDockBuffer: 2,
  preferEbikes: false,
  maxLegs: 3,
};

describe('findSingleRideRoutes', () => {
  const origin: Place = { label: 'Origin A', lat: 40.73, lng: -73.995 };
  const dest: Place = { label: 'Dest B', lat: 40.745, lng: -73.995 };

  const stations: Station[] = [
    // Right next to origin, neutral
    makeStation({ id: 'start-near', lat: 40.7302, lng: -73.995 }),
    // Slightly further walk from origin, +4 pickup
    makeStation({
      id: 'start-pickup',
      lat: 40.7315,
      lng: -73.995,
      estimate: { type: 'pickup', points: 4, confidence: 0.9, reason: 'full' },
    }),
    // Right next to dest, neutral
    makeStation({ id: 'end-near', lat: 40.7448, lng: -73.995 }),
    // Slightly further walk from dest, +3 dropoff
    makeStation({
      id: 'end-dropoff',
      lat: 40.7435,
      lng: -73.995,
      estimate: { type: 'dropoff', points: 3, confidence: 0.9, reason: 'empty' },
    }),
  ];

  it('finds Max Points route and Fastest Direct baseline', () => {
    const routes = findSingleRideRoutes(origin, dest, stations, BASE_OPTS);
    expect(routes.length).toBeGreaterThanOrEqual(2);

    const maxPts = routes[0];
    expect(maxPts.tag).toBe('Max Points');
    expect(maxPts.totalPoints).toBe(7); // +4 pickup + +3 dropoff
    expect(maxPts.breaksStreak).toBe(false);

    const fastest = routes.find((r) => r.tag === 'Fastest Direct');
    expect(fastest).toBeDefined();
    expect(fastest!.totalDurationMin).toBeLessThanOrEqual(maxPts.totalDurationMin);
  });

  it('applies streak multiplier to earned points', () => {
    const routes = findSingleRideRoutes(origin, dest, stations, {
      ...BASE_OPTS,
      currentMultiplier: 3,
    });
    expect(routes[0].basePoints).toBe(7);
    expect(routes[0].totalPoints).toBe(21);
  });

  it('filters out stations without e-bikes when preferEbikes is enabled', () => {
    const noEbikePickup = stations.map((s) =>
      s.id === 'start-pickup' ? { ...s, ebikesAvailable: 0 } : s
    );
    const routes = findSingleRideRoutes(origin, dest, noEbikePickup, {
      ...BASE_OPTS,
      preferEbikes: true,
    });
    // Should fall back to start-near (0 pickup) -> end-dropoff (+3)
    expect(routes[0].totalPoints).toBe(3);
  });
});

describe('findMultiChainRoutes', () => {
  const origin: Place = { label: 'Origin A', lat: 40.73, lng: -73.995 };
  const dest: Place = { label: 'Dest B', lat: 40.75, lng: -73.995 };

  const corridorStations: Station[] = [
    // Leg 1 pickup near A (+3)
    makeStation({
      id: 'p1',
      lat: 40.7305,
      lng: -73.995,
      estimate: { type: 'pickup', points: 3, confidence: 0.9, reason: 'full' },
    }),
    // Mid-corridor dropoff (+4)
    makeStation({
      id: 'd1',
      lat: 40.74,
      lng: -73.995,
      estimate: { type: 'dropoff', points: 4, confidence: 0.9, reason: 'empty' },
    }),
    // Short walk (~220m) from d1 to second pickup (+4)
    makeStation({
      id: 'p2',
      lat: 40.7418,
      lng: -73.995,
      estimate: { type: 'pickup', points: 4, confidence: 0.9, reason: 'full' },
    }),
    // Final dropoff near B (+3)
    makeStation({
      id: 'd2',
      lat: 40.7495,
      lng: -73.995,
      estimate: { type: 'dropoff', points: 3, confidence: 0.9, reason: 'empty' },
    }),
  ];

  it('chains two bike legs to earn more points than a single ride within budget', () => {
    const routes = findMultiChainRoutes(origin, dest, corridorStations, {
      ...BASE_OPTS,
      mode: 'chain',
      timeBudgetMin: 45,
      maxLegs: 3,
    });

    const best = routes[0];
    expect(best.bikeLegsCount).toBe(2);
    // Leg 1: p1(+3) -> d1(+4) = 7; Leg 2: p2(+4) -> d2(+3) = 7 => 14 total!
    expect(best.totalPoints).toBe(14);
    expect(best.totalDurationMin).toBeLessThanOrEqual(45);
    expect(best.breaksStreak).toBe(false);
  });
});

describe('decodePolyline6', () => {
  it('decodes Valhalla precision-6 polylines to [lng, lat] pairs', () => {
    // Known precision-6 encoding of [[-73.99, 40.73], [-73.98, 40.74]]
    // Encode helper inline for exact round-trip check
    const encodeVal = (v: number) => {
      let n = Math.round(v * 1e6);
      n = n < 0 ? ~(n << 1) : n << 1;
      let out = '';
      while (n >= 0x20) {
        out += String.fromCharCode((0x20 | (n & 0x1f)) + 63);
        n >>= 5;
      }
      return out + String.fromCharCode(n + 63);
    };
    const encoded =
      encodeVal(40.73) +
      encodeVal(-73.99) +
      encodeVal(0.01) +
      encodeVal(0.01);

    const pts = decodePolyline6(encoded);
    expect(pts).toHaveLength(2);
    expect(pts[0][0]).toBeCloseTo(-73.99, 5);
    expect(pts[0][1]).toBeCloseTo(40.73, 5);
    expect(pts[1][0]).toBeCloseTo(-73.98, 5);
    expect(pts[1][1]).toBeCloseTo(40.74, 5);
  });
});
