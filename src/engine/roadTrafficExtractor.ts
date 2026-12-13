import { getPeakHotzoneProximity } from '../data/dhakaTrafficSchedule';
import type { LngLat } from '../types/simulation';
import { haversineApproxKm, measurePolyline, TRAFFIC_LOOP_PERIOD } from './simulation';

export type ExtractedRoadClass =
  | 'motorway'
  | 'trunk'
  | 'primary'
  | 'secondary';

export interface ViewportBoundsLike {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface ExtractedRoadSegment {
  id: string;
  roadClass: ExtractedRoadClass;
  oneway: boolean;
  path: LngLat[];
  midpoint: LngLat;
  lengthKm: number;
  /** Precomputed Gaussian proximity [0..1] to Dhaka's 10 gridlock hotzones */
  peakHotzoneWeight: number;
}

export interface RealRoadTrafficStream {
  id: string;
  roadClass: ExtractedRoadClass;
  midpoint: LngLat;
  path: LngLat[];
  timestamps: number[];
  /** Relative width multiplier by road class */
  classWeight: number;
  /** Deterministic phase [0..1) so we can filter density smoothly by hour */
  densitySlot: number;
  /** True for extra rush-hour congestion streams concentrated exclusively inside hotzones */
  hotzoneClusterOnly: boolean;
  /** Precomputed spatial hotzone proximity [0..1] */
  peakHotzoneWeight: number;
}

export interface RawVectorFeatureLike {
  geometry?: {
    type?: string;
    coordinates?: unknown;
  } | null;
  properties?: Record<string, unknown> | null;
}

const CLASS_PRIORITY: Record<ExtractedRoadClass, number> = {
  motorway: 4,
  trunk: 3,
  primary: 2,
  secondary: 1,
};

const CLASS_SPEED_KMH: Record<ExtractedRoadClass, number> = {
  motorway: 68,
  trunk: 56,
  primary: 46,
  secondary: 38,
};

const CLASS_WIDTH_WEIGHT: Record<ExtractedRoadClass, number> = {
  motorway: 1.32,
  trunk: 1.24,
  primary: 1.14,
  secondary: 0.94,
};

/**
 * Normalize OpenMapTiles / OpenFreeMap `transportation` class strings strictly into major
 * arterial vehicular classes (`motorway`, `trunk`, `primary`, `secondary`).
 * Drops `tertiary` residential side streets so dark negative space lets major corridors pop!
 */
export function normalizeRoadClass(rawClass: unknown): ExtractedRoadClass | null {
  if (typeof rawClass !== 'string') return null;
  const c = rawClass.toLowerCase();
  if (c === 'motorway' || c === 'motorway_link') return 'motorway';
  if (c === 'trunk' || c === 'trunk_link') return 'trunk';
  if (c === 'primary' || c === 'primary_link') return 'primary';
  if (c === 'secondary' || c === 'secondary_link') return 'secondary';
  return null;
}

/**
 * Deterministic hash helper for repeatable vehicle phasing with zero flicker.
 */
function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

/**
 * Quantized symmetric fingerprint for deduplicating overlapping vector tile boundary features.
 */
function fingerprintLine(coords: LngLat[], roadClass: ExtractedRoadClass): string {
  const first = coords[0];
  const mid = coords[coords.length >> 1];
  const last = coords[coords.length - 1];
  const q = (p: LngLat) => `${p[0].toFixed(4)},${p[1].toFixed(4)}`;
  const a = q(first);
  const b = q(last);
  const ordered = a <= b ? `${a}|${b}` : `${b}|${a}`;
  return `${roadClass}:${ordered}|${q(mid)}`;
}

function isValidCoordPair(pt: unknown): pt is LngLat {
  return (
    Array.isArray(pt) &&
    pt.length >= 2 &&
    typeof pt[0] === 'number' &&
    typeof pt[1] === 'number' &&
    Number.isFinite(pt[0]) &&
    Number.isFinite(pt[1])
  );
}

function lineIntersectsBounds(path: LngLat[], bounds: ViewportBoundsLike): boolean {
  for (let i = 0; i < path.length; i++) {
    const [lng, lat] = path[i];
    if (
      lng >= bounds.west &&
      lng <= bounds.east &&
      lat >= bounds.south &&
      lat <= bounds.north
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Extract, filter, and deduplicate 100% real OpenFreeMap major arterial LineStrings
 * (`motorway`, `trunk`, `primary`, major `secondary` only — zero minor/tertiary clutter).
 */
export function extractRealRoadSegments(
  rawFeatures: RawVectorFeatureLike[],
  options?: {
    maxSegments?: number;
    minLengthKm?: number;
    bounds?: ViewportBoundsLike;
    center?: LngLat;
  }
): ExtractedRoadSegment[] {
  const maxSegments = options?.maxSegments ?? 300;
  const minLengthKm = options?.minLengthKm ?? 0.055;
  const bounds = options?.bounds;
  const center = options?.center;

  const seen = new Set<string>();
  const buckets: Record<ExtractedRoadClass, ExtractedRoadSegment[]> = {
    motorway: [],
    trunk: [],
    primary: [],
    secondary: [],
  };

  for (const feature of rawFeatures) {
    const geom = feature?.geometry;
    if (!geom || !geom.coordinates) continue;

    const props = feature.properties ?? {};
    const roadClass = normalizeRoadClass(props.class ?? props.subclass);
    if (!roadClass) continue;

    const brunnel = typeof props.brunnel === 'string' ? props.brunnel : '';
    if (brunnel === 'ford') continue;

    const onewayVal = props.oneway;
    const oneway =
      onewayVal === 1 || onewayVal === '1' || onewayVal === true || onewayVal === 'yes';

    const lineArrays: LngLat[][] = [];
    if (geom.type === 'LineString' && Array.isArray(geom.coordinates)) {
      const clean = (geom.coordinates as unknown[]).filter(isValidCoordPair);
      if (clean.length >= 2) lineArrays.push(clean);
    } else if (geom.type === 'MultiLineString' && Array.isArray(geom.coordinates)) {
      for (const sub of geom.coordinates as unknown[]) {
        if (!Array.isArray(sub)) continue;
        const clean = sub.filter(isValidCoordPair);
        if (clean.length >= 2) lineArrays.push(clean);
      }
    }

    for (const path of lineArrays) {
      if (bounds && !lineIntersectsBounds(path, bounds)) continue;

      let lengthKm = 0;
      for (let i = 1; i < path.length; i++) {
        lengthKm += haversineApproxKm(path[i - 1], path[i]);
      }
      // Filter out short secondary neighborhood spurs so only major secondary avenues render
      const effectiveMinKm =
        roadClass === 'secondary' ? Math.max(minLengthKm, 0.095) : minLengthKm;
      if (lengthKm < effectiveMinKm) continue;

      const key = fingerprintLine(path, roadClass);
      if (seen.has(key)) continue;
      seen.add(key);

      const mid = path[path.length >> 1];
      const midpoint: LngLat = [mid[0], mid[1]];
      const peakHotzoneWeight = getPeakHotzoneProximity(midpoint);

      buckets[roadClass].push({
        id: key,
        roadClass,
        oneway,
        path,
        midpoint,
        lengthKm,
        peakHotzoneWeight,
      });
    }
  }

  // Prefer continuous major arterials & hotzone corridors close to the active camera
  const sortSegment = (a: ExtractedRoadSegment, b: ExtractedRoadSegment) => {
    const distPenA = center ? haversineApproxKm(a.midpoint, center) * 0.14 : 0;
    const distPenB = center ? haversineApproxKm(b.midpoint, center) * 0.14 : 0;
    const scoreA =
      Math.min(3.0, a.lengthKm * 1.45) + a.peakHotzoneWeight * 0.85 - distPenA;
    const scoreB =
      Math.min(3.0, b.lengthKm * 1.45) + b.peakHotzoneWeight * 0.85 - distPenB;
    return scoreB - scoreA;
  };

  (Object.keys(buckets) as ExtractedRoadClass[]).forEach((cls) =>
    buckets[cls].sort(sortSegment)
  );

  // Class quotas focused on primary/trunk/motorway corridors + major secondary connectors only
  const quotas: Record<ExtractedRoadClass, number> = {
    motorway: Math.round(maxSegments * 0.16),
    trunk: Math.round(maxSegments * 0.24),
    primary: Math.round(maxSegments * 0.38),
    secondary: Math.round(maxSegments * 0.22),
  };

  const selected: ExtractedRoadSegment[] = [];
  const leftovers: ExtractedRoadSegment[] = [];

  const order: ExtractedRoadClass[] = [
    'primary',
    'trunk',
    'motorway',
    'secondary',
  ];

  for (const cls of order) {
    const list = buckets[cls];
    const take = Math.min(list.length, quotas[cls]);
    for (let i = 0; i < take; i++) {
      selected.push(list[i]);
    }
    for (let i = take; i < list.length; i++) {
      leftovers.push(list[i]);
    }
  }

  if (selected.length < maxSegments && leftovers.length > 0) {
    leftovers.sort((a, b) => {
      const scoreA =
        CLASS_PRIORITY[a.roadClass] * 1.8 +
        Math.min(2.5, a.lengthKm) +
        a.peakHotzoneWeight * 0.8;
      const scoreB =
        CLASS_PRIORITY[b.roadClass] * 1.8 +
        Math.min(2.5, b.lengthKm) +
        b.peakHotzoneWeight * 0.8;
      return scoreB - scoreA;
    });
    const needed = maxSegments - selected.length;
    selected.push(...leftovers.slice(0, needed));
  }

  return selected;
}

/**
 * Tiny perpendicular offset (~2.4m) for opposing lanes on two-way streets so bidirectional
 * headlights and taillights glide cleanly side-by-side inside the real road asphalt.
 */
function offsetRealLane(path: LngLat[], offsetDeg: number): LngLat[] {
  if (offsetDeg === 0 || path.length < 2) return path;
  return path.map((pt, idx) => {
    const prev = path[Math.max(0, idx - 1)];
    const next = path[Math.min(path.length - 1, idx + 1)];
    const dx = next[0] - prev[0];
    const dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    return [pt[0] + (-dy / len) * offsetDeg, pt[1] + (dx / len) * offsetDeg];
  });
}

/**
 * Convert deduplicated major Dhaka arterial segments into hotzone-weighted bidirectional light streaks:
 * - Inside Dhaka hotzones: slow-moving dense crimson/vermilion light-clusters during rush hours
 * - Outside hotzones: crisp, fast-moving warm-white/gold headlight streaks over dark negative space
 */
export function buildRealRoadTrafficStreams(
  segments: ExtractedRoadSegment[],
  maxStreams = 3800
): RealRoadTrafficStream[] {
  const streams: RealRoadTrafficStream[] = [];
  if (segments.length === 0) return streams;

  const prepared = segments.map((seg) => {
    const baseSeed = deterministicHash(seg.id);
    const baseSpeed = CLASS_SPEED_KMH[seg.roadClass];
    const classWeight = CLASS_WIDTH_WEIGHT[seg.roadClass];
    const laneOffset = seg.oneway ? 0 : 0.000026;
    const hot = seg.peakHotzoneWeight;

    const dirs: { tag: string; path: LngLat[]; cumulativeKm: number[]; totalKm: number }[] = [];
    const fwdPath = offsetRealLane(seg.path, laneOffset);
    const fwdM = measurePolyline(fwdPath);
    dirs.push({ tag: 'f', path: fwdPath, ...fwdM });

    if (!seg.oneway) {
      const revPath = offsetRealLane([...seg.path].reverse(), laneOffset);
      const revM = measurePolyline(revPath);
      dirs.push({ tag: 'r', path: revPath, ...revM });
    }

    // Differential flow speed: hotzone arteries crawl slower (1.75x travel time),
    // outer arteries glide crisply and swiftly!
    const hotzoneDragFactor = 1 + hot * 0.78;
    const travelSec = Math.max(
      9.5,
      Math.min(
        TRAFFIC_LOOP_PERIOD * 0.40,
        (fwdM.totalKm / baseSpeed) * 205 * hotzoneDragFactor
      )
    );

    // Dense micro-particle light rivers inside hotzones (5/dir); airy crisp flow outside (3/dir)
    const targetVehiclesPerDir =
      hot >= 0.42 ? 5 : seg.roadClass === 'secondary' ? 2 : 3;

    return {
      seg,
      baseSeed,
      classWeight,
      dirs,
      travelSec,
      targetVehiclesPerDir,
    };
  });

  const maxV = 5;
  for (let v = 0; v < maxV; v++) {
    for (const item of prepared) {
      if (streams.length >= maxStreams) return streams;
      if (v >= item.targetVehiclesPerDir) continue;

      const { seg, baseSeed, classWeight, dirs, travelSec, targetVehiclesPerDir } = item;
      const densitySlot = Math.min(
        0.98,
        (v + baseSeed * 0.55) / targetVehiclesPerDir
      );
      // Extra dense waves (v >= 3) ignite primarily inside rush-hour hotzones
      const hotzoneClusterOnly = v >= 3 && seg.peakHotzoneWeight >= 0.36;

      for (let dIdx = 0; dIdx < dirs.length; dIdx++) {
        const dir = dirs[dIdx];
        const dirOffset = dIdx * 0.5;
        const stagger =
          ((v / targetVehiclesPerDir + dirOffset + baseSeed * 0.85) % 1) *
          TRAFFIC_LOOP_PERIOD;

        const repeatCount = travelSec < TRAFFIC_LOOP_PERIOD * 0.36 ? 2 : 1;

        for (let r = 0; r < repeatCount; r++) {
          const cycleStart =
            (stagger + (r / repeatCount) * TRAFFIC_LOOP_PERIOD) %
            TRAFFIC_LOOP_PERIOD;

          for (const wrap of [0, -TRAFFIC_LOOP_PERIOD]) {
            const startT = cycleStart + wrap;
            const endT = startT + travelSec;
            if (endT < 0 || startT > TRAFFIC_LOOP_PERIOD) continue;

            const timestamps = dir.cumulativeKm.map(
              (km) => startT + (km / dir.totalKm) * travelSec
            );

            streams.push({
              id: `${seg.id}:${dir.tag}:${v}:${r}:${wrap}`,
              roadClass: seg.roadClass,
              midpoint: seg.midpoint,
              path: dir.path,
              timestamps,
              classWeight,
              densitySlot,
              hotzoneClusterOnly,
              peakHotzoneWeight: seg.peakHotzoneWeight,
            });
          }
        }
      }
    }
  }

  return streams;
}
