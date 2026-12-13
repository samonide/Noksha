import type { LngLat, MrtStation } from '../types/simulation';

/**
 * OpenFreeMap vector styles — 100% free, zero API keys, zero view limits.
 */
export const MAP_STYLES = {
  obsidian: 'https://tiles.openfreemap.org/styles/dark',
  blueprint: 'https://tiles.openfreemap.org/styles/fiord',
  daylight: 'https://tiles.openfreemap.org/styles/positron',
} as const;

/**
 * Cinematic Hero Launch Camera framed over Karwan Bazar – Farmgate – Hatirjheel – Gulshan
 * so Dhaka's 3D skyline, reflective water, MRT-6 viaduct & additive traffic pop on frame 1.
 */
export const DHAKA_GOD_EYE_CAMERA = {
  center: [90.3985, 23.7605] as LngLat,
  zoom: 13.5,
  pitch: 66,
  bearing: -18,
};

export const MRT_ELEVATION_METERS = 18;

/**
 * Dhaka MRT Line 6 — all 16 elevated stations from Uttara North to Motijheel.
 */
export const MRT_LINE_6_STATIONS: MrtStation[] = [
  { id: 'mrt-uttara-north', name: 'Uttara North', code: 'UN', coords: [90.3673, 23.8693], trackFraction: 0.0 },
  { id: 'mrt-uttara-center', name: 'Uttara Center', code: 'UC', coords: [90.3652, 23.8596], trackFraction: 0.056 },
  { id: 'mrt-uttara-south', name: 'Uttara South', code: 'US', coords: [90.3631, 23.8458], trackFraction: 0.132 },
  { id: 'mrt-pallabi', name: 'Pallabi', code: 'PL', coords: [90.3642, 23.8261], trackFraction: 0.242 },
  { id: 'mrt-mirpur-11', name: 'Mirpur 11', code: 'M11', coords: [90.3654, 23.8191], trackFraction: 0.281 },
  { id: 'mrt-mirpur-10', name: 'Mirpur 10', code: 'M10', coords: [90.3688, 23.8071], trackFraction: 0.349 },
  { id: 'mrt-kazipara', name: 'Kazipara', code: 'KZ', coords: [90.3719, 23.7998], trackFraction: 0.391 },
  { id: 'mrt-shewrapara', name: 'Shewrapara', code: 'SW', coords: [90.3754, 23.7911], trackFraction: 0.443 },
  { id: 'mrt-agargaon', name: 'Agargaon', code: 'AG', coords: [90.3788, 23.7785], trackFraction: 0.515 },
  { id: 'mrt-bijoy-sarani', name: 'Bijoy Sarani', code: 'BS', coords: [90.3887, 23.7662], trackFraction: 0.608 },
  { id: 'mrt-farmgate', name: 'Farmgate', code: 'FG', coords: [90.3895, 23.7573], trackFraction: 0.658 },
  { id: 'mrt-karwan-bazar', name: 'Karwan Bazar', code: 'KB', coords: [90.3931, 23.7510], trackFraction: 0.698 },
  { id: 'mrt-shahbagh', name: 'Shahbagh', code: 'SB', coords: [90.3958, 23.7389], trackFraction: 0.768 },
  { id: 'mrt-dhaka-univ', name: 'Dhaka University', code: 'DU', coords: [90.3964, 23.7318], trackFraction: 0.808 },
  { id: 'mrt-secretariat', name: 'Bangladesh Secretariat', code: 'SC', coords: [90.4079, 23.7305], trackFraction: 0.896 },
  { id: 'mrt-motijheel', name: 'Motijheel', code: 'MJ', coords: [90.4173, 23.7277], trackFraction: 1.0 },
];

/**
 * Exact station-to-station elevated viaduct alignment following Begum Rokeya Ave,
 * Bijoy Sarani, Kazi Nazrul Islam Ave, Shahbagh, TSC, Bangladesh Secretariat, and Motijheel.
 */
export const MRT_LINE_6_PATH: LngLat[] = [
  [90.3673, 23.8693], // Uttara North
  [90.3663, 23.8645],
  [90.3652, 23.8596], // Uttara Center
  [90.3641, 23.8528],
  [90.3631, 23.8458], // Uttara South
  [90.3632, 23.8364],
  [90.3642, 23.8261], // Pallabi
  [90.3654, 23.8191], // Mirpur 11
  [90.3669, 23.8130],
  [90.3688, 23.8071], // Mirpur 10
  [90.3719, 23.7998], // Kazipara
  [90.3754, 23.7911], // Shewrapara
  [90.3774, 23.7848],
  [90.3788, 23.7785], // Agargaon
  [90.3802, 23.7734],
  [90.3822, 23.7690],
  [90.3855, 23.7668],
  [90.3887, 23.7662], // Bijoy Sarani
  [90.3892, 23.7618],
  [90.3895, 23.7573], // Farmgate
  [90.3915, 23.7540],
  [90.3931, 23.7510], // Karwan Bazar
  [90.3948, 23.7450],
  [90.3958, 23.7389], // Shahbagh
  [90.3964, 23.7318], // Dhaka University (TSC)
  [90.3988, 23.7294], // Doel Chattar curve
  [90.4024, 23.7298], // High Court / Curzon
  [90.4054, 23.7305], // Topkhana Rd
  [90.4079, 23.7305], // Bangladesh Secretariat
  [90.4112, 23.7301], // Zero Point / Press Club
  [90.4148, 23.7290], // Dainik Bangla
  [90.4173, 23.7277], // Motijheel Shapla Chattar
];
