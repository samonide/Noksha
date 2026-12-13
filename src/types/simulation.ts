export type VisualMode = 'obsidian' | 'blueprint' | 'daylight';

export type CongestionStatus = 'FLOWING' | 'HEAVY' | 'GRIDLOCK';

export type SimSpeed = 1 | 10 | 60 | 300;

export type LngLat = [number, number];
export type LngLatZ = [number, number, number];

export interface LayerVisibility {
  dhakaMrt: boolean;
  roadTraffic: boolean;
  highways: boolean;
  bdRailways: boolean;
  buildings3D: boolean;
}

export interface MrtStation {
  id: string;
  name: string;
  code: string;
  coords: LngLat;
  /** Normalized progress [0, 1] along MRT Line 6 elevated viaduct */
  trackFraction: number;
}

export interface MrtTailSegment {
  path: LngLatZ[];
  /** 0 = right behind train body (brightest), 1 = farthest tip (faded out) */
  fadeIndex: number;
}

export interface LiveMrtTrainRibbon {
  id: string;
  direction: 'southbound' | 'northbound';
  /** Elongated electric-cyan train body polyline along exact viaduct curve */
  bodyPath: LngLatZ[];
  /** Multi-segment fading luminous ray/tail trailing behind the train */
  tailSegments: MrtTailSegment[];
  position: LngLatZ;
  bearing: number;
  speedKmh: number;
  status: 'DWELLING' | 'CRUISING' | 'APPROACHING';
  currentSegment: string;
  nextStop: string;
}

export interface MrtServiceSnapshot {
  trains: LiveMrtTrainRibbon[];
  inService: boolean;
  /** e.g. "ACTIVE · 5.5m HEADWAY" or "MRT-6: STARTS 15:00 FRI" */
  statusBanner: string;
  currentHeadwayMin: number;
  isFriday: boolean;
}

/* ── Dhaka Metro Master Plan (MRT-1, 2, 4, 5N, 5S, 6) & 2026/2033 Era Types ── */

export type MetroEraMode = '2026' | '2033';

export type MetroLineId =
  | 'mrt-6'
  | 'mrt-1-airport'
  | 'mrt-1-purbachal'
  | 'mrt-5n'
  | 'mrt-5s'
  | 'mrt-2'
  | 'mrt-4';

export interface MetroMasterStation {
  id: string;
  name: string;
  lineId: MetroLineId;
  coords: LngLat;
  /** Normalized progress [0..1] along this line corridor */
  trackFraction: number;
  isInterchange?: boolean;
}

export interface MetroMasterLineDef {
  id: MetroLineId;
  code: string;
  name: string;
  hexColor: string;
  rgbDark: [number, number, number];
  rgbDay: [number, number, number];
  /** Elevated or underground guideway elevation (meters above ground for crisp 3D separation) */
  elevationMeters: number;
  /** Average one-way end-to-end runtime in minutes for 2033 Vision timetable */
  oneWayMinutes: number;
  /** Peak headway in minutes for 2033 Full MRT Vision */
  peakHeadwayMin: number;
  /** Smooth real-corridor polyline coordinates */
  path: LngLat[];
  /** Ordered stations along the corridor */
  stations: MetroMasterStation[];
}

export interface MetroInterchangeHub {
  id: string;
  name: string;
  coords: LngLat;
  lines: string[];
  accentHex: string;
}

export interface LiveMasterMrtTrainRibbon {
  id: string;
  lineId: MetroLineId;
  lineCode: string;
  direction: 'forward' | 'reverse';
  bodyPath: LngLatZ[];
  tailSegments: (MrtTailSegment & { lineId: MetroLineId })[];
  position: LngLatZ;
  bearing: number;
  speedKmh: number;
  status: 'DWELLING' | 'CRUISING' | 'APPROACHING';
}

/* ── Wave 2: Bangladesh Railway Network Types ────────────────────────────── */

export type RailCorridorColorKey =
  | 'eastern'
  | 'coxsbazar'
  | 'padma'
  | 'sylhet'
  | 'northbengal';

export interface RailwayStation {
  id: string;
  name: string;
  code: string;
  zone: 'East Zone' | 'West Zone';
  corridorLabel: string;
  colorKey: RailCorridorColorKey;
  coords: LngLat;
  /** Major hubs visible at country zoom; regional junctions reveal closer in */
  tier: 'hub' | 'major' | 'junction';
}

export interface RailCorridorDef {
  id: string;
  name: string;
  colorKey: RailCorridorColorKey;
  /** Dense station-by-station & real track curve geometry */
  path: LngLat[];
  /** Ordered major station IDs along this corridor (with optional exact path fractions) */
  stationIds: string[];
}

export interface IntercityTrainSchedule {
  id: string;
  number: string;
  name: string;
  corridorId: string;
  colorKey: RailCorridorColorKey;
  corridorLabel: string;
  direction: 'forward' | 'reverse';
  originName: string;
  destinationName: string;
  /** Published departure time in BST minutes [0..1440) */
  departureMin: number;
  /** Published arrival time in BST minutes [0..1440) (may wrap past midnight) */
  arrivalMin: number;
  /** Published weekly off-days (0 = Sun, 1 = Mon, ..., 6 = Sat); empty = daily */
  offDays: number[];
  /** Ordered stop station IDs in travel direction */
  stopStationIds: string[];
  /** Max cruising speed km/h */
  cruiseKmh: number;
}

export interface RailTailSegment {
  path: LngLatZ[];
  /** 0 = right behind train head (brightest), 1 = farthest tapered tip */
  fadeIndex: number;
  colorKey: RailCorridorColorKey;
  trainId: string;
}

export interface LiveIntercityTrainRibbon {
  id: string;
  number: string;
  name: string;
  corridorId: string;
  corridorLabel: string;
  colorKey: RailCorridorColorKey;
  originName: string;
  destinationName: string;
  departureBst: string;
  arrivalBst: string;
  offDaysLabel: string;
  /** Elongated glowing train body along exact track curve */
  bodyPath: LngLatZ[];
  /** Multi-segment fading comet ray trailing smoothly along track curve */
  tailSegments: RailTailSegment[];
  position: LngLatZ;
  bearing: number;
  progress: number;
  speedKmh: number;
  status: 'DWELLING' | 'CRUISING' | 'APPROACHING';
  currentSegment: string;
  nextStation: string;
}

export interface StationDepartureInfo {
  trainId: string;
  trainNumber: string;
  trainName: string;
  destinationName: string;
  colorKey: RailCorridorColorKey;
  scheduledBst: string;
  minutesAway: number;
  isCurrentlyRunning: boolean;
}

export interface CongestionProfile {
  /** Normalized 0.0 (free flow) to 1.0 (peak rush gridlock) */
  factor: number;
  status: CongestionStatus;
  /** Explicit expected Dhaka arterial average speed in km/h */
  avgSpeedKmh: number;
  /** Human-readable 24h traffic period label */
  periodLabel: string;
  /** Relative vehicle density [0.18..1.0] */
  densityFactor: number;
  /** Multiplier applied to traffic animation speed */
  speedMultiplier: number;
  /** Multiplier applied to trail width */
  trailWidthMultiplier: number;
  /** Dynamic simulated road vehicle count */
  activeVehicles: number;
}

/* ── Wave 3: Bangladesh National Highway Backbone (N1–N8) Types ─────────── */

export type NationalHighwayCode =
  | 'N1'
  | 'N2'
  | 'N3'
  | 'N4'
  | 'N5'
  | 'N6'
  | 'N7'
  | 'N8';

export interface NationalHighwayDef {
  id: string;
  code: NationalHighwayCode;
  name: string;
  lengthKm: number;
  corridorSummary: string;
  /** Key anchor waypoints used for cached OSRM road-snapping */
  osrmAnchors: LngLat[];
  /** Dense real-town curved polyline (zero straight lines even before/without OSRM) */
  path: LngLat[];
  /** Thoughtfully de-overlapped map coordinate for the sleek N1–N8 shield badge */
  shieldCoord: LngLat;
  /** Optional secondary branch (e.g., N405 Madhupur -> Jamalpur) */
  branchPath?: LngLat[];
  /** Relative intercity traffic volume weight [0.6..1.35] */
  trafficWeight: number;
}

export interface HighwayChokepointDef {
  id: string;
  name: string;
  highwayCode: NationalHighwayCode;
  coords: LngLat;
  radiusKm: number;
  peakSeverity: number;
}

export interface ActiveHighwayChokepoint extends HighwayChokepointDef {
  /** Normalized peak intensity [0..1] during 07:30–10:30 & 16:30–20:30 BST */
  intensity: number;
}

export interface HighwayTrafficStream {
  id: string;
  highwayCode: NationalHighwayCode;
  vehicleClass: 'bus' | 'freight' | 'car';
  path: LngLatZ[];
  timestamps: number[];
  direction: 1 | -1;
}

export interface TelemetrySnapshot {
  mrtCount: number;
  mrtBanner: string;
  mrtInService: boolean;
  bdRailCount: number;
  highwayFlowCount: number;
  vehicleCount: number;
  congestion: CongestionProfile;
}

export type PinPickMode = 'none' | 'origin' | 'destination';

export type TripPreviewMode = 'car3d' | 'cylinder' | 'freecam';

export interface TripWaypoint {
  label: string;
  coords: LngLat;
}

export interface NominatimSearchResult {
  id: string;
  label: string;
  subtitle: string;
  coords: LngLat;
}

export interface SimulatedTripRoute {
  id: string;
  label: string;
  from: TripWaypoint;
  to: TripWaypoint;
  /** Road-accurate GeoJSON LineString path from free OSRM (cached in localStorage) */
  path: LngLat[];
  /** Cumulative km array matching path indices */
  cumulativeKm: number[];
  /** Exact route distance in km */
  distanceKm: number;
  /** Free-flow baseline duration from OSRM in minutes */
  freeFlowMinutes: number;
  source: 'osrm-live' | 'osrm-cache' | 'fallback';
}

export interface TripCongestionSegment {
  path: LngLat[];
  congestion: number;
}

export interface TripBottleneckWarning {
  id: string;
  name: string;
  severity: 'HIGH' | 'MODERATE';
  delayMin: number;
}

export interface TripLiveTelemetry {
  routeId: string;
  fromLabel: string;
  toLabel: string;
  distanceKm: number;
  progress: number;
  position: LngLat;
  bearing: number;
  /** Expected total ETA at current BST hour in minutes */
  expectedEtaMin: number;
  /** Remaining minutes along current simulated vehicle run */
  remainingMin: number;
  /** Live instantaneous speed at current position & BST hour in km/h */
  liveSpeedKmh: number;
  /** Rush Hour (09:00 BST) expected ETA for instant comparison */
  rushHourEtaMin: number;
  /** Late Night (03:00 BST) free-flow expected ETA for instant comparison */
  nightEtaMin: number;
  /** Active Dhaka chokepoint bottlenecks along this road route */
  bottlenecks: TripBottleneckWarning[];
  source: SimulatedTripRoute['source'];
}
