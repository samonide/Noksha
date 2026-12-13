import {
  MRT_ELEVATION_METERS,
  MRT_LINE_6_PATH,
  MRT_LINE_6_STATIONS,
} from '../data/bangladeshNetwork';
import type {
  LiveMrtTrainRibbon,
  LngLatZ,
  MrtServiceSnapshot,
  MrtTailSegment,
} from '../types/simulation';
import { measurePolyline, normalizeMinutes, samplePolyline } from './simulation';

export const MRT_ONE_WAY_MINUTES = 38;
export const MRT_STATION_DWELL_SECONDS = 20;

const DAY_NAMES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;

export interface LiveBstClock {
  /** Continuous minutes of day in Bangladesh Standard Time [0..1440) */
  minutesOfDay: number;
  /** 0 = Sunday .. 5 = Friday .. 6 = Saturday */
  dayOfWeek: number;
  dayShort: string;
}

/**
 * Compute real-time Bangladesh Standard Time (UTC+6, no DST) directly from the current system clock.
 */
export function getCurrentBstClock(nowDate: Date = new Date()): LiveBstClock {
  // Bangladesh Standard Time is fixed UTC+6 (no daylight saving)
  const bstMs = nowDate.getTime() + 6 * 3600 * 1000;
  const bst = new Date(bstMs);
  const hours = bst.getUTCHours();
  const mins = bst.getUTCMinutes();
  const secs = bst.getUTCSeconds();
  const dayOfWeek = bst.getUTCDay();

  return {
    minutesOfDay: hours * 60 + mins + secs / 60,
    dayOfWeek,
    dayShort: DAY_NAMES[dayOfWeek],
  };
}

export function getBstDayShort(dayOfWeek: number): string {
  return DAY_NAMES[((dayOfWeek % 7) + 7) % 7];
}

/**
 * Verified DMTCL headway (minutes between consecutive departures) by BST time of day.
 * - Peak: 08:11–10:35 & 16:25–19:40 -> 5.5 min (5–6 min)
 * - Midday / Evening: 10:35–16:25 & 19:40–21:00 -> 9 min (8–10 min)
 * - Early / Late: 06:30–08:11 & 21:00–22:30 -> 16 min (15–20 min)
 */
export function getDmtclHeadwayMinutes(minutesOfDay: number, isFriday: boolean): number {
  const m = normalizeMinutes(minutesOfDay);
  if (isFriday) {
    // Friday afternoon/evening service starts 15:00
    if (m >= 16 * 60 + 25 && m <= 19 * 60 + 40) return 6;
    if (m >= 15 * 60 && m < 21 * 60) return 9;
    return 16;
  }
  const inMorningPeak = m >= 8 * 60 + 11 && m <= 10 * 60 + 35;
  const inEveningPeak = m >= 16 * 60 + 25 && m <= 19 * 60 + 40;
  if (inMorningPeak || inEveningPeak) return 5.5;
  if ((m > 10 * 60 + 35 && m < 16 * 60 + 25) || (m > 19 * 60 + 40 && m <= 21 * 60)) {
    return 9;
  }
  return 16;
}

/**
 * Generate deterministic official DMTCL departure minute timestamps for a given day & direction.
 * - Sat–Thu: Southbound (Uttara North) 06:30–21:50; Northbound (Motijheel) 07:15–22:30
 * - Friday:  Southbound (Uttara North) 15:00–21:50; Northbound (Motijheel) 15:20–22:30
 */
export function buildDmtclDepartureTable(
  direction: 'southbound' | 'northbound',
  isFriday: boolean
): number[] {
  const firstDep = isFriday
    ? direction === 'southbound'
      ? 15 * 60 // 15:00
      : 15 * 60 + 20 // 15:20
    : direction === 'southbound'
    ? 6 * 60 + 30 // 06:30
    : 7 * 60 + 15; // 07:15

  const lastDep =
    direction === 'southbound'
      ? 21 * 60 + 50 // 21:50
      : 22 * 60 + 30; // 22:30

  const departures: number[] = [];
  let cursor = firstDep;
  while (cursor <= lastDep + 0.01) {
    departures.push(Number(cursor.toFixed(2)));
    const headway = getDmtclHeadwayMinutes(cursor, isFriday);
    cursor += headway;
  }
  return departures;
}

const WEEKDAY_SOUTH_DEPS = buildDmtclDepartureTable('southbound', false);
const WEEKDAY_NORTH_DEPS = buildDmtclDepartureTable('northbound', false);
const FRIDAY_SOUTH_DEPS = buildDmtclDepartureTable('southbound', true);
const FRIDAY_NORTH_DEPS = buildDmtclDepartureTable('northbound', true);

let cachedMrtMeasure: { cumulativeKm: number[]; totalKm: number } | null = null;

function getMrtMeasure(): { cumulativeKm: number[]; totalKm: number } {
  if (!cachedMrtMeasure) {
    cachedMrtMeasure = measurePolyline(MRT_LINE_6_PATH);
  }
  return cachedMrtMeasure;
}

/**
 * Evaluate exact viaduct fraction along MRT-6 with 20-second station dwells across 16 stations (~38 min total).
 */
function evaluateMrtLegMotion(elapsedMinutes: number): {
  trackFraction: number;
  speedKmh: number;
  status: 'DWELLING' | 'CRUISING' | 'APPROACHING';
  legIndex: number;
} {
  const stopFractions = MRT_LINE_6_STATIONS.map((s) => s.trackFraction);
  const numLegs = stopFractions.length - 1; // 15 legs
  const dwellMin = MRT_STATION_DWELL_SECONDS / 60; // 0.333 min (20s)
  const totalDwellMin = numLegs * dwellMin; // 5.0 min total dwell
  const totalMoveMin = Math.max(10, MRT_ONE_WAY_MINUTES - totalDwellMin); // 33.0 min moving

  // Allocate moving time proportionally to real station-to-station track lengths
  let accumMin = 0;
  for (let i = 0; i < numLegs; i++) {
    const startF = stopFractions[i];
    const endF = stopFractions[i + 1];
    const legShare = endF - startF;
    const legMoveMin = totalMoveMin * legShare;
    const legTotalMin = dwellMin + legMoveMin;

    if (elapsedMinutes <= accumMin + legTotalMin || i === numLegs - 1) {
      const localMin = Math.max(0, elapsedMinutes - accumMin);
      if (localMin < dwellMin) {
        return {
          trackFraction: startF,
          speedKmh: 0,
          status: 'DWELLING',
          legIndex: i,
        };
      }
      const moveT = Math.min(1, (localMin - dwellMin) / Math.max(0.05, legMoveMin));
      const eased =
        moveT < 0.5
          ? 2 * moveT * moveT
          : 1 - Math.pow(-2 * moveT + 2, 2) / 2;

      const approachThreshold = 0.82;
      if (moveT >= approachThreshold) {
        const brakeT = (moveT - approachThreshold) / (1 - approachThreshold);
        return {
          trackFraction: startF + legShare * eased,
          speedKmh: Math.round(28 - brakeT * 24),
          status: 'APPROACHING',
          legIndex: i,
        };
      }

      const cruiseT = moveT / approachThreshold;
      const speedKmh = Math.round(46 + Math.sin(cruiseT * Math.PI) * 32);
      return {
        trackFraction: startF + legShare * eased,
        speedKmh,
        status: 'CRUISING',
        legIndex: i,
      };
    }

    accumMin += legTotalMin;
  }

  return {
    trackFraction: 1,
    speedKmh: 0,
    status: 'DWELLING',
    legIndex: numLegs - 1,
  };
}

/**
 * Sample a smooth curved polyline segment along MRT Line 6 elevated viaduct between fractions [fStart, fEnd].
 */
function sampleMrtTrackArc(
  fStart: number,
  fEnd: number,
  steps: number,
  zHeight: number
): LngLatZ[] {
  const mrtMeasure = getMrtMeasure();
  const pts: LngLatZ[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const f = Math.max(0, Math.min(1, fStart + (fEnd - fStart) * t));
    const s = samplePolyline(
      MRT_LINE_6_PATH,
      mrtMeasure.cumulativeKm,
      mrtMeasure.totalKm,
      f
    );
    pts.push([s.position[0], s.position[1], zHeight]);
  }
  return pts;
}

/**
 * Evaluate active MRT Line 6 trains strictly from the verified DMTCL schedule for the active BST day & clock.
 * Returns elongated glowing electric-cyan train bodies + multi-segment fading luminous tails (ZERO balls/circles).
 */
export function evaluateDmtclMrtService(
  minutesOfDay: number,
  dayOfWeek: number
): MrtServiceSnapshot {
  const m = normalizeMinutes(minutesOfDay);
  const isFriday = ((dayOfWeek % 7) + 7) % 7 === 5;
  const currentHeadwayMin = getDmtclHeadwayMinutes(m, isFriday);

  const southDeps = isFriday ? FRIDAY_SOUTH_DEPS : WEEKDAY_SOUTH_DEPS;
  const northDeps = isFriday ? FRIDAY_NORTH_DEPS : WEEKDAY_NORTH_DEPS;

  const trains: LiveMrtTrainRibbon[] = [];
  const trainZ = MRT_ELEVATION_METERS + 1.4;
  // Elongated 6-car MRT-6 consist (~145m along 20.1km track -> ~0.0085 fraction)
  const bodyFractionLen = 0.0095;
  // Smooth luminous fading ray/tail (~650m trailing glow behind moving train, shorter when dwelling)
  const tailBucketCount = 7;

  const spawnForDirection = (
    direction: 'southbound' | 'northbound',
    departures: number[]
  ) => {
    const isSouth = direction === 'southbound';
    const dirSign = isSouth ? 1 : -1;

    for (let idx = 0; idx < departures.length; idx++) {
      const depMin = departures[idx];
      const elapsed = m - depMin;
      if (elapsed < 0 || elapsed > MRT_ONE_WAY_MINUTES) continue;

      const motion = evaluateMrtLegMotion(elapsed);
      const headF = isSouth ? motion.trackFraction : 1 - motion.trackFraction;
      const tailBodyEndF = Math.max(
        0,
        Math.min(1, headF - dirSign * bodyFractionLen)
      );

      const mrtMeasure = getMrtMeasure();
      const headSample = samplePolyline(
        MRT_LINE_6_PATH,
        mrtMeasure.cumulativeKm,
        mrtMeasure.totalKm,
        headF
      );
      const heading = isSouth
        ? headSample.bearing
        : (headSample.bearing + 180) % 360;

      const bodyPath = sampleMrtTrackArc(tailBodyEndF, headF, 6, trainZ);

      // Luminous fading ray/tail behind the train body (shortens smoothly while dwelling)
      const tailTotalFraction =
        motion.status === 'DWELLING' ? 0.012 : 0.036;
      const tailSegments: MrtTailSegment[] = [];
      for (let b = 0; b < tailBucketCount; b++) {
        const segStart =
          tailBodyEndF - dirSign * (tailTotalFraction * (b / tailBucketCount));
        const segEnd =
          tailBodyEndF -
          dirSign * (tailTotalFraction * ((b + 1) / tailBucketCount));
        const clampedStart = Math.max(0, Math.min(1, segStart));
        const clampedEnd = Math.max(0, Math.min(1, segEnd));
        if (Math.abs(clampedEnd - clampedStart) < 0.0002) continue;

        tailSegments.push({
          path: sampleMrtTrackArc(clampedStart, clampedEnd, 3, trainZ - 0.3),
          fadeIndex: b / (tailBucketCount - 1),
        });
      }

      const fromIdx = isSouth
        ? motion.legIndex
        : MRT_LINE_6_STATIONS.length - 1 - motion.legIndex;
      const toIdx = isSouth
        ? Math.min(MRT_LINE_6_STATIONS.length - 1, motion.legIndex + 1)
        : Math.max(0, MRT_LINE_6_STATIONS.length - 2 - motion.legIndex);

      const fromStation = MRT_LINE_6_STATIONS[fromIdx];
      const toStation = MRT_LINE_6_STATIONS[toIdx];

      trains.push({
        id: `mrt6-${isSouth ? 'S' : 'N'}-${idx}`,
        direction,
        bodyPath,
        tailSegments,
        position: [headSample.position[0], headSample.position[1], trainZ],
        bearing: heading,
        speedKmh: motion.speedKmh,
        status: motion.status,
        currentSegment: `${fromStation.name} → ${toStation.name}`,
        nextStop:
          motion.status === 'DWELLING'
            ? `${fromStation.name} (20s Dwell)`
            : toStation.name,
      });
    }
  };

  spawnForDirection('southbound', southDeps);
  spawnForDirection('northbound', northDeps);

  let statusBanner = `MRT-6 · ${trains.length} ACTIVE`;
  const inService = trains.length > 0;
  if (!inService) {
    if (isFriday && m < 15 * 60) {
      statusBanner = 'MRT-6: STARTS 15:00 FRI';
    } else if (!isFriday && m < 6 * 60 + 30) {
      statusBanner = 'MRT-6: STARTS 06:30';
    } else {
      statusBanner = 'MRT-6: NIGHT SHUTDOWN';
    }
  } else {
    statusBanner = `MRT-6 · ${currentHeadwayMin}m HEADWAY`;
  }

  return {
    trains,
    inService,
    statusBanner,
    currentHeadwayMin,
    isFriday,
  };
}
