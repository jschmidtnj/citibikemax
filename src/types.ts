export interface LatLng {
  lat: number;
  lng: number;
}

export interface Place extends LatLng {
  label: string;
}

export interface RawStationInfo {
  station_id: string;
  name: string;
  short_name?: string;
  lat: number;
  lon: number;
  capacity: number;
  region_id?: string;
}

export interface RawStationStatus {
  station_id: string;
  num_bikes_available: number;
  num_ebikes_available?: number;
  num_bikes_disabled?: number;
  num_docks_available: number;
  num_docks_disabled?: number;
  is_installed: number | boolean;
  is_renting: number | boolean;
  is_returning: number | boolean;
  last_reported: number;
  vehicle_types_available?: Array<{
    vehicle_type_id: string;
    count: number;
  }>;
}

export type PointType = 'pickup' | 'dropoff' | 'neutral';

export interface PointEstimate {
  type: PointType;
  points: number;
  confidence: number; // 0..1
  reason: string;
  isOverride?: boolean;
}

export interface PointOverride {
  type: PointType;
  points: number;
  updatedAt: number;
}

export interface Station {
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
  neighborFillRatio: number;
  velocityPer15m: number | null; // net bikes/15m (+ filling, - draining)
  estimate: PointEstimate;
}

export interface CalibrationConfig {
  pickupThreshold: number; // fillRatio above which pickup points start (default 0.76)
  dropoffThreshold: number; // fillRatio below which dropoff points start (default 0.24)
  neighborWeight: number; // weight of 350m neighborhood saturation (default 0.30)
  velocityWeight: number; // weight of 15m velocity signal (default 0.25)
  maxPoints: number; // cap (default 6)
}

export interface CalibrationObservation {
  id: string;
  stationId: string;
  stationName: string;
  timestamp: number;
  actualType: PointType;
  actualPoints: number;
  estimatedType: PointType;
  estimatedPoints: number;
  fillRatio: number;
  neighborFillRatio: number;
  velocityPer15m: number | null;
  capacity: number;
  hourOfDay: number;
  isWeekday: boolean;
}

export interface RouteLeg {
  mode: 'walk' | 'bike';
  from: LatLng;
  to: LatLng;
  fromLabel: string;
  toLabel: string;
  fromStation?: Station;
  toStation?: Station;
  distanceM: number;
  durationMin: number;
  basePoints: number;
  multiplier: number;
  earnedPoints: number;
  geometry?: [number, number][]; // [lng, lat][]
}

export interface CandidateRoute {
  id: string;
  tag: string;
  subtitle: string;
  legs: RouteLeg[];
  totalDurationMin: number;
  totalWalkMin: number;
  totalBikeMin: number;
  totalDistanceM: number;
  basePoints: number;
  totalPoints: number;
  breaksStreak: boolean;
  pointsPerMin: number;
  bikeLegsCount: number;
}

export interface RoutingOptions {
  mode: 'single' | 'chain';
  maxWalkM: number;
  timeBudgetMin: number;
  currentMultiplier: 1 | 2 | 3;
  protectStreak: boolean;
  minBikeBuffer: number;
  minDockBuffer: number;
  preferEbikes: boolean;
  maxLegs: number;
}
