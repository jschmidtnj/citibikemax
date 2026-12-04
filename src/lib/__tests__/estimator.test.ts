import { describe, expect, it } from 'vitest';
import type { Station } from '../../types';
import {
  DEFAULT_CALIBRATION,
  estimateStationPoints,
  observationsToCsv,
  scoreBikeRide,
} from '../estimator';

function makeStation(
  id: string,
  type: 'pickup' | 'dropoff' | 'neutral',
  points: number
): Station {
  return {
    id,
    name: `Station ${id}`,
    lat: 40.73,
    lng: -73.99,
    capacity: 30,
    bikesAvailable: 15,
    ebikesAvailable: 5,
    classicBikesAvailable: 10,
    docksAvailable: 15,
    isRenting: true,
    isReturning: true,
    lastReported: 1700000000,
    fillRatio: 0.5,
    neighborFillRatio: 0.5,
    velocityPer15m: 0,
    estimate: {
      type,
      points,
      confidence: 0.8,
      reason: 'test',
    },
  };
}

describe('estimateStationPoints', () => {
  it('assigns pickup points to very full stations', () => {
    const est = estimateStationPoints(
      0.95,
      0.88,
      3,
      30,
      28,
      2,
      true,
      true,
      DEFAULT_CALIBRATION
    );
    expect(est.type).toBe('pickup');
    expect(est.points).toBeGreaterThanOrEqual(2);
    expect(est.confidence).toBeGreaterThan(0.6);
  });

  it('assigns dropoff points to nearly empty stations', () => {
    const est = estimateStationPoints(
      0.05,
      0.12,
      -4,
      30,
      2,
      28,
      true,
      true,
      DEFAULT_CALIBRATION
    );
    expect(est.type).toBe('dropoff');
    expect(est.points).toBeGreaterThanOrEqual(2);
  });

  it('assigns neutral (0 pts) to balanced stations', () => {
    const est = estimateStationPoints(
      0.5,
      0.5,
      0,
      30,
      15,
      15,
      true,
      true,
      DEFAULT_CALIBRATION
    );
    expect(est.type).toBe('neutral');
    expect(est.points).toBe(0);
  });

  it('does not assign pickup points when station is not renting or has 0 bikes', () => {
    const est = estimateStationPoints(
      0.98,
      0.9,
      0,
      30,
      0,
      30,
      false,
      true,
      DEFAULT_CALIBRATION
    );
    expect(est.type).toBe('neutral');
    expect(est.points).toBe(0);
  });

  it('respects manual point overrides', () => {
    const est = estimateStationPoints(
      0.5,
      0.5,
      0,
      30,
      15,
      15,
      true,
      true,
      DEFAULT_CALIBRATION,
      { type: 'pickup', points: 6, updatedAt: Date.now() }
    );
    expect(est.type).toBe('pickup');
    expect(est.points).toBe(6);
    expect(est.isOverride).toBe(true);
    expect(est.confidence).toBe(1);
  });
});

describe('scoreBikeRide (Bike Angels rules)', () => {
  const pickup3 = makeStation('p3', 'pickup', 3);
  const pickup2 = makeStation('p2', 'pickup', 2);
  const dropoff4 = makeStation('d4', 'dropoff', 4);
  const neutral = makeStation('n0', 'neutral', 0);

  it('sums pickup + dropoff points for valid pickup -> dropoff ride', () => {
    expect(scoreBikeRide(pickup3, dropoff4)).toEqual({
      basePoints: 7,
      breaksStreak: false,
    });
  });

  it('earns pickup points when ending at a neutral station', () => {
    expect(scoreBikeRide(pickup3, neutral)).toEqual({
      basePoints: 3,
      breaksStreak: false,
    });
  });

  it('earns dropoff points when starting at a neutral station', () => {
    expect(scoreBikeRide(neutral, dropoff4)).toEqual({
      basePoints: 4,
      breaksStreak: false,
    });
  });

  it('awards 0 points and breaks streak when starting at a dropoff station', () => {
    expect(scoreBikeRide(dropoff4, neutral)).toEqual({
      basePoints: 0,
      breaksStreak: true,
    });
  });

  it('awards 0 points and breaks streak when ending at a pickup station', () => {
    expect(scoreBikeRide(pickup3, pickup2)).toEqual({
      basePoints: 0,
      breaksStreak: true,
    });
  });

  it('awards 0 points when start and end are the same station', () => {
    expect(scoreBikeRide(pickup3, pickup3)).toEqual({
      basePoints: 0,
      breaksStreak: true,
    });
  });
});

describe('observationsToCsv', () => {
  it('formats header and escapes station names with quotes', () => {
    const csv = observationsToCsv([
      {
        id: '1',
        stationId: 'st-1',
        stationName: 'E 14 St & "Ave A"',
        timestamp: Date.UTC(2026, 0, 1, 12, 0, 0),
        actualType: 'pickup',
        actualPoints: 4,
        estimatedType: 'pickup',
        estimatedPoints: 3,
        fillRatio: 0.9,
        neighborFillRatio: 0.82,
        velocityPer15m: 2.5,
        capacity: 40,
        hourOfDay: 12,
        isWeekday: true,
      },
    ]);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('station_id,station_name,actual_type,actual_points');
    expect(lines[1]).toContain('"E 14 St & ""Ave A"""');
  });
});
