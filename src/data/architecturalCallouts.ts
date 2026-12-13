import type { LngLat, MetroEraMode } from '../types/simulation';

export interface DhakaArchitecturalCallout {
  id: string;
  label: string;
  coords: LngLat;
  /** Subtle geometric landmark badge (e.g. Louis Kahn Jatiya Sangsad) */
  isLandmark?: boolean;
  /** Display priority (higher wins collision tie-breaks) */
  priority: number;
}

export interface CountryHubCallout {
  id: string;
  label: string;
  coords: LngLat;
  tier: 'capital' | 'metro' | 'coastal' | 'infra';
  priority: number;
}

export interface CinemaReelShot {
  index: number;
  id: string;
  startSec: number;
  endSec: number;
  caption: string;
  subcaption: string;
  startCamera: {
    center: LngLat;
    zoom: number;
    pitch: number;
    bearing: number;
  };
  endCamera: {
    center: LngLat;
    zoom: number;
    pitch: number;
    bearing: number;
  };
  /** Optional BST minute-of-day to ignite (e.g., 18:30 BST evening rush = 1110) */
  targetMinutes?: number;
  /** Optional Metro Era flip mid-flight */
  targetEra?: MetroEraMode;
}

/**
 * 9 curated ultra-minimal architectural floating callouts for Dhaka
 * + Jatiya Sangsad Parliament geometric landmark accent.
 */
export const DHAKA_ARCHITECTURAL_CALLOUTS: DhakaArchitecturalCallout[] = [
  { id: 'dhk-farmgate', label: 'FARMGATE', coords: [90.3895, 23.7573], priority: 10 },
  { id: 'dhk-karwan', label: 'KARWAN BAZAR', coords: [90.3931, 23.7510], priority: 9 },
  { id: 'dhk-hatirjheel', label: 'HATIRJHEEL', coords: [90.4066, 23.7547], priority: 10 },
  { id: 'dhk-gulshan', label: 'GULSHAN', coords: [90.4152, 23.7925], priority: 10 },
  { id: 'dhk-banani', label: 'BANANI', coords: [90.4043, 23.7937], priority: 8 },
  { id: 'dhk-sangsad', label: 'JATIYA SANGSAD', coords: [90.3785, 23.7625], isLandmark: true, priority: 9 },
  { id: 'dhk-dhanmondi', label: 'DHANMONDI', coords: [90.3742, 23.7461], priority: 8 },
  { id: 'dhk-motijheel', label: 'MOTIJHEEL', coords: [90.4173, 23.7277], priority: 9 },
  { id: 'dhk-mirpur10', label: 'MIRPUR 10', coords: [90.3688, 23.8071], priority: 8 },
  { id: 'dhk-uttara', label: 'UTTARA', coords: [90.3910, 23.8728], priority: 7 },
];

/**
 * 8 clean country-scale architectural hubs revealed smoothly when zooming out (zoom < 10.2).
 */
export const COUNTRY_HUB_CALLOUTS: CountryHubCallout[] = [
  { id: 'bd-dhaka', label: 'DHAKA', coords: [90.4125, 23.8103], tier: 'capital', priority: 10 },
  { id: 'bd-chattogram', label: 'CHATTOGRAM', coords: [91.8317, 22.3569], tier: 'metro', priority: 9 },
  { id: 'bd-sylhet', label: 'SYLHET', coords: [91.8687, 24.8949], tier: 'metro', priority: 9 },
  { id: 'bd-rajshahi', label: 'RAJSHAHI', coords: [88.6042, 24.3745], tier: 'metro', priority: 9 },
  { id: 'bd-khulna', label: 'KHULNA', coords: [89.5403, 22.8456], tier: 'metro', priority: 9 },
  { id: 'bd-coxsbazar', label: "COX'S BAZAR", coords: [91.9847, 21.4272], tier: 'coastal', priority: 8 },
  { id: 'bd-padma', label: 'PADMA BRIDGE', coords: [90.2625, 23.4460], tier: 'infra', priority: 8 },
  { id: 'bd-jamuna', label: 'JAMUNA BRIDGE', coords: [89.7811, 24.3992], tier: 'infra', priority: 8 },
];

export const CINEMA_REEL_DURATION_SEC = 22;

/**
 * 22-second 4-shot Director's Cut Cinema Reel choreography.
 */
export const CINEMA_REEL_SHOTS: CinemaReelShot[] = [
  {
    index: 0,
    id: 'shot-farmgate-mrt6',
    startSec: 0,
    endSec: 5.5,
    caption: 'FARMGATE · MRT-6 ELEVATED',
    subcaption: 'Low 3D glide over elevated viaduct & arterial streams',
    startCamera: {
      center: [90.3898, 23.7582],
      zoom: 14.25,
      pitch: 68,
      bearing: -16,
    },
    endCamera: {
      center: [90.3948, 23.7518],
      zoom: 14.0,
      pitch: 68,
      bearing: 6,
    },
    targetEra: '2026',
  },
  {
    index: 1,
    id: 'shot-hatirjheel-gulshan',
    startSec: 5.5,
    endSec: 11.0,
    caption: 'HATIRJHEEL & GULSHAN · 18:30 RUSH',
    subcaption: 'Evening rush micro-particle streams across luminous lakes',
    startCamera: {
      center: [90.4055, 23.7585],
      zoom: 13.75,
      pitch: 66,
      bearing: 16,
    },
    endCamera: {
      center: [90.4138, 23.7825],
      zoom: 13.45,
      pitch: 65,
      bearing: 42,
    },
    targetMinutes: 18 * 60 + 30,
  },
  {
    index: 2,
    id: 'shot-2033-full-mrt',
    startSec: 11.0,
    endSec: 16.5,
    caption: '2033 FULL MRT VISION IGNITION',
    subcaption: 'All 6 Dhaka Metro lines & ray trains live simultaneously',
    startCamera: {
      center: [90.4025, 23.7680],
      zoom: 12.6,
      pitch: 60,
      bearing: -10,
    },
    endCamera: {
      center: [90.3955, 23.7610],
      zoom: 11.95,
      pitch: 56,
      bearing: -26,
    },
    targetMinutes: 18 * 60 + 30,
    targetEra: '2033',
  },
  {
    index: 3,
    id: 'shot-bangladesh-godseye',
    startSec: 16.5,
    endSec: 22.0,
    caption: "BANGLADESH · GOD'S-EYE NETWORK",
    subcaption: 'N1–N8 highway streams & intercity railway comets',
    startCamera: {
      center: [90.38, 23.74],
      zoom: 9.2,
      pitch: 42,
      bearing: -12,
    },
    endCamera: {
      center: [90.35, 23.82],
      zoom: 5.55,
      pitch: 22,
      bearing: 0,
    },
    targetEra: '2033',
  },
];

function easeInOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export interface EvaluatedCinemaReelFrame {
  finished: boolean;
  progress: number;
  shot: CinemaReelShot;
  shotIndex: number;
  totalShots: number;
  camera: {
    center: LngLat;
    zoom: number;
    pitch: number;
    bearing: number;
  };
}

/**
 * Pure deterministic evaluator for the 22-second 4-shot Cinema Reel tour.
 */
export function evaluateCinemaReelState(elapsedSec: number): EvaluatedCinemaReelFrame {
  const clamped = Math.max(0, Math.min(CINEMA_REEL_DURATION_SEC, elapsedSec));
  const finished = elapsedSec >= CINEMA_REEL_DURATION_SEC;

  const shot =
    CINEMA_REEL_SHOTS.find((s) => clamped >= s.startSec && clamped < s.endSec) ??
    CINEMA_REEL_SHOTS[CINEMA_REEL_SHOTS.length - 1];

  const shotSpan = Math.max(0.001, shot.endSec - shot.startSec);
  const localT = easeInOutCubic((clamped - shot.startSec) / shotSpan);

  const lerp = (a: number, b: number) => a + (b - a) * localT;

  return {
    finished,
    progress: Number((clamped / CINEMA_REEL_DURATION_SEC).toFixed(4)),
    shot,
    shotIndex: shot.index,
    totalShots: CINEMA_REEL_SHOTS.length,
    camera: {
      center: [
        lerp(shot.startCamera.center[0], shot.endCamera.center[0]),
        lerp(shot.startCamera.center[1], shot.endCamera.center[1]),
      ],
      zoom: lerp(shot.startCamera.zoom, shot.endCamera.zoom),
      pitch: lerp(shot.startCamera.pitch, shot.endCamera.pitch),
      bearing: lerp(shot.startCamera.bearing, shot.endCamera.bearing),
    },
  };
}
