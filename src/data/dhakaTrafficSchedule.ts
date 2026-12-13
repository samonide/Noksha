import type { CongestionStatus, LngLat, VisualMode } from '../types/simulation';

export interface HourlyTrafficSlot {
  hour: number;
  periodLabel: string;
  avgSpeedKmh: number;
  /** 0.0 (free flow) to 1.0 (peak Dhaka gridlock) */
  congestionFactor: number;
  /** Relative vehicle stream density 0.2 to 1.0 */
  densityFactor: number;
}

export interface DhakaChokepoint {
  id: string;
  name: string;
  coords: LngLat;
  /** Hard evaluation cutoff radius in km */
  radiusKm: number;
  /** Gaussian sigma (std dev) in km controlling tight thermal concentration */
  sigmaKm: number;
  peakSeverity: number;
  activeWindows: [number, number][];
}

export interface ActiveDhakaHotzoneGlow {
  id: string;
  name: string;
  coords: LngLat;
  radiusKm: number;
  intensity: number;
}

/**
 * Explicit, inspectable 24-hour Dhaka expected traffic & average speed schedule (00:00–23:00 BST).
 * Grounded in real Dhaka arterial speeds:
 * - 00:00–05:00 Late Night Free-Flow: 34–40 km/h
 * - 06:00–07:00 Early Commute: 24–30 km/h
 * - 07:30–10:30 Morning Gridlock Peak: 7–11 km/h
 * - 11:00–14:30 Midday & School Rush: 13–17 km/h
 * - 15:00–16:30 Pre-Peak Buildup: 15–19 km/h
 * - 17:00–20:30 Evening Gridlock Peak: 6–10 km/h
 * - 21:00–23:30 Night Relief: 22–32 km/h
 */
export const HOURLY_DHAKA_SCHEDULE: HourlyTrafficSlot[] = [
  { hour: 0, periodLabel: 'Late Night Free-Flow', avgSpeedKmh: 36, congestionFactor: 0.14, densityFactor: 0.24 },
  { hour: 1, periodLabel: 'Late Night Free-Flow', avgSpeedKmh: 38, congestionFactor: 0.10, densityFactor: 0.20 },
  { hour: 2, periodLabel: 'Late Night Free-Flow', avgSpeedKmh: 40, congestionFactor: 0.08, densityFactor: 0.18 },
  { hour: 3, periodLabel: 'Late Night Free-Flow', avgSpeedKmh: 40, congestionFactor: 0.08, densityFactor: 0.18 },
  { hour: 4, periodLabel: 'Late Night Free-Flow', avgSpeedKmh: 39, congestionFactor: 0.10, densityFactor: 0.22 },
  { hour: 5, periodLabel: 'Late Night Free-Flow', avgSpeedKmh: 34, congestionFactor: 0.18, densityFactor: 0.30 },
  { hour: 6, periodLabel: 'Early Commute', avgSpeedKmh: 30, congestionFactor: 0.30, densityFactor: 0.46 },
  { hour: 7, periodLabel: 'Early Commute', avgSpeedKmh: 24, congestionFactor: 0.50, densityFactor: 0.66 },
  { hour: 8, periodLabel: 'Morning Gridlock Peak', avgSpeedKmh: 10, congestionFactor: 0.86, densityFactor: 0.92 },
  { hour: 9, periodLabel: 'Morning Gridlock Peak', avgSpeedKmh: 7.5, congestionFactor: 0.94, densityFactor: 0.98 },
  { hour: 10, periodLabel: 'Morning Gridlock Peak', avgSpeedKmh: 9.5, congestionFactor: 0.88, densityFactor: 0.92 },
  { hour: 11, periodLabel: 'Midday & School Rush', avgSpeedKmh: 14, congestionFactor: 0.68, densityFactor: 0.78 },
  { hour: 12, periodLabel: 'Midday & School Rush', avgSpeedKmh: 15.5, congestionFactor: 0.62, densityFactor: 0.74 },
  { hour: 13, periodLabel: 'Midday & School Rush', avgSpeedKmh: 16.5, congestionFactor: 0.58, densityFactor: 0.72 },
  { hour: 14, periodLabel: 'Midday & School Rush', avgSpeedKmh: 13.5, congestionFactor: 0.70, densityFactor: 0.80 },
  { hour: 15, periodLabel: 'Pre-Peak Buildup', avgSpeedKmh: 18, congestionFactor: 0.56, densityFactor: 0.72 },
  { hour: 16, periodLabel: 'Pre-Peak Buildup', avgSpeedKmh: 15.5, congestionFactor: 0.66, densityFactor: 0.80 },
  { hour: 17, periodLabel: 'Evening Gridlock Peak', avgSpeedKmh: 9, congestionFactor: 0.90, densityFactor: 0.95 },
  { hour: 18, periodLabel: 'Evening Gridlock Peak', avgSpeedKmh: 6.5, congestionFactor: 0.98, densityFactor: 1.00 },
  { hour: 19, periodLabel: 'Evening Gridlock Peak', avgSpeedKmh: 7, congestionFactor: 0.96, densityFactor: 0.98 },
  { hour: 20, periodLabel: 'Evening Gridlock Peak', avgSpeedKmh: 10, congestionFactor: 0.84, densityFactor: 0.90 },
  { hour: 21, periodLabel: 'Night Relief', avgSpeedKmh: 22, congestionFactor: 0.46, densityFactor: 0.62 },
  { hour: 22, periodLabel: 'Night Relief', avgSpeedKmh: 28, congestionFactor: 0.30, densityFactor: 0.44 },
  { hour: 23, periodLabel: 'Night Relief', avgSpeedKmh: 32, congestionFactor: 0.20, densityFactor: 0.32 },
];

/**
 * Real-world Dhaka gridlock hotzones used for Gaussian proximity congestion weighting,
 * localized thermal glow clusters, and route bottleneck warnings:
 * Mirpur 10 Circle, Farmgate & Bijoy Sarani, Mohakhali–Banani–Airport Rd, Gulshan 1 & 2,
 * Karwan Bazar–Shahbagh, Motijheel–Paltan, Mogbazar–Malibagh–Rampura,
 * Mirpur Rd (Dhanmondi 27–Science Lab–New Market), Jatrabari–Sayedabad, and Gabtoli–Technical.
 */
export const DHAKA_CHOKEPOINTS: DhakaChokepoint[] = [
  {
    id: 'cp-mirpur-10',
    name: 'Mirpur 10 Circle',
    coords: [90.3688, 23.8071],
    radiusKm: 1.55,
    sigmaKm: 0.78,
    peakSeverity: 0.97,
    activeWindows: [[7.5, 10.75], [13, 14.75], [16.5, 20.75]],
  },
  {
    id: 'cp-farmgate',
    name: 'Farmgate & Bijoy Sarani',
    coords: [90.3894, 23.7598],
    radiusKm: 1.55,
    sigmaKm: 0.80,
    peakSeverity: 1.0,
    activeWindows: [[7.5, 10.75], [16.5, 20.75]],
  },
  {
    id: 'cp-bijoy-sarani',
    name: 'Bijoy Sarani Signal',
    coords: [90.3887, 23.7666],
    radiusKm: 1.3,
    sigmaKm: 0.68,
    peakSeverity: 0.96,
    activeWindows: [[7.5, 10.5], [16.5, 20.5]],
  },
  {
    id: 'cp-mohakhali',
    name: 'Mohakhali – Banani – Airport Rd',
    coords: [90.4024, 23.7848],
    radiusKm: 1.75,
    sigmaKm: 0.92,
    peakSeverity: 0.98,
    activeWindows: [[7.5, 10.75], [16.5, 20.75]],
  },
  {
    id: 'cp-airport-kuril',
    name: 'Airport Rd / Kuril Interchange',
    coords: [90.4115, 23.8295],
    radiusKm: 1.7,
    sigmaKm: 0.88,
    peakSeverity: 0.93,
    activeWindows: [[7.5, 10.5], [16.5, 20.75]],
  },
  {
    id: 'cp-gulshan-1',
    name: 'Gulshan 1 & 2',
    coords: [90.4165, 23.7825],
    radiusKm: 1.45,
    sigmaKm: 0.74,
    peakSeverity: 0.94,
    activeWindows: [[7.75, 10.75], [16.5, 20.75]],
  },
  {
    id: 'cp-gulshan-2',
    name: 'Gulshan 2 Circle',
    coords: [90.4143, 23.7946],
    radiusKm: 1.35,
    sigmaKm: 0.68,
    peakSeverity: 0.92,
    activeWindows: [[8, 10.75], [16.75, 20.75]],
  },
  {
    id: 'cp-karwan-shahbagh',
    name: 'Karwan Bazar – Shahbagh',
    coords: [90.3944, 23.7458],
    radiusKm: 1.5,
    sigmaKm: 0.78,
    peakSeverity: 0.96,
    activeWindows: [[7.5, 10.75], [16.5, 20.5]],
  },
  {
    id: 'cp-motijheel',
    name: 'Motijheel – Paltan',
    coords: [90.4148, 23.7292],
    radiusKm: 1.6,
    sigmaKm: 0.82,
    peakSeverity: 0.97,
    activeWindows: [[7.75, 11.0], [16.5, 20.5]],
  },
  {
    id: 'cp-mogbazar-malibagh',
    name: 'Mogbazar – Malibagh – Rampura',
    coords: [90.4112, 23.7518],
    radiusKm: 1.65,
    sigmaKm: 0.86,
    peakSeverity: 0.95,
    activeWindows: [[7.5, 10.75], [16.5, 20.75]],
  },
  {
    id: 'cp-rampura',
    name: 'Rampura Bridge & Badda Link',
    coords: [90.4222, 23.7646],
    radiusKm: 1.35,
    sigmaKm: 0.70,
    peakSeverity: 0.91,
    activeWindows: [[7.5, 10.5], [16.5, 20.75]],
  },
  {
    id: 'cp-dhanmondi-27',
    name: 'Mirpur Rd (Dhanmondi 27 – Science Lab)',
    coords: [90.3772, 23.7492],
    radiusKm: 1.5,
    sigmaKm: 0.78,
    peakSeverity: 0.94,
    activeWindows: [[7.5, 10.5], [12.5, 14.5], [16.5, 20.5]],
  },
  {
    id: 'cp-new-market',
    name: 'Science Lab – New Market',
    coords: [90.3835, 23.7365],
    radiusKm: 1.4,
    sigmaKm: 0.72,
    peakSeverity: 0.95,
    activeWindows: [[11, 15], [16.5, 20.75]],
  },
  {
    id: 'cp-jatrabari',
    name: 'Jatrabari – Sayedabad',
    coords: [90.4328, 23.7118],
    radiusKm: 1.7,
    sigmaKm: 0.88,
    peakSeverity: 0.95,
    activeWindows: [[7.5, 10.75], [16.5, 21.0]],
  },
  {
    id: 'cp-gabtoli-technical',
    name: 'Gabtoli – Technical',
    coords: [90.3496, 23.7824],
    radiusKm: 1.65,
    sigmaKm: 0.84,
    peakSeverity: 0.93,
    activeWindows: [[7.5, 10.75], [16.5, 20.75]],
  },
];

export interface EvaluatedDhakaTraffic {
  avgSpeedKmh: number;
  congestionFactor: number;
  densityFactor: number;
  status: CongestionStatus;
  periodLabel: string;
  speedMultiplier: number;
  activeVehicles: number;
}

function normalizeDayMinutes(minutes: number): number {
  const m = minutes % 1440;
  return m < 0 ? m + 1440 : m;
}

/**
 * Smoothly evaluate the 24-hour Dhaka expected traffic curve at any minute [0..1440).
 */
export function evaluateDhakaTrafficAtMinute(
  minutesOfDay: number
): EvaluatedDhakaTraffic {
  const norm = normalizeDayMinutes(minutesOfDay);
  const hourFloat = norm / 60;
  const h0 = Math.floor(hourFloat) % 24;
  const h1 = (h0 + 1) % 24;
  const frac = hourFloat - Math.floor(hourFloat);
  // Smooth cosine interpolation avoids jagged jumps across hour boundaries
  const smoothT = (1 - Math.cos(frac * Math.PI)) * 0.5;

  const s0 = HOURLY_DHAKA_SCHEDULE[h0];
  const s1 = HOURLY_DHAKA_SCHEDULE[h1];

  const avgSpeedKmh = Number(
    (s0.avgSpeedKmh + (s1.avgSpeedKmh - s0.avgSpeedKmh) * smoothT).toFixed(1)
  );
  const congestionFactor = Number(
    (
      s0.congestionFactor +
      (s1.congestionFactor - s0.congestionFactor) * smoothT
    ).toFixed(3)
  );
  const densityFactor = Number(
    (
      s0.densityFactor +
      (s1.densityFactor - s0.densityFactor) * smoothT
    ).toFixed(3)
  );

  let status: CongestionStatus = 'FLOWING';
  if (congestionFactor >= 0.78) {
    status = 'GRIDLOCK';
  } else if (congestionFactor >= 0.44) {
    status = 'HEAVY';
  }

  // Relative motion multiplier compared to 40 km/h free-flow
  const speedMultiplier = Number(
    Math.max(0.18, Math.min(1.05, avgSpeedKmh / 38)).toFixed(3)
  );
  const activeVehicles = Math.round(260 + densityFactor * 940);

  return {
    avgSpeedKmh,
    congestionFactor,
    densityFactor,
    status,
    periodLabel: frac < 0.5 ? s0.periodLabel : s1.periodLabel,
    speedMultiplier,
    activeVehicles,
  };
}

const DEG_TO_RAD = Math.PI / 180;

function fastDistKm(a: LngLat, b: LngLat): number {
  const meanLat = ((a[1] + b[1]) * 0.5) * DEG_TO_RAD;
  const dx = (b[0] - a[0]) * Math.cos(meanLat) * 111.32;
  const dy = (b[1] - a[1]) * 110.574;
  return Math.hypot(dx, dy);
}

/**
 * Smooth rush-hour intensity [0..1] peaking during Dhaka's official rush windows
 * (07:30–10:30 & 16:30–20:30 BST) with a gentle 30-min shoulder ramp.
 */
export function getRushHourIntensity(minutesOfDay: number): number {
  const hour = normalizeDayMinutes(minutesOfDay) / 60;
  const evalWindow = (start: number, end: number) => {
    const ramp = 0.45;
    if (hour >= start && hour <= end) return 1.0;
    if (hour > start - ramp && hour < start) return (hour - (start - ramp)) / ramp;
    if (hour > end && hour < end + ramp) return (end + ramp - hour) / ramp;
    return 0;
  };
  return Math.max(evalWindow(7.5, 10.5), evalWindow(16.5, 20.5));
}

/**
 * Pure spatial Gaussian proximity [0..1] to Dhaka's real gridlock hotzones (time-independent).
 * Used when building road traffic streams to give hotzone arteries slow dense clustering
 * vs crisp fast-gliding streaks outside hotzones.
 */
export function getPeakHotzoneProximity(coord: LngLat): number {
  let maxGauss = 0;
  for (const cp of DHAKA_CHOKEPOINTS) {
    const dist = fastDistKm(coord, cp.coords);
    if (dist > cp.radiusKm * 1.35) continue;
    const g = Math.exp(-(dist * dist) / (2 * cp.sigmaKm * cp.sigmaKm)) * cp.peakSeverity;
    if (g > maxGauss) maxGauss = g;
  }
  return Number(Math.min(1, maxGauss).toFixed(3));
}

/**
 * Time-aware Gaussian hotzone weight [0..1] at a specific coordinate & BST minute.
 * Returns high values (0.65–1.0) inside active Dhaka hotzones during rush hours,
 * and drops sharply toward 0 outside hotzones or during off-peak hours.
 */
export function getHotzoneGaussianWeight(
  coord: LngLat,
  minutesOfDay: number
): { weight: number; rushIntensity: number; nearestName: string | null } {
  const hour = normalizeDayMinutes(minutesOfDay) / 60;
  const rushIntensity = getRushHourIntensity(minutesOfDay);
  const base = evaluateDhakaTrafficAtMinute(minutesOfDay);

  // Off-peak midday still gets subtle localized hotspots (35%), night drops to ~0
  const timeGate = Math.max(rushIntensity, Math.max(0, (base.congestionFactor - 0.35) * 0.55));
  if (timeGate <= 0.02) {
    return { weight: 0, rushIntensity, nearestName: null };
  }

  let bestWeight = 0;
  let nearestName: string | null = null;

  for (const cp of DHAKA_CHOKEPOINTS) {
    const dist = fastDistKm(coord, cp.coords);
    if (dist > cp.radiusKm * 1.45) continue;

    // Soft window check (includes 0.4h smooth fade on window edges)
    let windowFactor = 0;
    for (const [start, end] of cp.activeWindows) {
      if (hour >= start && hour <= end) {
        windowFactor = 1.0;
        break;
      } else if (hour > start - 0.45 && hour < start) {
        windowFactor = Math.max(windowFactor, (hour - (start - 0.45)) / 0.45);
      } else if (hour > end && hour < end + 0.45) {
        windowFactor = Math.max(windowFactor, (end + 0.45 - hour) / 0.45);
      }
    }
    if (windowFactor <= 0.01) continue;

    const gauss = Math.exp(-(dist * dist) / (2 * cp.sigmaKm * cp.sigmaKm));
    const w = gauss * cp.peakSeverity * windowFactor * timeGate;
    if (w > bestWeight) {
      bestWeight = w;
      nearestName = cp.name;
    }
  }

  return {
    weight: Number(Math.min(1, bestWeight).toFixed(3)),
    rushIntensity,
    nearestName,
  };
}

/**
 * Active localized rush-hour heat glow clusters over Dhaka's major chokepoints.
 * Completely inactive off-peak so dark negative space dominates outside rush hours.
 */
export function getActiveDhakaHotzoneGlows(
  minutesOfDay: number
): ActiveDhakaHotzoneGlow[] {
  const rushIntensity = getRushHourIntensity(minutesOfDay);
  if (rushIntensity <= 0.12) return [];

  const hour = normalizeDayMinutes(minutesOfDay) / 60;
  const active: ActiveDhakaHotzoneGlow[] = [];

  // Deduplicate closely spaced sub-nodes for clean thermal halos
  const primaryGlowIds = new Set([
    'cp-mirpur-10',
    'cp-farmgate',
    'cp-mohakhali',
    'cp-airport-kuril',
    'cp-gulshan-1',
    'cp-karwan-shahbagh',
    'cp-motijheel',
    'cp-mogbazar-malibagh',
    'cp-dhanmondi-27',
    'cp-jatrabari',
    'cp-gabtoli-technical',
  ]);

  for (const cp of DHAKA_CHOKEPOINTS) {
    if (!primaryGlowIds.has(cp.id)) continue;
    const inWin = cp.activeWindows.some(([s, e]) => hour >= s - 0.35 && hour <= e + 0.35);
    if (!inWin) continue;
    active.push({
      id: cp.id,
      name: cp.name,
      coords: cp.coords,
      radiusKm: cp.sigmaKm * 1.12,
      intensity: Number((cp.peakSeverity * rushIntensity).toFixed(3)),
    });
  }

  return active;
}

/**
 * Compute localized congestion severity [0..1] at a specific [lng, lat] and BST minute
 * using Gaussian proximity to Dhaka's real hotzones.
 * Inside active hotzones during rush hour -> 0.80–1.0 (blazing crimson/vermilion).
 * Outside hotzones -> dramatically cooler (0.15–0.44) so dark contrast & golden streaks pop!
 */
export function getLocalCongestionAtCoord(
  coord: LngLat,
  minutesOfDay: number,
  roadClass: 'motorway' | 'trunk' | 'primary' | 'secondary' | 'tertiary' = 'primary'
): number {
  const base = evaluateDhakaTrafficAtMinute(minutesOfDay);
  const { weight: hotzoneWeight } = getHotzoneGaussianWeight(coord, minutesOfDay);

  // Ambient arterial baseline stays intentionally restrained outside hotzones (~42% of citywide peak)
  // while Gaussian hotzone weight drives true crimson gridlock strictly around real chokepoints!
  const ambientFactor = base.congestionFactor * 0.42;
  const hotzoneBoost = hotzoneWeight * (0.58 + base.congestionFactor * 0.22);

  const classAdjust =
    roadClass === 'motorway'
      ? -0.10
      : roadClass === 'trunk'
      ? -0.02
      : roadClass === 'secondary'
      ? -0.04
      : 0;

  return Number(
    Math.max(0.06, Math.min(1, ambientFactor + hotzoneBoost + classAdjust)).toFixed(3)
  );
}

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * Math.max(0, Math.min(1, t)));
}

function lerpRgb(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number
): [number, number, number] {
  return [
    lerpChannel(c1[0], c2[0], t),
    lerpChannel(c1[1], c2[1], t),
    lerpChannel(c1[2], c2[2], t),
  ];
}

/**
 * High-contrast thermal aerial traffic color & alpha palette:
 * - Inside rush-hour hotzones: dense blazing crimson (#EF4444) / vermilion (#FB923C)
 * - Outside hotzones & off-peak: dark subtle road sheen + crisp warm-white/gold headlight streaks (#FEF3C7 / #FBBF24)
 */
export function getAerialTrafficColors(
  localCongestion: number,
  mode: VisualMode,
  hotzoneWeight = 0
): {
  taillight: [number, number, number];
  headlight: [number, number, number];
  roadGlowAlpha: number;
} {
  const isDay = mode === 'daylight';

  // High-contrast palette: crisp amber-gold outside hotzones -> vermilion (#FB923C) -> crimson (#EF4444) inside hotzones
  const warmGoldCol: [number, number, number] = isDay ? [180, 83, 9] : [245, 158, 11];
  const vermilionCol: [number, number, number] = isDay ? [234, 88, 12] : [251, 146, 60];
  const crimsonCol: [number, number, number] = isDay ? [185, 28, 28] : [239, 68, 68];

  const thermalScore = Math.max(0, Math.min(1, hotzoneWeight * 0.72 + localCongestion * 0.42));

  const taillight =
    thermalScore < 0.46
      ? lerpRgb(warmGoldCol, vermilionCol, thermalScore / 0.46)
      : lerpRgb(vermilionCol, crimsonCol, (thermalScore - 0.46) / 0.54);

  // Crisp warm-white #FFF8E7 micro-headlights that bloom additively in dark modes
  const headlight: [number, number, number] = isDay
    ? thermalScore >= 0.65
      ? [185, 28, 28]
      : [146, 64, 14]
    : thermalScore >= 0.78
    ? [255, 232, 196]
    : [255, 248, 231];

  // Static road veins strictly stay hairline & dark (0.12–0.26 opacity = alpha 30..66)
  // so additive moving vehicle micro-streaks carry 100% of the cinematic luminosity!
  const baseWhisperAlpha = isDay ? 20 : 18;
  const hotzonePeakAlpha = isDay ? 68 : 66;
  const roadGlowAlpha = Math.round(
    baseWhisperAlpha +
      Math.pow(Math.max(0, hotzoneWeight), 1.25) * (hotzonePeakAlpha - baseWhisperAlpha)
  );

  return { taillight, headlight, roadGlowAlpha };
}

/**
 * Generate clean SVG polyline path coordinates for the 24-Hour Congestion Sparkline.
 */
export function buildCongestionSparklinePath(
  width: number,
  height: number,
  paddingY = 2
): { linePath: string; areaPath: string } {
  const innerH = Math.max(2, height - paddingY * 2);
  const pts: [number, number][] = [];

  // Sample every 30 minutes (49 points from 00:00 to 24:00)
  for (let i = 0; i <= 48; i++) {
    const minutes = i * 30;
    const { congestionFactor } = evaluateDhakaTrafficAtMinute(minutes % 1440);
    const x = (i / 48) * width;
    const y = paddingY + (1 - congestionFactor) * innerH;
    pts.push([Number(x.toFixed(1)), Number(y.toFixed(1))]);
  }

  const linePath = pts
    .map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'}${x},${y}`)
    .join(' ');
  const areaPath = `${linePath} L${width},${height} L0,${height} Z`;
  return { linePath, areaPath };
}
