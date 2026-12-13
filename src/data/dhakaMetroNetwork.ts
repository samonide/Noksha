import type {
  LiveMasterMrtTrainRibbon,
  LngLat,
  LngLatZ,
  MetroInterchangeHub,
  MetroLineId,
  MetroMasterLineDef,
  MetroMasterStation,
  MrtTailSegment,
  VisualMode,
} from '../types/simulation';
import { MRT_ELEVATION_METERS } from './bangladeshNetwork';

const DEG_TO_RAD = Math.PI / 180;

function haversineKm(a: LngLat, b: LngLat): number {
  const meanLat = ((a[1] + b[1]) * 0.5) * DEG_TO_RAD;
  const dx = (b[0] - a[0]) * Math.cos(meanLat) * 111.32;
  const dy = (b[1] - a[1]) * 110.574;
  return Math.hypot(dx, dy);
}

function measureLocalPolyline(path: LngLat[]): {
  cumulativeKm: number[];
  totalKm: number;
} {
  const cumulativeKm: number[] = [0];
  let totalKm = 0;
  for (let i = 1; i < path.length; i++) {
    totalKm += haversineKm(path[i - 1], path[i]);
    cumulativeKm.push(totalKm);
  }
  return { cumulativeKm, totalKm: Math.max(totalKm, 0.001) };
}

function sampleLocalPolyline(
  path: LngLat[],
  cumulativeKm: number[],
  totalKm: number,
  fraction: number
): { position: LngLat; bearing: number } {
  const f = Math.max(0, Math.min(1, fraction));
  const targetKm = f * totalKm;

  let lo = 0;
  let hi = cumulativeKm.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (cumulativeKm[mid] <= targetKm) lo = mid;
    else hi = mid;
  }

  const segStart = cumulativeKm[lo];
  const segEnd = cumulativeKm[hi];
  const segLen = Math.max(segEnd - segStart, 1e-6);
  const t = Math.max(0, Math.min(1, (targetKm - segStart) / segLen));

  const p0 = path[lo];
  const p1 = path[hi];
  const lng = p0[0] + (p1[0] - p0[0]) * t;
  const lat = p0[1] + (p1[1] - p0[1]) * t;

  const meanLat = ((p0[1] + p1[1]) * 0.5) * DEG_TO_RAD;
  const dx = (p1[0] - p0[0]) * Math.cos(meanLat);
  const dy = p1[1] - p0[1];
  const bearing = (Math.atan2(dx, dy) * (180 / Math.PI) + 360) % 360;

  return { position: [lng, lat], bearing };
}

function normalizeDayMinutes(minutes: number): number {
  const m = minutes % 1440;
  return m < 0 ? m + 1440 : m;
}

/**
 * Helper to compute normalized station track fractions from real ordered coordinates.
 */
function buildStations(
  lineId: MetroLineId,
  rawStations: { id: string; name: string; coords: LngLat; isInterchange?: boolean }[],
  path: LngLat[]
): MetroMasterStation[] {
  const { cumulativeKm, totalKm } = measureLocalPolyline(path);

  return rawStations.map((st) => {
    let bestKm = 0;
    let bestDist = Infinity;
    for (let i = 0; i < path.length; i++) {
      const d = haversineKm(st.coords, path[i]);
      if (d < bestDist) {
        bestDist = d;
        bestKm = cumulativeKm[i];
      }
    }
    return {
      id: st.id,
      name: st.name,
      lineId,
      coords: st.coords,
      trackFraction: Number((bestKm / totalKm).toFixed(4)),
      isInterchange: st.isInterchange,
    };
  });
}

/**
 * MRT Line 6 under-construction extension: Motijheel Shapla Chattar -> Kamalapur Railway Hub (~1.16 km).
 * Rendered as a subtle dashed electric-cyan extension in 2026 Live, solidifying in 2033 Full MRT.
 */
export const MRT_LINE_6_KAMALAPUR_EXTENSION_PATH: LngLat[] = [
  [90.4173, 23.7277], // Motijheel
  [90.4198, 23.7282], // Notre Dame / Arambagh turn
  [90.4228, 23.7295], // Fakirapool / Inner Circular
  [90.4252, 23.7306], // Kamalapur approach
  [90.4264, 23.7314], // Kamalapur Interchange Hub
];

/**
 * 5 Major Dhaka Metro Interchange Hubs highlighted with crisp double-ring architectural markers.
 */
export const METRO_INTERCHANGE_HUBS: MetroInterchangeHub[] = [
  {
    id: 'hub-mirpur-10',
    name: 'Mirpur 10',
    coords: [90.3688, 23.8071],
    lines: ['MRT-6', 'MRT-5N'],
    accentHex: '#38BDF8',
  },
  {
    id: 'hub-karwan-bazar',
    name: 'Karwan Bazar',
    coords: [90.3931, 23.7510],
    lines: ['MRT-6', 'MRT-5S'],
    accentHex: '#A855F7',
  },
  {
    id: 'hub-notun-bazar',
    name: 'Notun Bazar',
    coords: [90.4256, 23.7979],
    lines: ['MRT-1', 'MRT-5N'],
    accentHex: '#10B981',
  },
  {
    id: 'hub-kamalapur',
    name: 'Kamalapur',
    coords: [90.4264, 23.7314],
    lines: ['MRT-6', 'MRT-1', 'MRT-2', 'MRT-4', 'BD Rail'],
    accentHex: '#38BDF8',
  },
  {
    id: 'hub-gabtoli',
    name: 'Gabtoli',
    coords: [90.3446, 23.7837],
    lines: ['MRT-5N', 'MRT-5S', 'MRT-2'],
    accentHex: '#F59E0B',
  },
];

/* ── Official Dhaka Metro Master Plan Alignments (MRT-1, MRT-5N, MRT-5S, MRT-2, MRT-4) ── */

const MRT_1_AIRPORT_PATH: LngLat[] = [
  [90.4008, 23.8508], // HSIA Airport Terminal 3
  [90.4068, 23.8442],
  [90.4148, 23.8318], // Khilkhet
  [90.4184, 23.8226], // Kuril / Pragati Sarani entry
  [90.4234, 23.8136], // Jamuna Future Park / Nadda
  [90.4256, 23.7979], // Notun Bazar (Interchange w/ MRT-5N & Purbachal)
  [90.4258, 23.7874], // North Badda
  [90.4252, 23.7794], // Badda
  [90.4238, 23.7706], // Aftabnagar West / Hatirjheel East
  [90.4216, 23.7622], // Rampura
  [90.4158, 23.7536], // Malibagh Chowdhurypara
  [90.4126, 23.7478], // Malibagh Railgate
  [90.4162, 23.7392], // Rajarbagh
  [90.4218, 23.7352],
  [90.4264, 23.7314], // Kamalapur (Interchange)
];

const MRT_1_PURBACHAL_PATH: LngLat[] = [
  [90.4256, 23.7979], // Notun Bazar (Interchange)
  [90.4314, 23.8068],
  [90.4368, 23.8148], // Bashundhara
  [90.4488, 23.8226], // Police Officers Housing / 300ft Expressway
  [90.4648, 23.8296], // Mastul
  [90.4832, 23.8358], // Purbachal West
  [90.5012, 23.8414], // Purbachal Center
  [90.5175, 23.8458], // Purbachal Terminal (Pitalganj)
];

const MRT_5N_PATH: LngLat[] = [
  [90.2735, 23.7945], // Hemayetpur
  [90.2962, 23.7924], // Baliarpur
  [90.3148, 23.7892], // Bilamalia
  [90.3316, 23.7862], // Aminbazar
  [90.3446, 23.7837], // Gabtoli (Interchange w/ MRT-5S & MRT-2)
  [90.3514, 23.7888], // Darus Salam
  [90.3536, 23.7985], // Mirpur 1
  [90.3612, 23.8034],
  [90.3688, 23.8071], // Mirpur 10 (Interchange w/ MRT-6)
  [90.3784, 23.8054],
  [90.3866, 23.8004], // Mirpur 14
  [90.3916, 23.7972], // Kachukhet
  [90.3992, 23.7942], // Banani Cantonment
  [90.4052, 23.7938], // Banani
  [90.4143, 23.7946], // Gulshan 2
  [90.4204, 23.7964],
  [90.4256, 23.7979], // Notun Bazar (Interchange w/ MRT-1)
  [90.4368, 23.7984], // Vatara
];

const MRT_5S_PATH: LngLat[] = [
  [90.3446, 23.7837], // Gabtoli (Interchange)
  [90.3526, 23.7814], // Technical
  [90.3602, 23.7784], // Kallyanpur
  [90.3658, 23.7736], // Shyamoli
  [90.3698, 23.7676], // College Gate
  [90.3728, 23.7606], // Asad Gate
  [90.3762, 23.7538], // Dhanmondi 27 / Russel Square
  [90.3826, 23.7524], // Panthapath West
  [90.3886, 23.7518], // Panthapath
  [90.3931, 23.7510], // Karwan Bazar (Interchange w/ MRT-6)
  [90.4024, 23.7544], // Hatirjheel West
  [90.4126, 23.7624], // Hatirjheel / Niketan
  [90.4214, 23.7686], // South Badda
  [90.4328, 23.7652], // Aftabnagar
  [90.4494, 23.7598], // Aftabnagar East
  [90.4658, 23.7548], // Dasherkandi
];

const MRT_2_PATH: LngLat[] = [
  [90.3446, 23.7837], // Gabtoli (Interchange)
  [90.3492, 23.7746], // Dhaka Udyan
  [90.3586, 23.7642], // Mohammadpur
  [90.3668, 23.7554], // Satmasjid Rd
  [90.3718, 23.7458], // Dhanmondi / Jhigatola
  [90.3792, 23.7388], // Science Lab
  [90.3835, 23.7336], // New Market
  [90.3862, 23.7278], // Azimpur
  [90.3948, 23.7254], // Palashi / BUET
  [90.4062, 23.7248], // Gulistan / Bongobhaban South
  [90.4178, 23.7268], // Motijheel South
  [90.4264, 23.7314], // Kamalapur (Interchange)
  [90.4316, 23.7212], // Sayedabad / Golapbagh
  [90.4352, 23.7098], // Jatrabari
  [90.4488, 23.7042], // Kajla / Shonir Akhra
  [90.4682, 23.6996], // Matuail
  [90.4864, 23.6968], // Signboard
  [90.5112, 23.6964], // Chittagong Road
];

const MRT_4_PATH: LngLat[] = [
  [90.4264, 23.7314], // Kamalapur (Interchange)
  [90.4288, 23.7214], // Sayedabad
  [90.4352, 23.7098], // Jatrabari
  [90.4462, 23.6992], // Jurain / Shonir Akhra South
  [90.4596, 23.6862], // Shyampur / Pagla
  [90.4732, 23.6684], // Fatullah
  [90.4914, 23.6438], // Chashara
  [90.5026, 23.6238], // Narayanganj
];

/**
 * Planned Dhaka Metro Master Plan corridors (MRT-1 Airport + Purbachal, MRT-5N, MRT-5S, MRT-2, MRT-4).
 * MRT-6 itself runs on the verified live DMTCL schedule in src/engine/mrtSchedule.ts.
 */
export const DHAKA_METRO_MASTER_LINES: MetroMasterLineDef[] = [
  {
    id: 'mrt-1-airport',
    code: 'MRT-1',
    name: 'MRT Line 1 (Airport Route)',
    hexColor: '#10B981',
    rgbDark: [16, 185, 129],
    rgbDay: [5, 150, 105],
    elevationMeters: 12,
    oneWayMinutes: 28,
    peakHeadwayMin: 5.0,
    path: MRT_1_AIRPORT_PATH,
    stations: buildStations(
      'mrt-1-airport',
      [
        { id: 'mrt1-airport', name: 'HSIA Airport', coords: [90.4008, 23.8508] },
        { id: 'mrt1-khilkhet', name: 'Khilkhet', coords: [90.4148, 23.8318] },
        { id: 'mrt1-jfp', name: 'Jamuna Future Park', coords: [90.4234, 23.8136] },
        { id: 'mrt1-notun-bazar', name: 'Notun Bazar', coords: [90.4256, 23.7979], isInterchange: true },
        { id: 'mrt1-badda', name: 'Badda', coords: [90.4252, 23.7794] },
        { id: 'mrt1-rampura', name: 'Rampura', coords: [90.4216, 23.7622] },
        { id: 'mrt1-malibagh', name: 'Malibagh', coords: [90.4126, 23.7478] },
        { id: 'mrt1-rajarbagh', name: 'Rajarbagh', coords: [90.4162, 23.7392] },
        { id: 'mrt1-kamalapur', name: 'Kamalapur', coords: [90.4264, 23.7314], isInterchange: true },
      ],
      MRT_1_AIRPORT_PATH
    ),
  },
  {
    id: 'mrt-1-purbachal',
    code: 'MRT-1P',
    name: 'MRT Line 1 (Purbachal Branch)',
    hexColor: '#10B981',
    rgbDark: [16, 185, 129],
    rgbDay: [5, 150, 105],
    elevationMeters: 15,
    oneWayMinutes: 18,
    peakHeadwayMin: 6.5,
    path: MRT_1_PURBACHAL_PATH,
    stations: buildStations(
      'mrt-1-purbachal',
      [
        { id: 'mrt1p-notun-bazar', name: 'Notun Bazar', coords: [90.4256, 23.7979], isInterchange: true },
        { id: 'mrt1p-bashundhara', name: 'Bashundhara', coords: [90.4368, 23.8148] },
        { id: 'mrt1p-mastul', name: 'Mastul', coords: [90.4648, 23.8296] },
        { id: 'mrt1p-purbachal-center', name: 'Purbachal Center', coords: [90.5012, 23.8414] },
        { id: 'mrt1p-purbachal', name: 'Purbachal', coords: [90.5175, 23.8458] },
      ],
      MRT_1_PURBACHAL_PATH
    ),
  },
  {
    id: 'mrt-5n',
    code: 'MRT-5N',
    name: 'MRT Line 5 (Northern)',
    hexColor: '#F59E0B',
    rgbDark: [245, 158, 11],
    rgbDay: [217, 119, 6],
    elevationMeters: 14,
    oneWayMinutes: 30,
    peakHeadwayMin: 5.5,
    path: MRT_5N_PATH,
    stations: buildStations(
      'mrt-5n',
      [
        { id: 'mrt5n-hemayetpur', name: 'Hemayetpur', coords: [90.2735, 23.7945] },
        { id: 'mrt5n-aminbazar', name: 'Aminbazar', coords: [90.3316, 23.7862] },
        { id: 'mrt5n-gabtoli', name: 'Gabtoli', coords: [90.3446, 23.7837], isInterchange: true },
        { id: 'mrt5n-mirpur1', name: 'Mirpur 1', coords: [90.3536, 23.7985] },
        { id: 'mrt5n-mirpur10', name: 'Mirpur 10', coords: [90.3688, 23.8071], isInterchange: true },
        { id: 'mrt5n-mirpur14', name: 'Mirpur 14', coords: [90.3866, 23.8004] },
        { id: 'mrt5n-kachukhet', name: 'Kachukhet', coords: [90.3916, 23.7972] },
        { id: 'mrt5n-banani', name: 'Banani', coords: [90.4052, 23.7938] },
        { id: 'mrt5n-gulshan2', name: 'Gulshan 2', coords: [90.4143, 23.7946] },
        { id: 'mrt5n-notun-bazar', name: 'Notun Bazar', coords: [90.4256, 23.7979], isInterchange: true },
        { id: 'mrt5n-vatara', name: 'Vatara', coords: [90.4368, 23.7984] },
      ],
      MRT_5N_PATH
    ),
  },
  {
    id: 'mrt-5s',
    code: 'MRT-5S',
    name: 'MRT Line 5 (Southern)',
    hexColor: '#A855F7',
    rgbDark: [168, 85, 247],
    rgbDay: [126, 34, 206],
    elevationMeters: 13,
    oneWayMinutes: 26,
    peakHeadwayMin: 5.5,
    path: MRT_5S_PATH,
    stations: buildStations(
      'mrt-5s',
      [
        { id: 'mrt5s-gabtoli', name: 'Gabtoli', coords: [90.3446, 23.7837], isInterchange: true },
        { id: 'mrt5s-technical', name: 'Technical', coords: [90.3526, 23.7814] },
        { id: 'mrt5s-kallyanpur', name: 'Kallyanpur', coords: [90.3602, 23.7784] },
        { id: 'mrt5s-shyamoli', name: 'Shyamoli', coords: [90.3658, 23.7736] },
        { id: 'mrt5s-asad-gate', name: 'Asad Gate', coords: [90.3728, 23.7606] },
        { id: 'mrt5s-dhanmondi', name: 'Dhanmondi 27/32', coords: [90.3762, 23.7538] },
        { id: 'mrt5s-karwan-bazar', name: 'Karwan Bazar', coords: [90.3931, 23.7510], isInterchange: true },
        { id: 'mrt5s-hatirjheel', name: 'Hatirjheel', coords: [90.4126, 23.7624] },
        { id: 'mrt5s-south-badda', name: 'South Badda', coords: [90.4214, 23.7686] },
        { id: 'mrt5s-aftabnagar', name: 'Aftabnagar', coords: [90.4328, 23.7652] },
        { id: 'mrt5s-dasherkandi', name: 'Dasherkandi', coords: [90.4658, 23.7548] },
      ],
      MRT_5S_PATH
    ),
  },
  {
    id: 'mrt-2',
    code: 'MRT-2',
    name: 'MRT Line 2 (Gabtoli – Chittagong Rd)',
    hexColor: '#F43F5E',
    rgbDark: [244, 63, 94],
    rgbDay: [190, 18, 60],
    elevationMeters: 16,
    oneWayMinutes: 36,
    peakHeadwayMin: 6.0,
    path: MRT_2_PATH,
    stations: buildStations(
      'mrt-2',
      [
        { id: 'mrt2-gabtoli', name: 'Gabtoli', coords: [90.3446, 23.7837], isInterchange: true },
        { id: 'mrt2-mohammadpur', name: 'Mohammadpur', coords: [90.3586, 23.7642] },
        { id: 'mrt2-satmasjid', name: 'Satmasjid / Dhanmondi', coords: [90.3718, 23.7458] },
        { id: 'mrt2-new-market', name: 'New Market', coords: [90.3835, 23.7336] },
        { id: 'mrt2-azimpur', name: 'Azimpur', coords: [90.3862, 23.7278] },
        { id: 'mrt2-kamalapur', name: 'Kamalapur', coords: [90.4264, 23.7314], isInterchange: true },
        { id: 'mrt2-jatrabari', name: 'Jatrabari', coords: [90.4352, 23.7098] },
        { id: 'mrt2-signboard', name: 'Signboard', coords: [90.4864, 23.6968] },
        { id: 'mrt2-ctg-road', name: 'Chittagong Road', coords: [90.5112, 23.6964] },
      ],
      MRT_2_PATH
    ),
  },
  {
    id: 'mrt-4',
    code: 'MRT-4',
    name: 'MRT Line 4 (Kamalapur – Narayanganj)',
    hexColor: '#06B6D4',
    rgbDark: [6, 182, 212],
    rgbDay: [14, 116, 144],
    elevationMeters: 11,
    oneWayMinutes: 26,
    peakHeadwayMin: 7.0,
    path: MRT_4_PATH,
    stations: buildStations(
      'mrt-4',
      [
        { id: 'mrt4-kamalapur', name: 'Kamalapur', coords: [90.4264, 23.7314], isInterchange: true },
        { id: 'mrt4-sayedabad', name: 'Sayedabad', coords: [90.4288, 23.7214] },
        { id: 'mrt4-jatrabari', name: 'Jatrabari', coords: [90.4352, 23.7098] },
        { id: 'mrt4-chashara', name: 'Chashara', coords: [90.4914, 23.6438] },
        { id: 'mrt4-narayanganj', name: 'Narayanganj', coords: [90.5026, 23.6238] },
      ],
      MRT_4_PATH
    ),
  },
];

const MASTER_LINE_BY_ID = new Map<MetroLineId, MetroMasterLineDef>(
  DHAKA_METRO_MASTER_LINES.map((l) => [l.id, l])
);

const MASTER_LINE_MEASURES = new Map<
  MetroLineId,
  { cumulativeKm: number[]; totalKm: number }
>(
  DHAKA_METRO_MASTER_LINES.map((l) => [l.id, measureLocalPolyline(l.path)])
);

export function getMetroLineRgb(
  lineId: MetroLineId,
  mode: VisualMode
): [number, number, number] {
  if (lineId === 'mrt-6') {
    return mode === 'daylight' ? [2, 132, 199] : [56, 189, 248];
  }
  const def = MASTER_LINE_BY_ID.get(lineId);
  if (!def) return [56, 189, 248];
  return mode === 'daylight' ? def.rgbDay : def.rgbDark;
}

/**
 * Split any polyline into evenly spaced 3D dash segments (zero PathStyleExtension dependency,
 * crisp & reliable across all WebGL backends including SwiftShader).
 */
export function buildDashedPolylineSegments(
  path: LngLat[],
  dashKm: number,
  gapKm: number,
  zMeters: number
): LngLatZ[][] {
  const { cumulativeKm, totalKm } = measureLocalPolyline(path);
  const segments: LngLatZ[][] = [];
  const stride = dashKm + gapKm;

  for (let km = 0; km < totalKm; km += stride) {
    const startKm = km;
    const endKm = Math.min(totalKm, km + dashKm);
    if (endKm - startKm < 0.025) continue;

    const f0 = startKm / totalKm;
    const f1 = endKm / totalKm;
    const midF = (f0 + f1) * 0.5;
    const p0 = sampleLocalPolyline(path, cumulativeKm, totalKm, f0).position;
    const pm = sampleLocalPolyline(path, cumulativeKm, totalKm, midF).position;
    const p1 = sampleLocalPolyline(path, cumulativeKm, totalKm, f1).position;
    segments.push([
      [p0[0], p0[1], zMeters],
      [pm[0], pm[1], zMeters],
      [p1[0], p1[1], zMeters],
    ]);
  }
  return segments;
}

export interface MasterDashedSegment {
  id: string;
  lineId: MetroLineId;
  path: LngLatZ[];
}

export interface MasterSolidCorridor {
  id: string;
  lineId: MetroLineId;
  path3d: LngLatZ[];
}

export const PRECOMPUTED_MRT6_EXT_DASHED: MasterDashedSegment[] =
  buildDashedPolylineSegments(
    MRT_LINE_6_KAMALAPUR_EXTENSION_PATH,
    0.13,
    0.09,
    MRT_ELEVATION_METERS
  ).map((path, idx) => ({
    id: `mrt6-ext-dash-${idx}`,
    lineId: 'mrt-6' as const,
    path,
  }));

export const PRECOMPUTED_MRT6_EXT_SOLID_3D: LngLatZ[] =
  MRT_LINE_6_KAMALAPUR_EXTENSION_PATH.map(([lng, lat]) => [
    lng,
    lat,
    MRT_ELEVATION_METERS,
  ]);

export const PRECOMPUTED_MASTER_DASHED_SEGMENTS: MasterDashedSegment[] =
  DHAKA_METRO_MASTER_LINES.flatMap((line) =>
    buildDashedPolylineSegments(
      line.path,
      0.24,
      0.16,
      line.elevationMeters
    ).map((path, idx) => ({
      id: `${line.id}-dash-${idx}`,
      lineId: line.id,
      path,
    }))
  );

export const PRECOMPUTED_MASTER_SOLID_CORRIDORS: MasterSolidCorridor[] =
  DHAKA_METRO_MASTER_LINES.map((line) => ({
    id: `${line.id}-solid`,
    lineId: line.id,
    path3d: line.path.map(([lng, lat]) => [lng, lat, line.elevationMeters]),
  }));

export const ALL_MASTER_PLAN_STATIONS: MetroMasterStation[] =
  DHAKA_METRO_MASTER_LINES.flatMap((l) =>
    l.stations.filter((st) => !st.isInterchange)
  );

/**
 * Sample curved track arc for any Master Plan metro line between [fStart, fEnd].
 */
function sampleMasterArc(
  line: MetroMasterLineDef,
  fStart: number,
  fEnd: number,
  steps: number,
  zHeight: number
): LngLatZ[] {
  const m = MASTER_LINE_MEASURES.get(line.id)!;
  const pts: LngLatZ[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const f = Math.max(0, Math.min(1, fStart + (fEnd - fStart) * t));
    const s = sampleLocalPolyline(line.path, m.cumulativeKm, m.totalKm, f);
    pts.push([s.position[0], s.position[1], zHeight]);
  }
  return pts;
}

/**
 * Evaluate smooth bidirectional elongated ray-trains across ALL planned Master Plan lines
 * (MRT-1 Airport, MRT-1 Purbachal, MRT-5N, MRT-5S, MRT-2, MRT-4) in `2033 Full MRT` Vision mode.
 * Emits strictly elongated glowing bodies + multi-segment fading tails (ZERO balls/circles).
 */
export function evaluateVision2033MrtTrains(
  minutesOfDay: number,
  dayOfWeek: number
): LiveMasterMrtTrainRibbon[] {
  const m = normalizeDayMinutes(minutesOfDay);
  const isFriday = ((dayOfWeek % 7) + 7) % 7 === 5;

  // Full 2033 Metro operates 06:00–23:30 Sat–Thu, and 07:30–23:30 Fri (expanded full-day Vision service)
  const serviceStart = isFriday ? 7 * 60 + 30 : 6 * 60;
  const serviceEnd = 23 * 60 + 30;
  if (m < serviceStart || m > serviceEnd) {
    return [];
  }

  const inPeak =
    (m >= 7 * 60 + 30 && m <= 10 * 60 + 30) ||
    (m >= 16 * 60 + 30 && m <= 20 * 60 + 30);
  const headwayScale = inPeak ? 1.0 : m >= 21 * 60 + 30 || m < 7 * 60 ? 1.85 : 1.35;

  const trains: LiveMasterMrtTrainRibbon[] = [];
  const tailBucketCount = 7;

  for (let lineIdx = 0; lineIdx < DHAKA_METRO_MASTER_LINES.length; lineIdx++) {
    const line = DHAKA_METRO_MASTER_LINES[lineIdx];
    const measure = MASTER_LINE_MEASURES.get(line.id)!;
    const headway = Number((line.peakHeadwayMin * headwayScale).toFixed(2));
    const oneWay = line.oneWayMinutes;
    const trainZ = line.elevationMeters + 1.3;

    // Consistent ~220m visual train consist length regardless of total corridor length
    const bodyFrac = Math.min(0.022, Math.max(0.0085, 0.24 / measure.totalKm));
    const tailFracBase = Math.min(0.072, Math.max(0.032, 0.85 / measure.totalKm));

    for (const direction of ['forward', 'reverse'] as const) {
      const isFwd = direction === 'forward';
      const dirSign = isFwd ? 1 : -1;
      const phaseOffset = lineIdx * 1.37 + (isFwd ? 0 : headway * 0.48);

      // Compute active departures whose trips currently span `m`
      const firstIdx = Math.max(
        0,
        Math.floor((m - oneWay - serviceStart - phaseOffset) / headway)
      );
      const lastIdx = Math.floor((m - serviceStart - phaseOffset) / headway);

      for (let depIdx = firstIdx; depIdx <= lastIdx; depIdx++) {
        const depMin = serviceStart + phaseOffset + depIdx * headway;
        if (depMin < serviceStart || depMin > serviceEnd - 5) continue;
        const elapsed = m - depMin;
        if (elapsed < 0 || elapsed > oneWay) continue;

        const rawFrac = elapsed / oneWay;
        // Brief gentle station-dwell deceleration near each intermediate station
        let status: 'DWELLING' | 'CRUISING' | 'APPROACHING' = 'CRUISING';
        let speedKmh = 68;
        for (const st of line.stations) {
          const dFrac = Math.abs(rawFrac - st.trackFraction);
          if (dFrac < 0.006) {
            status = 'DWELLING';
            speedKmh = 0;
            break;
          } else if (dFrac < 0.024) {
            status = 'APPROACHING';
            speedKmh = 32;
          }
        }

        const headF = isFwd ? rawFrac : 1 - rawFrac;
        const tailBodyEndF = Math.max(0, Math.min(1, headF - dirSign * bodyFrac));
        const headSample = sampleLocalPolyline(
          line.path,
          measure.cumulativeKm,
          measure.totalKm,
          headF
        );
        const bearing = isFwd
          ? headSample.bearing
          : (headSample.bearing + 180) % 360;

        const bodyPath = sampleMasterArc(line, tailBodyEndF, headF, 5, trainZ);
        const tailTotal = status === 'DWELLING' ? tailFracBase * 0.35 : tailFracBase;
        const tailSegments: (MrtTailSegment & { lineId: MetroLineId })[] = [];

        for (let b = 0; b < tailBucketCount; b++) {
          const s0 = tailBodyEndF - dirSign * (tailTotal * (b / tailBucketCount));
          const s1 =
            tailBodyEndF - dirSign * (tailTotal * ((b + 1) / tailBucketCount));
          const c0 = Math.max(0, Math.min(1, s0));
          const c1 = Math.max(0, Math.min(1, s1));
          if (Math.abs(c1 - c0) < 0.00025) continue;
          tailSegments.push({
            lineId: line.id,
            path: sampleMasterArc(line, c0, c1, 2, trainZ - 0.25),
            fadeIndex: b / (tailBucketCount - 1),
          });
        }

        trains.push({
          id: `${line.id}-${isFwd ? 'F' : 'R'}-${depIdx}`,
          lineId: line.id,
          lineCode: line.code,
          direction,
          bodyPath,
          tailSegments,
          position: [headSample.position[0], headSample.position[1], trainZ],
          bearing,
          speedKmh,
          status,
        });
      }
    }
  }

  return trains;
}
