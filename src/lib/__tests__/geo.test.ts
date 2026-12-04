import { describe, expect, it } from 'vitest';
import {
  estimateBikeMin,
  estimateWalkMin,
  haversineMeters,
  SpatialGrid,
  streetMeters,
} from '../geo';

describe('geo utilities', () => {
  const washSq = { lat: 40.7308, lng: -73.9973 };
  const unionSq = { lat: 40.7359, lng: -73.9911 };

  it('computes accurate haversine distance between NYC landmarks', () => {
    const d = haversineMeters(washSq, unionSq);
    // Washington Sq to Union Sq is ~770m straight-line
    expect(d).toBeGreaterThan(700);
    expect(d).toBeLessThan(850);
  });

  it('approximates NYC street distance as ~1.26x haversine', () => {
    const direct = haversineMeters(washSq, unionSq);
    const street = streetMeters(washSq, unionSq);
    expect(street).toBeCloseTo(direct * 1.26, 2);
  });

  it('estimates faster travel time for e-bikes than classic bikes and walking', () => {
    const dist = 2000;
    const walk = estimateWalkMin(dist);
    const classic = estimateBikeMin(dist, false);
    const ebike = estimateBikeMin(dist, true);

    expect(ebike).toBeLessThan(classic);
    expect(classic).toBeLessThan(walk);
  });

  it('queries nearby points accurately with SpatialGrid', () => {
    const items = [
      { id: 'wash', ...washSq },
      { id: 'union', ...unionSq },
      { id: 'far', lat: 40.785, lng: -73.968 }, // Central Park
    ];
    const grid = new SpatialGrid(items, 0.004);

    const within1km = grid.queryRadius(washSq, 1000);
    expect(within1km.map((i) => i.id).sort()).toEqual(['union', 'wash']);

    const within200m = grid.queryRadius(washSq, 200);
    expect(within200m.map((i) => i.id)).toEqual(['wash']);
  });
});
