import {
  BANGLADESH_INTERCITY_SCHEDULES,
  BANGLADESH_RAIL_CORRIDORS,
  BANGLADESH_RAIL_STATIONS,
  RAIL_CORRIDOR_BY_ID,
  RAILWAY_STATION_BY_ID,
} from '../data/bangladeshRailways';
import type {
  IntercityTrainSchedule,
  LiveIntercityTrainRibbon,
  LngLatZ,
  RailTailSegment,
  RailwayStation,
  StationDepartureInfo,
} from '../types/simulation';
import {
  formatBstTime,
  measurePolyline,
  normalizeMinutes,
  samplePolyline,
} from './simulation';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const RAIL_Z_METERS = 5.5;

let cachedCorridorMeasures: Map<
  string,
  { cumulativeKm: number[]; totalKm: number }
> | null = null;

function getCorridorMeasure(corridorId: string): {
  cumulativeKm: number[];
  totalKm: number;
} {
  if (!cachedCorridorMeasures) {
    cachedCorridorMeasures = new Map(
      BANGLADESH_RAIL_CORRIDORS.map((c) => [c.id, measurePolyline(c.path)])
    );
  }
  return (
    cachedCorridorMeasures.get(corridorId) ?? {
      cumulativeKm: [0, 1],
      totalKm: 1,
    }
  );
}

/**
 * Compute scheduled trip duration in minutes, handling overnight trains wrapping past midnight.
 */
export function getScheduledDurationMin(sched: IntercityTrainSchedule): number {
  const diff = sched.arrivalMin - sched.departureMin;
  return diff > 0 ? diff : diff + 1440;
}

/**
 * Determine whether a scheduled intercity train is actively running at `(minutesOfDay, dayOfWeek)`,
 * accurately accounting for overnight trains that departed the previous evening and published weekly off-days.
 */
export function evaluateTrainActiveElapsed(
  sched: IntercityTrainSchedule,
  minutesOfDay: number,
  dayOfWeek: number
): { active: boolean; elapsedMin: number; durationMin: number } {
  const m = normalizeMinutes(minutesOfDay);
  const today = ((dayOfWeek % 7) + 7) % 7;
  const yesterday = (today + 6) % 7;
  const durationMin = getScheduledDurationMin(sched);
  const crossesMidnight = sched.arrivalMin < sched.departureMin;

  // Case 1: Departed today
  if (m >= sched.departureMin && m <= sched.departureMin + durationMin) {
    if (!sched.offDays.includes(today)) {
      return { active: true, elapsedMin: m - sched.departureMin, durationMin };
    }
  }

  // Case 2: Overnight train that departed yesterday evening and is finishing early today
  if (crossesMidnight && m <= sched.arrivalMin) {
    if (!sched.offDays.includes(yesterday)) {
      const elapsedMin = 1440 - sched.departureMin + m;
      if (elapsedMin >= 0 && elapsedMin <= durationMin) {
        return { active: true, elapsedMin, durationMin };
      }
    }
  }

  return { active: false, elapsedMin: 0, durationMin };
}

function formatOffDaysLabel(offDays: number[]): string {
  if (!offDays.length) return 'Daily';
  return `Off ${offDays.map((d) => DAY_LABELS[d]).join(', ')}`;
}

/**
 * Sample a smooth curved polyline segment along a Bangladesh Railway corridor between fractions [fStart, fEnd].
 */
function sampleRailTrackArc(
  corridorId: string,
  fStart: number,
  fEnd: number,
  steps: number,
  zHeight: number
): LngLatZ[] {
  const corridor = RAIL_CORRIDOR_BY_ID.get(corridorId);
  if (!corridor) return [];
  const measure = getCorridorMeasure(corridorId);
  const pts: LngLatZ[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const f = Math.max(0, Math.min(1, fStart + (fEnd - fStart) * t));
    const s = samplePolyline(corridor.path, measure.cumulativeKm, measure.totalKm, f);
    pts.push([s.position[0], s.position[1], zHeight]);
  }
  return pts;
}

/**
 * Evaluate station-to-station motion along a corridor with brief station dwell pauses (3 min at intermediate stops).
 */
function evaluateCorridorMotion(
  progressRaw: number,
  stopCount: number,
  cruiseKmh: number
): {
  trackFraction: number;
  speedKmh: number;
  status: 'DWELLING' | 'CRUISING' | 'APPROACHING';
  legIndex: number;
} {
  const numLegs = Math.max(1, stopCount - 1);
  const progress = Math.max(0, Math.min(0.999999, progressRaw));
  const scaled = progress * numLegs;
  const legIndex = Math.floor(scaled);
  const legT = scaled - legIndex;

  const dwellShare = legIndex === 0 ? 0.04 : 0.09;
  if (legT < dwellShare) {
    return {
      trackFraction: legIndex / numLegs,
      speedKmh: 0,
      status: 'DWELLING',
      legIndex,
    };
  }

  const moveT = (legT - dwellShare) / (1 - dwellShare);
  const eased =
    moveT < 0.5 ? 2 * moveT * moveT : 1 - Math.pow(-2 * moveT + 2, 2) / 2;
  const trackFraction = (legIndex + eased) / numLegs;

  if (moveT >= 0.86) {
    const brakeT = (moveT - 0.86) / 0.14;
    return {
      trackFraction,
      speedKmh: Math.round(Math.max(12, cruiseKmh * 0.45 * (1 - brakeT * 0.72))),
      status: 'APPROACHING',
      legIndex,
    };
  }

  const cruiseWave = Math.sin((moveT / 0.86) * Math.PI);
  const speedKmh = Math.round(cruiseKmh * (0.72 + 0.28 * cruiseWave));
  return {
    trackFraction,
    speedKmh,
    status: 'CRUISING',
    legIndex,
  };
}

/**
 * Evaluate ALL active Bangladesh Railway Intercity trains from published timetables for `(minutesOfDay, dayOfWeek)`.
 * Every train returns an elongated glowing corridor-colored train head (`bodyPath`) and a sleek,
 * tapered 9-segment luminous comet ray (`tailSegments`) locked along exact track curves — ZERO circles/balls.
 */
export function evaluateLiveBangladeshRailways(
  minutesOfDay: number,
  dayOfWeek: number
): LiveIntercityTrainRibbon[] {
  const activeTrains: LiveIntercityTrainRibbon[] = [];
  const tailBucketCount = 9;

  for (const sched of BANGLADESH_INTERCITY_SCHEDULES) {
    const { active, elapsedMin, durationMin } = evaluateTrainActiveElapsed(
      sched,
      minutesOfDay,
      dayOfWeek
    );
    if (!active) continue;

    const corridor = RAIL_CORRIDOR_BY_ID.get(sched.corridorId);
    if (!corridor) continue;
    const measure = getCorridorMeasure(sched.corridorId);

    const rawProgress = Math.max(0, Math.min(1, elapsedMin / Math.max(1, durationMin)));
    const motion = evaluateCorridorMotion(
      rawProgress,
      sched.stopStationIds.length,
      sched.cruiseKmh
    );

    const isForward = sched.direction === 'forward';
    const dirSign = isForward ? 1 : -1;
    // Physical glowing train body (~6.5 km scaled nicely for country-to-city visibility without ever turning into a circle)
    const bodyKm = Math.min(9.5, Math.max(2.6, measure.totalKm * 0.022));
    const bodyFrac = Math.min(0.055, bodyKm / measure.totalKm);
    const rawHeadF = isForward ? motion.trackFraction : 1 - motion.trackFraction;
    const headF = isForward
      ? Math.max(bodyFrac, rawHeadF)
      : Math.min(1 - bodyFrac, rawHeadF);
    const bodyEndF = Math.max(0, Math.min(1, headF - dirSign * bodyFrac));

    const headSample = samplePolyline(
      corridor.path,
      measure.cumulativeKm,
      measure.totalKm,
      headF
    );
    const heading = isForward
      ? headSample.bearing
      : (headSample.bearing + 180) % 360;

    const bodyPath = sampleRailTrackArc(
      sched.corridorId,
      bodyEndF,
      headF,
      7,
      RAIL_Z_METERS + 1.2
    );

    // Tapered glowing light-ray comet trailing smoothly along the track curve behind the train
    const tailKm =
      motion.status === 'DWELLING'
        ? Math.min(10, measure.totalKm * 0.03)
        : Math.min(34, Math.max(12, measure.totalKm * 0.11));
    const tailTotalFrac = Math.min(0.18, tailKm / measure.totalKm);

    const tailSegments: RailTailSegment[] = [];
    for (let b = 0; b < tailBucketCount; b++) {
      const segStart = bodyEndF - dirSign * (tailTotalFrac * (b / tailBucketCount));
      const segEnd =
        bodyEndF - dirSign * (tailTotalFrac * ((b + 1) / tailBucketCount));
      const clampedStart = Math.max(0, Math.min(1, segStart));
      const clampedEnd = Math.max(0, Math.min(1, segEnd));
      if (Math.abs(clampedEnd - clampedStart) < 0.00025) continue;

      tailSegments.push({
        path: sampleRailTrackArc(
          sched.corridorId,
          clampedStart,
          clampedEnd,
          3,
          RAIL_Z_METERS
        ),
        fadeIndex: b / (tailBucketCount - 1),
        colorKey: sched.colorKey,
        trainId: sched.id,
      });
    }

    const fromStopId =
      sched.stopStationIds[Math.min(motion.legIndex, sched.stopStationIds.length - 1)];
    const toStopId =
      sched.stopStationIds[
        Math.min(motion.legIndex + 1, sched.stopStationIds.length - 1)
      ];
    const fromStopName = RAILWAY_STATION_BY_ID.get(fromStopId)?.name ?? sched.originName;
    const toStopName = RAILWAY_STATION_BY_ID.get(toStopId)?.name ?? sched.destinationName;

    activeTrains.push({
      id: sched.id,
      number: sched.number,
      name: sched.name,
      corridorId: sched.corridorId,
      corridorLabel: sched.corridorLabel,
      colorKey: sched.colorKey,
      originName: sched.originName,
      destinationName: sched.destinationName,
      departureBst: formatBstTime(sched.departureMin),
      arrivalBst: formatBstTime(sched.arrivalMin),
      offDaysLabel: formatOffDaysLabel(sched.offDays),
      bodyPath,
      tailSegments,
      position: [headSample.position[0], headSample.position[1], RAIL_Z_METERS + 1.4],
      bearing: heading,
      progress: rawProgress,
      speedKmh: motion.speedKmh,
      status: motion.status,
      currentSegment: `${fromStopName} → ${toStopName}`,
      nextStation:
        motion.status === 'DWELLING' ? `${fromStopName} (Boarding)` : toStopName,
    });
  }

  return activeTrains;
}

/**
 * Compute upcoming scheduled intercity departures for any Bangladesh Railway station at `(minutesOfDay, dayOfWeek)`.
 */
export function getNextDeparturesForStation(
  stationId: string,
  minutesOfDay: number,
  dayOfWeek: number,
  limit = 4
): StationDepartureInfo[] {
  const m = normalizeMinutes(minutesOfDay);
  const today = ((dayOfWeek % 7) + 7) % 7;
  const results: StationDepartureInfo[] = [];

  for (const sched of BANGLADESH_INTERCITY_SCHEDULES) {
    const stopIdx = sched.stopStationIds.indexOf(stationId);
    // Exclude terminus arrivals where the train ends
    if (stopIdx === -1 || stopIdx === sched.stopStationIds.length - 1) continue;

    const durationMin = getScheduledDurationMin(sched);
    const stopShare = stopIdx / Math.max(1, sched.stopStationIds.length - 1);
    const estPassMin = normalizeMinutes(sched.departureMin + durationMin * stopShare);

    const activeState = evaluateTrainActiveElapsed(sched, m, today);
    let delta = estPassMin - m;
    if (delta < -5) delta += 1440;

    // Skip if today is off-day and departure is still today
    const departsToday = estPassMin >= m;
    if (departsToday && sched.offDays.includes(today)) {
      delta += 1440;
    }

    results.push({
      trainId: sched.id,
      trainNumber: sched.number,
      trainName: sched.name,
      destinationName: sched.destinationName,
      colorKey: sched.colorKey,
      scheduledBst: formatBstTime(estPassMin),
      minutesAway: Math.max(0, Math.round(delta)),
      isCurrentlyRunning: activeState.active,
    });
  }

  results.sort((a, b) => a.minutesAway - b.minutesAway);
  return results.slice(0, limit);
}

export interface RailQuickSearchMatch {
  kind: 'train' | 'station';
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  colorKey: RailwayStation['colorKey'];
  isRunning?: boolean;
  coords: [number, number];
  trainId?: string;
  stationId?: string;
}

/**
 * Instant zero-network search across all scheduled Bangladesh Railway trains and stations
 * (integrates seamlessly inside the top-left command/route bar without any hardcoded presets).
 */
export function searchRailTrainsAndStations(
  query: string,
  activeTrains: LiveIntercityTrainRibbon[],
  limit = 5
): RailQuickSearchMatch[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];

  const activeById = new Map(activeTrains.map((t) => [t.id, t]));
  const trainMatches: RailQuickSearchMatch[] = [];
  const stationMatches: RailQuickSearchMatch[] = [];

  // 1. Scheduled intercity trains (prioritize live running trains & name/number matches)
  for (const sched of BANGLADESH_INTERCITY_SCHEDULES) {
    const hay = `${sched.name} ${sched.number} ${sched.originName} ${sched.destinationName} ${sched.corridorLabel}`.toLowerCase();
    if (!hay.includes(q)) continue;
    const live = activeById.get(sched.id);
    const originStation = RAILWAY_STATION_BY_ID.get(sched.stopStationIds[0]);
    trainMatches.push({
      kind: 'train',
      id: `rail-train-${sched.id}`,
      title: `${sched.name} (${sched.number})`,
      subtitle: live
        ? `${live.currentSegment} · ${live.speedKmh} km/h`
        : `${sched.originName} → ${sched.destinationName} · Dep ${formatBstTime(sched.departureMin)}`,
      badge: live ? 'LIVE RAIL' : 'SCHED',
      colorKey: sched.colorKey,
      isRunning: Boolean(live),
      coords: live
        ? [live.position[0], live.position[1]]
        : originStation?.coords ?? [90.4266, 23.7318],
      trainId: sched.id,
    });
  }

  // Sort running trains first, then name/number direct hits
  trainMatches.sort((a, b) => {
    const runDiff = Number(Boolean(b.isRunning)) - Number(Boolean(a.isRunning));
    if (runDiff !== 0) return runDiff;
    const aDirect = a.title.toLowerCase().includes(q) ? 1 : 0;
    const bDirect = b.title.toLowerCase().includes(q) ? 1 : 0;
    return bDirect - aDirect;
  });

  // 2. Bangladesh Railway stations (prioritize direct station name/code matches)
  for (const st of BANGLADESH_RAIL_STATIONS) {
    const hay = `${st.name} ${st.code} ${st.corridorLabel} station railway`.toLowerCase();
    if (!hay.includes(q)) continue;
    stationMatches.push({
      kind: 'station',
      id: `rail-station-${st.id}`,
      title: `${st.name} Railway Station`,
      subtitle: `${st.corridorLabel} · ${st.zone}`,
      badge: st.code,
      colorKey: st.colorKey,
      coords: st.coords,
      stationId: st.id,
    });
  }

  stationMatches.sort((a, b) => {
    const aPrefix = a.title.toLowerCase().startsWith(q) || a.badge.toLowerCase() === q ? 1 : 0;
    const bPrefix = b.title.toLowerCase().startsWith(q) || b.badge.toLowerCase() === q ? 1 : 0;
    return bPrefix - aPrefix;
  });

  // Balance trains + stations so searching a city like "Sylhet" or "Rajshahi" returns both live trains and the station
  const maxStations = Math.min(stationMatches.length, trainMatches.length > 0 ? Math.min(2, Math.floor(limit / 2)) : limit);
  const maxTrains = Math.min(trainMatches.length, limit - maxStations);
  const combined = [
    ...trainMatches.slice(0, maxTrains),
    ...stationMatches.slice(0, maxStations),
  ];

  if (combined.length < limit) {
    const remainingTrains = trainMatches.slice(maxTrains);
    const remainingStations = stationMatches.slice(maxStations);
    for (const item of [...remainingTrains, ...remainingStations]) {
      if (combined.length >= limit) break;
      combined.push(item);
    }
  }

  return combined;
}
