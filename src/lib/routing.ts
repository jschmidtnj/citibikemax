import type {
  CandidateRoute,
  LatLng,
  Place,
  RouteLeg,
  RoutingOptions,
  Station,
} from '../types';
import { scoreBikeRide } from './estimator';
import {
  estimateBikeMin,
  estimateWalkMin,
  haversineMeters,
  SpatialGrid,
  streetMeters,
} from './geo';

const DOCK_OVERHEAD_MIN = 1.1; // unlocking + docking time per bike leg

function canRent(st: Station, opts: RoutingOptions): boolean {
  if (!st.isRenting) return false;
  if (opts.preferEbikes) {
    return st.ebikesAvailable >= 1 && st.bikesAvailable >= opts.minBikeBuffer;
  }
  return st.bikesAvailable >= opts.minBikeBuffer;
}

function canReturn(st: Station, opts: RoutingOptions): boolean {
  return st.isReturning && st.docksAvailable >= opts.minDockBuffer;
}

function makeWalkLeg(
  from: LatLng,
  to: LatLng,
  fromLabel: string,
  toLabel: string,
  fromStation?: Station,
  toStation?: Station
): RouteLeg {
  const distanceM = streetMeters(from, to);
  const durationMin = estimateWalkMin(distanceM);
  return {
    mode: 'walk',
    from,
    to,
    fromLabel,
    toLabel,
    fromStation,
    toStation,
    distanceM,
    durationMin,
    basePoints: 0,
    multiplier: 1,
    earnedPoints: 0,
  };
}

function makeBikeLeg(
  fromStation: Station,
  toStation: Station,
  multiplier: number,
  preferEbikes: boolean
): { leg: RouteLeg; breaksStreak: boolean } {
  const distanceM = streetMeters(fromStation, toStation);
  const durationMin = estimateBikeMin(distanceM, preferEbikes) + DOCK_OVERHEAD_MIN;
  const { basePoints, breaksStreak } = scoreBikeRide(fromStation, toStation);
  const earnedPoints = basePoints * multiplier;

  return {
    leg: {
      mode: 'bike',
      from: { lat: fromStation.lat, lng: fromStation.lng },
      to: { lat: toStation.lat, lng: toStation.lng },
      fromLabel: fromStation.name,
      toLabel: toStation.name,
      fromStation,
      toStation,
      distanceM,
      durationMin,
      basePoints,
      multiplier,
      earnedPoints,
    },
    breaksStreak,
  };
}

function summarizeRoute(
  id: string,
  tag: string,
  subtitle: string,
  legs: RouteLeg[],
  breaksStreak: boolean
): CandidateRoute {
  let totalDurationMin = 0;
  let totalWalkMin = 0;
  let totalBikeMin = 0;
  let totalDistanceM = 0;
  let basePoints = 0;
  let totalPoints = 0;
  let bikeLegsCount = 0;

  for (const leg of legs) {
    totalDurationMin += leg.durationMin;
    totalDistanceM += leg.distanceM;
    basePoints += leg.basePoints;
    totalPoints += leg.earnedPoints;
    if (leg.mode === 'walk') {
      totalWalkMin += leg.durationMin;
    } else {
      totalBikeMin += leg.durationMin;
      bikeLegsCount++;
    }
  }

  return {
    id,
    tag,
    subtitle,
    legs,
    totalDurationMin,
    totalWalkMin,
    totalBikeMin,
    totalDistanceM,
    basePoints,
    totalPoints,
    breaksStreak,
    pointsPerMin: totalDurationMin > 0 ? totalPoints / totalDurationMin : 0,
    bikeLegsCount,
  };
}

/**
 * Default Single-Ride A -> B Optimizer.
 * Evaluates all valid (pickup, dropoff) station pairs within maxWalkM of A and B
 * and surfaces the Pareto frontier: Max Points, Best Value, Fastest Point Ride, Fastest Direct.
 */
export function findSingleRideRoutes(
  origin: Place,
  destination: Place,
  stations: Station[],
  opts: RoutingOptions
): CandidateRoute[] {
  const grid = new SpatialGrid(stations, 0.0045);

  // Use a slightly larger haversine query then filter by streetMeters <= maxWalkM
  const startCandidates = grid
    .queryRadius(origin, opts.maxWalkM * 1.15)
    .filter((s) => canRent(s, opts) && streetMeters(origin, s) <= opts.maxWalkM);

  const endCandidates = grid
    .queryRadius(destination, opts.maxWalkM * 1.15)
    .filter((s) => canReturn(s, opts) && streetMeters(destination, s) <= opts.maxWalkM);

  if (startCandidates.length === 0 || endCandidates.length === 0) {
    return [];
  }

  const all: CandidateRoute[] = [];

  for (const start of startCandidates) {
    const walkStart = makeWalkLeg(origin, start, origin.label, start.name, undefined, start);

    for (const end of endCandidates) {
      if (start.id === end.id) continue;

      const { leg: bikeLeg, breaksStreak } = makeBikeLeg(
        start,
        end,
        opts.currentMultiplier,
        opts.preferEbikes
      );
      const walkEnd = makeWalkLeg(end, destination, end.name, destination.label, end, undefined);
      const key = `${start.id}->${end.id}`;

      all.push(
        summarizeRoute(key, '', '', [walkStart, bikeLeg, walkEnd], breaksStreak)
      );
    }
  }

  if (all.length === 0) return [];

  // Baseline: fastest direct ride overall
  const fastestDirect = all.reduce((best, r) =>
    r.totalDurationMin < best.totalDurationMin ? r : best
  );

  // Filter pool for streak protection if enabled
  const pool = opts.protectStreak
    ? all.filter((r) => !r.breaksStreak)
    : all;

  const selected: CandidateRoute[] = [];
  const usedIds = new Set<string>();

  const pushUnique = (route: CandidateRoute | undefined, tag: string, subtitle: string) => {
    if (!route || usedIds.has(route.id)) return;
    usedIds.add(route.id);
    selected.push({ ...route, tag, subtitle });
  };

  if (pool.length > 0) {
    // 1. Max Points (tie-break by fastest)
    const maxPts = pool.reduce((best, r) => {
      if (r.totalPoints !== best.totalPoints) return r.totalPoints > best.totalPoints ? r : best;
      return r.totalDurationMin < best.totalDurationMin ? r : best;
    });
    const extraVsFastest = Math.max(0, maxPts.totalDurationMin - fastestDirect.totalDurationMin);
    pushUnique(
      maxPts,
      'Max Points',
      extraVsFastest > 0.5
        ? `+${Math.round(extraVsFastest)} min vs fastest`
        : 'Also the fastest route'
    );

    // 2. Best Value (points per extra minute over fastest, among routes earning > 0 pts)
    const earning = pool.filter((r) => r.totalPoints > 0);
    if (earning.length > 0) {
      const bestValue = earning.reduce((best, r) => {
        const scoreR = r.totalPoints / (Math.max(1.5, r.totalDurationMin - fastestDirect.totalDurationMin + 2));
        const scoreB = best.totalPoints / (Math.max(1.5, best.totalDurationMin - fastestDirect.totalDurationMin + 2));
        if (Math.abs(scoreR - scoreB) > 0.01) return scoreR > scoreB ? r : best;
        return r.totalDurationMin < best.totalDurationMin ? r : best;
      });
      pushUnique(
        bestValue,
        'Best Value',
        `${bestValue.pointsPerMin.toFixed(2)} pts/min overall`
      );

      // 3. Fastest Point-Earning Ride
      const fastestPoint = earning.reduce((best, r) =>
        r.totalDurationMin < best.totalDurationMin ? r : best
      );
      pushUnique(
        fastestPoint,
        'Quick Points',
        'Fastest ride that earns points'
      );
    }
  }

  // 4. Fastest Direct (baseline comparison)
  pushUnique(
    fastestDirect,
    'Fastest Direct',
    fastestDirect.totalPoints > 0
      ? 'Shortest trip (still earns points)'
      : 'Shortest trip (0 pts baseline)'
  );

  return selected;
}

/**
 * Computes next streak multiplier during a multi-chain sequence.
 * Mirrors Citi Bike Bike Angels progression: consecutive point rides ramp 1x -> 2x -> 3x.
 */
function nextMultiplier(
  startMultiplier: 1 | 2 | 3,
  consecutivePointRides: number
): 1 | 2 | 3 {
  if (startMultiplier === 3) return 3;
  if (startMultiplier === 2) {
    return consecutivePointRides >= 3 ? 3 : 2;
  }
  if (consecutivePointRides >= 5) return 3;
  if (consecutivePointRides >= 2) return 2;
  return 1;
}

interface BeamState {
  currentStation: Station;
  elapsedMin: number;
  totalPoints: number;
  basePoints: number;
  bikeLegs: number;
  consecutivePointRides: number;
  visitedIds: Set<string>;
  legs: RouteLeg[];
  breaksStreak: boolean;
}

/**
 * Multi-Chain A -> B Optimizer (time-budgeted orienteering via beam search).
 * Chains multiple (pickup -> dropoff) bike legs separated by short walks along
 * the corridor from A to B to maximize total Bike Angels points within timeBudgetMin.
 */
export function findMultiChainRoutes(
  origin: Place,
  destination: Place,
  stations: Station[],
  opts: RoutingOptions
): CandidateRoute[] {
  const directSingle = findSingleRideRoutes(origin, destination, stations, {
    ...opts,
    mode: 'single',
  });

  const grid = new SpatialGrid(stations, 0.0045);
  const directDistM = streetMeters(origin, destination);
  const maxCorridorDistM = Math.max(
    directDistM * 1.65,
    opts.timeBudgetMin * 235
  );

  // Filter stations inside the reachable ellipse corridor between A and B
  const corridorStations = stations.filter((s) => {
    const d = streetMeters(origin, s) + streetMeters(s, destination);
    return d <= maxCorridorDistM;
  });

  const corridorPickups = corridorStations.filter(
    (s) => canRent(s, opts) && s.estimate.type === 'pickup' && s.estimate.points > 0
  );
  const corridorDropoffs = corridorStations.filter(
    (s) => canReturn(s, opts) && s.estimate.type === 'dropoff' && s.estimate.points > 0
  );

  const pickupGrid = new SpatialGrid(corridorPickups, 0.0045);

  // Starting stations near A: prioritize pickup-point stations, fallback to any rentable station
  const nearOrigin = grid
    .queryRadius(origin, opts.maxWalkM * 1.15)
    .filter((s) => canRent(s, opts) && streetMeters(origin, s) <= opts.maxWalkM);

  if (nearOrigin.length === 0) return directSingle;

  // Pick top 16 starting stations by pickup points & proximity
  const startPool = [...nearOrigin]
    .sort((a, b) => {
      const ptsA = a.estimate.type === 'pickup' ? a.estimate.points : 0;
      const ptsB = b.estimate.type === 'pickup' ? b.estimate.points : 0;
      if (ptsA !== ptsB) return ptsB - ptsA;
      return haversineMeters(origin, a) - haversineMeters(origin, b);
    })
    .slice(0, 16);

  // Drop-off stations near B (for finishing the chain)
  const nearDestSet = new Set(
    grid
      .queryRadius(destination, opts.maxWalkM * 1.15)
      .filter((s) => canReturn(s, opts) && streetMeters(destination, s) <= opts.maxWalkM)
      .map((s) => s.id)
  );

  const BEAM_WIDTH = 70;
  const completed: CandidateRoute[] = [];

  // Initialize beam after walking from A to each start station
  let beam: BeamState[] = startPool.map((start) => {
    const walkLeg = makeWalkLeg(origin, start, origin.label, start.name, undefined, start);
    return {
      currentStation: start,
      elapsedMin: walkLeg.durationMin,
      totalPoints: 0,
      basePoints: 0,
      bikeLegs: 0,
      consecutivePointRides: 0,
      visitedIds: new Set([start.id]),
      legs: [walkLeg],
      breaksStreak: false,
    };
  });

  const maxWalkTransferM = Math.min(opts.maxWalkM, 520);

  for (let legIdx = 0; legIdx < opts.maxLegs; legIdx++) {
    const nextBeam: BeamState[] = [];
    const isLastAllowedLeg = legIdx === opts.maxLegs - 1;

    for (const state of beam) {
      const from = state.currentStation;
      const mult = nextMultiplier(opts.currentMultiplier, state.consecutivePointRides);

      // Candidate drop-off targets:
      // 1) Stations near destination B (to finish the trip)
      // 2) High-value dropoff stations in the corridor (if we can still chain another leg)
      const candidates: Station[] = [];
      const seenCand = new Set<string>();

      for (const s of corridorStations) {
        if (state.visitedIds.has(s.id)) continue;
        if (!canReturn(s, opts)) continue;

        const isNearDest = nearDestSet.has(s.id);
        const isPointDropoff = s.estimate.type === 'dropoff' && s.estimate.points > 0;

        if (!isNearDest && (isLastAllowedLeg || !isPointDropoff)) continue;

        // Avoid huge backward detours when chaining
        if (!isNearDest) {
          const distFromHere = streetMeters(from, s);
          if (distFromHere > 3200 || distFromHere < 120) continue;
        }

        if (!seenCand.has(s.id)) {
          seenCand.add(s.id);
          candidates.push(s);
        }
      }

      // Rank candidates so we branch on the best ~14 drop-offs per beam state
      const rankedDropoffs = candidates
        .map((to) => {
          const { leg: bikeLeg, breaksStreak } = makeBikeLeg(
            from,
            to,
            mult,
            opts.preferEbikes
          );
          const distToB = streetMeters(to, destination);
          const minFinishTime = state.elapsedMin + bikeLeg.durationMin + estimateWalkMin(distToB);
          const score =
            bikeLeg.earnedPoints * 3.2 -
            bikeLeg.durationMin * 0.45 -
            (distToB / 1000) * 0.8 +
            (nearDestSet.has(to.id) ? 2.0 : 0);
          return { to, bikeLeg, breaksStreak, minFinishTime, score };
        })
        .filter((c) => {
          if (opts.protectStreak && c.breaksStreak) return false;
          // Prune if even biking straight to B from `to` exceeds time budget
          const minRemaining = nearDestSet.has(c.to.id)
            ? estimateWalkMin(streetMeters(c.to, destination))
            : estimateBikeMin(streetMeters(c.to, destination), opts.preferEbikes);
          return state.elapsedMin + c.bikeLeg.durationMin + minRemaining <= opts.timeBudgetMin + 1.5;
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 14);

      for (const cand of rankedDropoffs) {
        const afterBikeElapsed = state.elapsedMin + cand.bikeLeg.durationMin;
        const newTotalPoints = state.totalPoints + cand.bikeLeg.earnedPoints;
        const newBasePoints = state.basePoints + cand.bikeLeg.basePoints;
        const newConsec = cand.breaksStreak ? 0 : state.consecutivePointRides + 1;
        const newBreaks = state.breaksStreak || cand.breaksStreak;

        // Option A: If `cand.to` is near destination B, walk to B and record a completed route
        if (nearDestSet.has(cand.to.id)) {
          const walkToDest = makeWalkLeg(
            cand.to,
            destination,
            cand.to.name,
            destination.label,
            cand.to,
            undefined
          );
          const finalElapsed = afterBikeElapsed + walkToDest.durationMin;
          if (finalElapsed <= opts.timeBudgetMin) {
            const fullLegs = [...state.legs, cand.bikeLeg, walkToDest];
            const routeId = fullLegs
              .filter((l) => l.mode === 'bike')
              .map((l) => `${l.fromStation?.id}->${l.toStation?.id}`)
              .join('|');
            completed.push(
              summarizeRoute(routeId, '', '', fullLegs, newBreaks)
            );
          }
        }

        // Option B: If we have legs left, walk from drop-off to a nearby pickup station to chain!
        if (!isLastAllowedLeg && corridorDropoffs.length > 0) {
          const nearbyPickups = pickupGrid
            .queryRadius(cand.to, maxWalkTransferM * 1.15)
            .filter(
              (p) =>
                p.id !== cand.to.id &&
                !state.visitedIds.has(p.id) &&
                streetMeters(cand.to, p) <= maxWalkTransferM
            )
            .sort((a, b) => {
              const scoreA = a.estimate.points * 2 - streetMeters(cand.to, a) / 180;
              const scoreB = b.estimate.points * 2 - streetMeters(cand.to, b) / 180;
              return scoreB - scoreA;
            })
            .slice(0, 4);

          for (const nextPickup of nearbyPickups) {
            const walkTransfer = makeWalkLeg(
              cand.to,
              nextPickup,
              cand.to.name,
              nextPickup.name,
              cand.to,
              nextPickup
            );
            const afterTransferElapsed = afterBikeElapsed + walkTransfer.durationMin;
            const optimisticToDest = estimateBikeMin(
              streetMeters(nextPickup, destination),
              opts.preferEbikes
            );
            if (afterTransferElapsed + optimisticToDest > opts.timeBudgetMin) continue;

            const visited = new Set(state.visitedIds);
            visited.add(cand.to.id);
            visited.add(nextPickup.id);

            nextBeam.push({
              currentStation: nextPickup,
              elapsedMin: afterTransferElapsed,
              totalPoints: newTotalPoints,
              basePoints: newBasePoints,
              bikeLegs: state.bikeLegs + 1,
              consecutivePointRides: newConsec,
              visitedIds: visited,
              legs: [...state.legs, cand.bikeLeg, walkTransfer],
              breaksStreak: newBreaks,
            });
          }
        }
      }
    }

    if (nextBeam.length === 0) break;

    // Keep top BEAM_WIDTH states balancing points earned + progress toward B
    beam = nextBeam
      .sort((a, b) => {
        const distA = streetMeters(a.currentStation, destination) / 1000;
        const distB = streetMeters(b.currentStation, destination) / 1000;
        const valA = a.totalPoints * 2.5 - a.elapsedMin * 0.25 - distA * 0.6;
        const valB = b.totalPoints * 2.5 - b.elapsedMin * 0.25 - distB * 0.6;
        return valB - valA;
      })
      .slice(0, BEAM_WIDTH);
  }

  // Deduplicate completed routes by ID
  const uniqueMap = new Map<string, CandidateRoute>();
  for (const r of completed) {
    const existing = uniqueMap.get(r.id);
    if (!existing || r.totalPoints > existing.totalPoints) {
      uniqueMap.set(r.id, r);
    }
  }
  const uniqueCompleted = Array.from(uniqueMap.values());

  if (uniqueCompleted.length === 0) {
    return directSingle;
  }

  const results: CandidateRoute[] = [];
  const used = new Set<string>();
  const add = (r: CandidateRoute | undefined, tag: string, subtitle: string) => {
    if (!r || used.has(r.id)) return;
    used.add(r.id);
    results.push({ ...r, tag, subtitle });
  };

  // 1. Max Points Chain (prefer multi-leg if it beats single-ride)
  const maxPts = uniqueCompleted.reduce((best, r) => {
    if (r.totalPoints !== best.totalPoints) return r.totalPoints > best.totalPoints ? r : best;
    return r.totalDurationMin < best.totalDurationMin ? r : best;
  });
  add(
    maxPts,
    maxPts.bikeLegsCount > 1 ? `Max Chain (${maxPts.bikeLegsCount} legs)` : 'Max Points',
    `${Math.round(maxPts.totalDurationMin)} min • ${maxPts.pointsPerMin.toFixed(2)} pts/min`
  );

  // 2. Best Multi-Leg Chain (if #1 happened to be 1 leg, still showcase the best multi-leg)
  const multiOnly = uniqueCompleted.filter((r) => r.bikeLegsCount > 1);
  if (multiOnly.length > 0) {
    const bestChainEfficiency = multiOnly.reduce((best, r) => {
      if (Math.abs(r.pointsPerMin - best.pointsPerMin) > 0.05) {
        return r.pointsPerMin > best.pointsPerMin ? r : best;
      }
      return r.totalPoints > best.totalPoints ? r : best;
    });
    add(
      bestChainEfficiency,
      `Efficient Chain (${bestChainEfficiency.bikeLegsCount} legs)`,
      `${bestChainEfficiency.pointsPerMin.toFixed(2)} pts/min`
    );
  }

  // 3. Best Single-Ride comparison
  const bestSingle = directSingle[0];
  if (bestSingle) {
    add(bestSingle, 'Best Single Ride', 'No mid-route bike swaps');
  }

  // 4. Fastest Direct baseline
  const fastest = directSingle.find((r) => r.tag === 'Fastest Direct') ?? directSingle[directSingle.length - 1];
  if (fastest) {
    add(fastest, 'Fastest Direct', 'Shortest trip baseline');
  }

  return results;
}

/**
 * Decodes a Valhalla precision-6 encoded polyline into [lng, lat][] coordinates.
 */
export function decodePolyline6(encoded: string): [number, number][] {
  const coords: [number, number][] = [];
  let idx = 0;
  let lat = 0;
  let lng = 0;

  while (idx < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(idx++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && idx < encoded.length);
    lat += result & 1 ? ~(result >> 1) : result >> 1;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(idx++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && idx < encoded.length);
    lng += result & 1 ? ~(result >> 1) : result >> 1;

    coords.push([lng / 1e6, lat / 1e6]);
  }
  return coords;
}

async function fetchValhallaLeg(
  leg: RouteLeg,
  preferBikeLanes: boolean,
  signal?: AbortSignal
): Promise<{ geometry: [number, number][]; distanceM: number } | null> {
  const isBike = leg.mode === 'bike';
  const body = {
    locations: [
      { lat: leg.from.lat, lon: leg.from.lng },
      { lat: leg.to.lat, lon: leg.to.lng },
    ],
    costing: isBike ? 'bicycle' : 'pedestrian',
    ...(isBike
      ? {
          costing_options: {
            bicycle: {
              bicycle_type: 'City',
              use_roads: preferBikeLanes ? 0.15 : 0.6,
              use_hills: 0.3,
            },
          },
        }
      : {}),
    units: 'kilometers',
  };

  const resp = await fetch('https://valhalla1.openstreetmap.de/route', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  if (!resp.ok) return null;

  const json = await resp.json();
  const shape = json?.trip?.legs?.[0]?.shape as string | undefined;
  if (!shape) return null;

  const geometry = decodePolyline6(shape);
  if (geometry.length < 2) return null;

  const distKm = json?.trip?.summary?.length;
  return {
    geometry,
    distanceM: typeof distKm === 'number' ? distKm * 1000 : leg.distanceM,
  };
}

/**
 * Fetches real street-level geometry for a selected route's legs.
 * Uses FOSSGIS Valhalla (with bicycle costing that prioritizes bike lanes),
 * falling back to OSRM and then direct lines if unavailable.
 */
export async function hydrateRouteGeometry(
  route: CandidateRoute,
  preferBikeLanes = true,
  signal?: AbortSignal
): Promise<CandidateRoute> {
  const hydratedLegs = await Promise.all(
    route.legs.map(async (leg) => {
      try {
        const valhalla = await fetchValhallaLeg(leg, preferBikeLanes, signal);
        if (valhalla) {
          return {
            ...leg,
            geometry: valhalla.geometry,
            distanceM: valhalla.distanceM,
          };
        }
      } catch {
        // Fall through to OSRM
      }

      const profile = leg.mode === 'bike' ? 'bike' : 'foot';
      const coords = `${leg.from.lng},${leg.from.lat};${leg.to.lng},${leg.to.lat}`;
      const url = `https://router.project-osrm.org/route/v1/${profile}/${coords}?overview=full&geometries=geojson`;

      try {
        const resp = await fetch(url, { signal });
        if (!resp.ok) throw new Error(`OSRM ${resp.status}`);
        const json = await resp.json();
        const osrmRoute = json?.routes?.[0];
        if (osrmRoute?.geometry?.coordinates?.length >= 2) {
          return {
            ...leg,
            geometry: osrmRoute.geometry.coordinates as [number, number][],
            distanceM: osrmRoute.distance ?? leg.distanceM,
          };
        }
      } catch {
        // Graceful fallback to straight line
      }

      return {
        ...leg,
        geometry: [
          [leg.from.lng, leg.from.lat],
          [leg.to.lng, leg.to.lat],
        ] as [number, number][],
      };
    })
  );

  return {
    ...route,
    legs: hydratedLegs,
  };
}
