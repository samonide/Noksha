import { estimateActiveHighwayFlowCount } from '../data/bangladeshHighways';
import { evaluateDhakaTrafficAtMinute } from '../data/dhakaTrafficSchedule';
import type {
  CongestionProfile,
  LngLat,
  TelemetrySnapshot,
  VisualMode,
} from '../types/simulation';
import { evaluateDmtclMrtService } from './mrtSchedule';
import { evaluateLiveBangladeshRailways } from './railwaySchedule';

export const MINUTES_PER_DAY = 1440;

/** Loop period for deck.gl TripsLayer timestamps (in virtual seconds) */
export const TRAFFIC_LOOP_PERIOD = 240;

const DEG_TO_RAD = Math.PI / 180;

/**
 * Compute approximate equirectangular distance in kilometers between two [lng, lat] points.
 */
export function haversineApproxKm(a: LngLat, b: LngLat): number {
  const meanLat = ((a[1] + b[1]) * 0.5) * DEG_TO_RAD;
  const dx = (b[0] - a[0]) * Math.cos(meanLat) * 111.32;
  const dy = (b[1] - a[1]) * 110.574;
  return Math.hypot(dx, dy);
}

/**
 * Compute cumulative km array and total km length along a polyline.
 */
export function measurePolyline(path: LngLat[]): {
  cumulativeKm: number[];
  totalKm: number;
} {
  const cumulativeKm: number[] = [0];
  let totalKm = 0;
  for (let i = 1; i < path.length; i++) {
    totalKm += haversineApproxKm(path[i - 1], path[i]);
    cumulativeKm.push(totalKm);
  }
  return { cumulativeKm, totalKm: Math.max(totalKm, 0.0001) };
}

/**
 * Compute bearing in degrees [0..360) from point A to point B (clockwise from North).
 */
export function computeBearing(a: LngLat, b: LngLat): number {
  const meanLat = ((a[1] + b[1]) * 0.5) * DEG_TO_RAD;
  const dx = (b[0] - a[0]) * Math.cos(meanLat);
  const dy = b[1] - a[1];
  const angle = (Math.atan2(dx, dy) * 180) / Math.PI;
  return (angle + 360) % 360;
}

/**
 * Interpolate [lng, lat] and bearing at normalized progress t in [0, 1].
 */
export function samplePolyline(
  path: LngLat[],
  cumulativeKm: number[],
  totalKm: number,
  tRaw: number
): { position: LngLat; bearing: number } {
  const t = Math.max(0, Math.min(1, tRaw));
  const targetKm = t * totalKm;

  let lo = 0;
  let hi = cumulativeKm.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (cumulativeKm[mid] <= targetKm) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const segStartKm = cumulativeKm[lo];
  const segEndKm = cumulativeKm[hi];
  const segLen = Math.max(segEndKm - segStartKm, 1e-6);
  const localT = Math.max(0, Math.min(1, (targetKm - segStartKm) / segLen));

  const p0 = path[lo];
  const p1 = path[hi];
  const lng = p0[0] + (p1[0] - p0[0]) * localT;
  const lat = p0[1] + (p1[1] - p0[1]) * localT;

  return {
    position: [lng, lat],
    bearing: computeBearing(p0, p1),
  };
}

/**
 * Normalize simulated minutes into [0, 1440).
 */
export function normalizeMinutes(minutes: number): number {
  const mod = minutes % MINUTES_PER_DAY;
  return mod < 0 ? mod + MINUTES_PER_DAY : mod;
}

/**
 * Format simulated minutes of day into tabular "HH:MM BST".
 */
export function formatBstTime(minutesOfDay: number): string {
  const norm = normalizeMinutes(minutesOfDay);
  const totalWholeMin = Math.floor(norm);
  const hh = Math.floor(totalWholeMin / 60)
    .toString()
    .padStart(2, '0');
  const mm = (totalWholeMin % 60).toString().padStart(2, '0');
  return `${hh}:${mm} BST`;
}

/**
 * Dynamic 24-Hour Congestion Physics backed by the explicit real Dhaka schedule
 * (`src/data/dhakaTrafficSchedule.ts`).
 */
export function getCongestionProfile(minutesOfDay: number): CongestionProfile {
  const evaluated = evaluateDhakaTrafficAtMinute(minutesOfDay);
  const trailWidthMultiplier = Number(
    (0.88 + evaluated.congestionFactor * 0.65).toFixed(3)
  );

  return {
    factor: evaluated.congestionFactor,
    status: evaluated.status,
    avgSpeedKmh: evaluated.avgSpeedKmh,
    periodLabel: evaluated.periodLabel,
    densityFactor: evaluated.densityFactor,
    speedMultiplier: evaluated.speedMultiplier,
    trailWidthMultiplier,
    activeVehicles: evaluated.activeVehicles,
  };
}

/**
 * Wave 1 Visual Mode palette for Dhaka MRT-6, Bangladesh Mask, and 3D Buildings.
 */
export function getModePalette(mode: VisualMode) {
  if (mode === 'daylight') {
    return {
      mrtTrack: [2, 132, 199, 175] as [number, number, number, number],
      mrtTrainBody: [2, 132, 199, 255] as [number, number, number, number],
      mrtTrainCore: [224, 242, 254, 255] as [number, number, number, number],
      mrtTailRgb: [14, 165, 233] as [number, number, number],
      mrtStationRing: [3, 105, 161, 225] as [number, number, number, number],
      maskFill: '#E5E9EF',
      maskOpacity: 0.92,
      borderLine: 'rgba(15, 23, 42, 0.30)',
      buildingBase: '#CBD5E1',
      buildingMid: '#E2E8F0',
      buildingTop: '#F8FAFC',
    };
  }
  if (mode === 'blueprint') {
    return {
      mrtTrack: [56, 189, 248, 175] as [number, number, number, number],
      mrtTrainBody: [56, 189, 248, 255] as [number, number, number, number],
      mrtTrainCore: [240, 249, 255, 255] as [number, number, number, number],
      mrtTailRgb: [56, 189, 248] as [number, number, number],
      mrtStationRing: [125, 211, 252, 230] as [number, number, number, number],
      maskFill: '#0D1522',
      maskOpacity: 0.93,
      borderLine: 'rgba(56, 189, 248, 0.42)',
      buildingBase: '#132033',
      buildingMid: '#243A59',
      buildingTop: '#4A6C96',
    };
  }
  // Obsidian Night — deep charcoal base to moonlit slate/steel rooftops
  return {
    mrtTrack: [56, 189, 248, 180] as [number, number, number, number],
    mrtTrainBody: [56, 189, 248, 255] as [number, number, number, number],
    mrtTrainCore: [240, 249, 255, 255] as [number, number, number, number],
    mrtTailRgb: [56, 189, 248] as [number, number, number],
    mrtStationRing: [56, 189, 248, 235] as [number, number, number, number],
    maskFill: '#050608',
    maskOpacity: 0.94,
    borderLine: 'rgba(56, 189, 248, 0.42)',
    buildingBase: '#101521',
    buildingMid: '#2A354D',
    buildingTop: '#3E4E6E',
  };
}

/**
 * Compute dynamic Bangladesh HUD telemetry snapshot for the active BST minute & day of week.
 */
export function computeTelemetrySnapshot(
  minutesOfDay: number,
  dayOfWeek: number
): TelemetrySnapshot {
  const congestion = getCongestionProfile(minutesOfDay);
  const mrt = evaluateDmtclMrtService(minutesOfDay, dayOfWeek);
  const bdRail = evaluateLiveBangladeshRailways(minutesOfDay, dayOfWeek);
  const highwayFlowCount = estimateActiveHighwayFlowCount(minutesOfDay);

  return {
    mrtCount: mrt.trains.length,
    mrtBanner: mrt.statusBanner,
    mrtInService: mrt.inService,
    bdRailCount: bdRail.length,
    highwayFlowCount,
    vehicleCount: congestion.activeVehicles,
    congestion,
  };
}
