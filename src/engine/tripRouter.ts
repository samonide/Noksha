import { evaluateHighwayChokepoints } from '../data/bangladeshHighways';
import {
  DHAKA_CHOKEPOINTS,
  evaluateDhakaTrafficAtMinute,
  getLocalCongestionAtCoord,
} from '../data/dhakaTrafficSchedule';
import {
  haversineApproxKm,
  measurePolyline,
  samplePolyline,
} from './simulation';
import type {
  LngLat,
  SimulatedTripRoute,
  TripBottleneckWarning,
  TripCongestionSegment,
  TripLiveTelemetry,
  TripWaypoint,
  VisualMode,
} from '../types/simulation';

const OSRM_CACHE_PREFIX = 'deshpulse:osrm:v2:';
const RUSH_HOUR_MINUTES = 9 * 60; // 09:00 BST morning peak
const NIGHT_FREE_FLOW_MINUTES = 3 * 60; // 03:00 BST late-night free flow

interface CachedOsrmPayload {
  path: LngLat[];
  distanceKm: number;
  freeFlowMinutes: number;
  cachedAt: number;
}

function buildCacheKey(coords: LngLat[]): string {
  return (
    OSRM_CACHE_PREFIX +
    coords.map(([lng, lat]) => `${lng.toFixed(4)},${lat.toFixed(4)}`).join(';')
  );
}

function readCachedRoute(key: string): CachedOsrmPayload | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedOsrmPayload;
    if (
      !parsed ||
      !Array.isArray(parsed.path) ||
      parsed.path.length < 2 ||
      typeof parsed.distanceKm !== 'number'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedRoute(key: string, payload: CachedOsrmPayload): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / privacy mode errors gracefully
  }
}

function isValidPair(pt: unknown): pt is LngLat {
  return (
    Array.isArray(pt) &&
    pt.length >= 2 &&
    typeof pt[0] === 'number' &&
    typeof pt[1] === 'number' &&
    Number.isFinite(pt[0]) &&
    Number.isFinite(pt[1])
  );
}

/**
 * Downsample excessively dense OSRM geometries slightly while keeping every street curve razor sharp.
 */
function cleanRoutePath(rawCoords: LngLat[]): LngLat[] {
  if (rawCoords.length <= 520) return rawCoords;
  const out: LngLat[] = [rawCoords[0]];
  const step = Math.ceil(rawCoords.length / 500);
  for (let i = step; i < rawCoords.length - 1; i += step) {
    out.push(rawCoords[i]);
  }
  out.push(rawCoords[rawCoords.length - 1]);
  return out;
}

/**
 * Minimal generic fallback ONLY if public OSRM times out or is unreachable.
 */
function buildGenericFallbackPath(waypoints: LngLat[]): LngLat[] {
  const out: LngLat[] = [];
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const steps = 18;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  out.push(waypoints[waypoints.length - 1]);
  return out;
}

export interface FetchTripRouteRequest {
  from: TripWaypoint;
  to: TripWaypoint;
  label?: string;
}

/**
 * Fetch exact turn-by-turn road GeoJSON from free keyless OSRM with localStorage caching.
 */
export async function fetchOsrmTripRoute(
  req: FetchTripRouteRequest
): Promise<SimulatedTripRoute> {
  const allWaypoints: LngLat[] = [req.from.coords, req.to.coords];
  const cacheKey = buildCacheKey(allWaypoints);
  const label = req.label ?? `${req.from.label} → ${req.to.label}`;
  const routeId = `trip-${Date.now()}`;

  // 1. Instant zero-API localStorage cache hit
  const cached = readCachedRoute(cacheKey);
  if (cached) {
    const measured = measurePolyline(cached.path);
    return {
      id: routeId,
      label,
      from: req.from,
      to: req.to,
      path: cached.path,
      cumulativeKm: measured.cumulativeKm,
      distanceKm: cached.distanceKm,
      freeFlowMinutes: cached.freeFlowMinutes,
      source: 'osrm-cache',
    };
  }

  // 2. Live free keyless OSRM query
  const coordStr = allWaypoints
    .map(([lng, lat]) => `${lng.toFixed(5)},${lat.toFixed(5)}`)
    .join(';');
  const url = `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) {
      throw new Error(`OSRM HTTP ${res.status}`);
    }

    const json = (await res.json()) as {
      code?: string;
      routes?: {
        distance?: number;
        duration?: number;
        geometry?: { type?: string; coordinates?: unknown[] };
      }[];
    };

    const route = json?.routes?.[0];
    const rawCoords = route?.geometry?.coordinates;
    if (!route || !Array.isArray(rawCoords)) {
      throw new Error('OSRM returned empty geometry');
    }

    const validCoords = rawCoords.filter(isValidPair);
    if (validCoords.length < 2) {
      throw new Error('OSRM returned insufficient coordinates');
    }

    const path = cleanRoutePath(validCoords);
    const measured = measurePolyline(path);
    const distanceKm = Number(
      ((route.distance ?? measured.totalKm * 1000) / 1000).toFixed(2)
    );
    const freeFlowMinutes = Math.max(
      2,
      Math.round((route.duration ?? (distanceKm / 36) * 3600) / 60)
    );

    writeCachedRoute(cacheKey, {
      path,
      distanceKm,
      freeFlowMinutes,
      cachedAt: Date.now(),
    });

    return {
      id: routeId,
      label,
      from: req.from,
      to: req.to,
      path,
      cumulativeKm: measured.cumulativeKm,
      distanceKm,
      freeFlowMinutes,
      source: 'osrm-live',
    };
  } catch {
    const path = buildGenericFallbackPath(allWaypoints);
    const measured = measurePolyline(path);
    const distanceKm = Number((measured.totalKm * 1.18).toFixed(2));
    const freeFlowMinutes = Math.max(3, Math.round((distanceKm / 34) * 60));
    return {
      id: routeId,
      label,
      from: req.from,
      to: req.to,
      path,
      cumulativeKm: measured.cumulativeKm,
      distanceKm,
      freeFlowMinutes,
      source: 'fallback',
    };
  }
}

/**
 * Determine whether a coordinate lies inside Greater Dhaka urban traffic zone.
 */
function isInsideDhakaMetro(coord: LngLat): boolean {
  return (
    coord[0] >= 90.28 &&
    coord[0] <= 90.52 &&
    coord[1] >= 23.66 &&
    coord[1] <= 23.92
  );
}

/**
 * Compute real expected road speed (km/h) for a specific coordinate at a given BST minute.
 */
export function estimateRoadSpeedAtPointKmh(
  coord: LngLat,
  minutesOfDay: number
): { speedKmh: number; localCongestion: number } {
  const dhakaNow = evaluateDhakaTrafficAtMinute(minutesOfDay);
  const inDhaka = isInsideDhakaMetro(coord);

  if (inDhaka) {
    const localCongestion = getLocalCongestionAtCoord(coord, minutesOfDay, 'primary');
    const extraChokepointPenalty = Math.max(0, localCongestion - dhakaNow.congestionFactor);
    const speedKmh = Math.max(
      5.5,
      Math.min(42, dhakaNow.avgSpeedKmh * (1 - extraChokepointPenalty * 0.42))
    );
    return { speedKmh: Number(speedKmh.toFixed(1)), localCongestion };
  }

  const regionalCongestion = Math.max(0.08, Math.min(0.78, dhakaNow.congestionFactor * 0.62));
  const speedKmh = Math.max(24, Math.min(72, 68 - regionalCongestion * 40));
  return { speedKmh: Number(speedKmh.toFixed(1)), localCongestion: regionalCongestion };
}

/**
 * Compute expected road ETA in minutes along a route at a given BST minute by integrating
 * segment speeds across urban Dhaka chokepoints.
 */
export function computeRouteEtaMinutes(
  route: SimulatedTripRoute,
  minutesOfDay: number
): number {
  const { path, cumulativeKm, distanceKm } = route;
  if (path.length < 2) return route.freeFlowMinutes;

  const sampleCount = Math.min(40, Math.max(8, path.length - 1));
  const totalMeasuredKm = Math.max(0.05, cumulativeKm[cumulativeKm.length - 1]);
  const scaleFactor = distanceKm / totalMeasuredKm;

  let totalHours = 0;
  for (let i = 0; i < sampleCount; i++) {
    const tMid = (i + 0.5) / sampleCount;
    const { position } = samplePolyline(path, cumulativeKm, totalMeasuredKm, tMid);
    const segKm = (totalMeasuredKm / sampleCount) * scaleFactor;
    const { speedKmh } = estimateRoadSpeedAtPointKmh(position, minutesOfDay);
    totalHours += segKm / Math.max(5, speedKmh);
  }

  return Math.max(3, Math.round(totalHours * 60));
}

/**
 * Detect active Dhaka chokepoint bottlenecks along a route polyline at a given BST minute.
 */
export function detectRouteBottlenecks(
  route: SimulatedTripRoute,
  minutesOfDay: number
): TripBottleneckWarning[] {
  const normHour = (((minutesOfDay % 1440) + 1440) % 1440) / 60;
  const dhakaNow = evaluateDhakaTrafficAtMinute(minutesOfDay);
  if (dhakaNow.congestionFactor < 0.36) return [];

  const warnings: TripBottleneckWarning[] = [];
  const step = Math.max(1, Math.floor(route.path.length / 70));

  for (const cp of DHAKA_CHOKEPOINTS) {
    let minDist = Infinity;
    for (let i = 0; i < route.path.length; i += step) {
      const d = haversineApproxKm(route.path[i], cp.coords);
      if (d < minDist) minDist = d;
      if (minDist <= 0.35) break;
    }

    if (minDist <= Math.max(0.85, cp.radiusKm * 0.85)) {
      const inPeakWindow = cp.activeWindows.some(
        ([start, end]) => normHour >= start && normHour <= end
      );
      if (!inPeakWindow && dhakaNow.congestionFactor < 0.55) continue;

      const severity: 'HIGH' | 'MODERATE' =
        dhakaNow.congestionFactor >= 0.72 && inPeakWindow ? 'HIGH' : 'MODERATE';
      const delayMin = Math.max(
        4,
        Math.round(
          (severity === 'HIGH' ? 11 : 5) * cp.peakSeverity * dhakaNow.congestionFactor
        )
      );

      warnings.push({
        id: cp.id,
        name: cp.name,
        severity,
        delayMin,
      });
    }
  }

  // Also detect active National Highway bridge/toll chokepoints for intercity Bangladesh routes
  const activeHwyCps = evaluateHighwayChokepoints(minutesOfDay);
  for (const hcp of activeHwyCps) {
    let minDist = Infinity;
    for (let i = 0; i < route.path.length; i += step) {
      const d = haversineApproxKm(route.path[i], hcp.coords);
      if (d < minDist) minDist = d;
      if (minDist <= 1.2) break;
    }
    if (minDist <= Math.max(2.5, hcp.radiusKm * 0.9)) {
      const severity: 'HIGH' | 'MODERATE' = hcp.intensity >= 0.65 ? 'HIGH' : 'MODERATE';
      const delayMin = Math.max(6, Math.round(14 * hcp.intensity));
      warnings.push({
        id: hcp.id,
        name: `${hcp.name} (${hcp.highwayCode})`,
        severity,
        delayMin,
      });
    }
  }

  warnings.sort((a, b) => b.delayMin - a.delayMin);
  return warnings.slice(0, 3);
}

/**
 * Split route into contiguous congestion-colored sub-segments for glowing deck.gl PathLayer rendering.
 */
export function buildCongestionRouteSegments(
  route: SimulatedTripRoute,
  minutesOfDay: number
): TripCongestionSegment[] {
  const segments: TripCongestionSegment[] = [];
  const pts = route.path;
  if (pts.length < 2) return segments;

  const chunkSize = Math.max(2, Math.floor(pts.length / 36));
  for (let i = 0; i < pts.length - 1; i += chunkSize) {
    const endIdx = Math.min(pts.length - 1, i + chunkSize);
    const subPath = pts.slice(i, endIdx + 1);
    const mid = subPath[subPath.length >> 1];
    const { localCongestion } = estimateRoadSpeedAtPointKmh(mid, minutesOfDay);
    segments.push({
      path: subPath,
      congestion: localCongestion,
    });
  }
  return segments;
}

/**
 * Color for a congestion route ribbon segment (crisp cyan -> amber -> crimson).
 */
export function getRouteRibbonColor(
  congestion: number,
  mode: VisualMode
): [number, number, number, number] {
  const isDay = mode === 'daylight';
  if (congestion >= 0.76) {
    return isDay ? [220, 38, 38, 235] : [248, 113, 113, 240];
  }
  if (congestion >= 0.45) {
    return isDay ? [217, 119, 6, 230] : [251, 191, 36, 235];
  }
  return isDay ? [2, 132, 199, 230] : [56, 189, 248, 240];
}

/**
 * Evaluate full live telemetry for an active simulated trip at `progress` [0..1] and `minutesOfDay`.
 */
export function evaluateLiveTripTelemetry(
  route: SimulatedTripRoute,
  minutesOfDay: number,
  progressRaw: number
): TripLiveTelemetry {
  const progress = Math.max(0, Math.min(1, progressRaw));
  const totalMeasuredKm = Math.max(
    0.05,
    route.cumulativeKm[route.cumulativeKm.length - 1]
  );
  const sampled = samplePolyline(
    route.path,
    route.cumulativeKm,
    totalMeasuredKm,
    progress
  );
  const { speedKmh } = estimateRoadSpeedAtPointKmh(sampled.position, minutesOfDay);

  const expectedEtaMin = computeRouteEtaMinutes(route, minutesOfDay);
  const rushHourEtaMin = computeRouteEtaMinutes(route, RUSH_HOUR_MINUTES);
  const nightEtaMin = computeRouteEtaMinutes(route, NIGHT_FREE_FLOW_MINUTES);
  const remainingMin = Math.max(1, Math.round(expectedEtaMin * (1 - progress)));
  const bottlenecks = detectRouteBottlenecks(route, minutesOfDay);

  return {
    routeId: route.id,
    fromLabel: route.from.label,
    toLabel: route.to.label,
    distanceKm: route.distanceKm,
    progress,
    position: sampled.position,
    bearing: sampled.bearing,
    expectedEtaMin,
    remainingMin,
    liveSpeedKmh: speedKmh,
    rushHourEtaMin,
    nightEtaMin,
    bottlenecks,
    source: route.source,
  };
}

/**
 * Extract a short trailing luminous ribbon behind the simulated 3D car / cylinder beacon.
 */
export function extractTripVehicleWake(
  route: SimulatedTripRoute,
  progress: number,
  wakeFraction = 0.055
): LngLat[] {
  const totalMeasuredKm = Math.max(
    0.05,
    route.cumulativeKm[route.cumulativeKm.length - 1]
  );
  const startF = Math.max(0, progress - wakeFraction);
  const samples = 12;
  const wake: LngLat[] = [];
  for (let i = 0; i <= samples; i++) {
    const f = startF + ((progress - startF) * i) / samples;
    const { position } = samplePolyline(route.path, route.cumulativeKm, totalMeasuredKm, f);
    wake.push(position);
  }
  return wake;
}

/**
 * Format duration in minutes into crisp tabular "42 min" or "1h 28m".
 */
export function formatDurationMinutes(minutes: number): string {
  const m = Math.max(1, Math.round(minutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem === 0 ? `${h}h` : `${h}h ${rem}m`;
}
