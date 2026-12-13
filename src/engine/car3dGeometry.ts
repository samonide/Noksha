import type { LngLat } from '../types/simulation';

export interface SculptedCarPartPolygon {
  id: string;
  polygon: LngLat[];
  baseElevation: number;
  extrusionHeight: number;
  kind: 'shadow' | 'chassis' | 'cabin' | 'roof' | 'headlight' | 'taillight';
}

const DEG_TO_RAD = Math.PI / 180;

/**
 * Project local car-frame coordinates (rightMeters, forwardMeters) into world [lng, lat]
 * around `center` oriented along `bearingDeg` (clockwise from North).
 */
export function projectCarPoint(
  center: LngLat,
  bearingDeg: number,
  rightM: number,
  forwardM: number
): LngLat {
  const rad = bearingDeg * DEG_TO_RAD;
  const sinB = Math.sin(rad);
  const cosB = Math.cos(rad);

  const eastM = forwardM * sinB + rightM * cosB;
  const northM = forwardM * cosB - rightM * sinB;

  const cosLat = Math.max(0.2, Math.cos(center[1] * DEG_TO_RAD));
  const dLng = eastM / (111320 * cosLat);
  const dLat = northM / 110574;

  return [center[0] + dLng, center[1] + dLat];
}

function projectPoly(
  center: LngLat,
  bearingDeg: number,
  localPts: [number, number][]
): LngLat[] {
  return localPts.map(([r, f]) => projectCarPoint(center, bearingDeg, r, f));
}

/**
 * Build a bold, sculptural multi-part 3D Car (~35% larger & sharper silhouette for 66° chase-cam):
 * - Ground contact halo / shadow
 * - Sculpted aerodynamic chassis (tapered hood, wheel arches & rear deck)
 * - Smoked-glass upper cabin greenhouse
 * - Metallic contrasting roof cap for immediate 3D depth
 * - Dual warm-white forward headlight cones (#FEF3C7)
 * - Glowing crimson rear taillight bar (#EF4444)
 */
export function buildSculpted3DCarGeometry(
  center: LngLat,
  bearingDeg: number,
  scale = 1.0
): SculptedCarPartPolygon[] {
  // Wave 2 QA refinement: 1.35× sculptural boost so car reads unmistakably inside street canyons
  const s = Math.max(0.5, scale) * 1.35;

  // Ground contact shadow footprint
  const shadowPoly = projectPoly(center, bearingDeg, [
    [-4.1 * s, 8.2 * s],
    [4.1 * s, 8.2 * s],
    [4.4 * s, -8.4 * s],
    [-4.4 * s, -8.4 * s],
  ]);

  // Lower sculpted aerodynamic chassis (tapered nose, flared flanks, crisp rear bumper)
  const chassisPoly = projectPoly(center, bearingDeg, [
    [-2.5 * s, 7.9 * s],
    [2.5 * s, 7.9 * s],
    [3.55 * s, 4.7 * s],
    [3.65 * s, -6.3 * s],
    [2.9 * s, -7.7 * s],
    [-2.9 * s, -7.7 * s],
    [-3.65 * s, -6.3 * s],
    [-3.55 * s, 4.7 * s],
  ]);

  // Smoked-glass upper cabin / panoramic windshield greenhouse
  const cabinPoly = projectPoly(center, bearingDeg, [
    [-2.5 * s, 3.1 * s],
    [2.5 * s, 3.1 * s],
    [2.65 * s, -4.1 * s],
    [-2.65 * s, -4.1 * s],
  ]);

  // Crisp metallic roof panel resting atop cabin for unmistakable architectural 3D car silhouette
  const roofPoly = projectPoly(center, bearingDeg, [
    [-2.05 * s, 1.3 * s],
    [2.05 * s, 1.3 * s],
    [2.15 * s, -2.9 * s],
    [-2.15 * s, -2.9 * s],
  ]);

  // Left & Right warm-white forward headlight cones projecting ahead of the front bumper
  const leftHeadlight = projectPoly(center, bearingDeg, [
    [-2.7 * s, 7.8 * s],
    [-1.0 * s, 7.8 * s],
    [-0.3 * s, 24.5 * s],
    [-6.8 * s, 24.5 * s],
  ]);

  const rightHeadlight = projectPoly(center, bearingDeg, [
    [1.0 * s, 7.8 * s],
    [2.7 * s, 7.8 * s],
    [6.8 * s, 24.5 * s],
    [0.3 * s, 24.5 * s],
  ]);

  // Glowing crimson rear taillight bar across the trunk edge
  const taillightBar = projectPoly(center, bearingDeg, [
    [-3.15 * s, -7.3 * s],
    [3.15 * s, -7.3 * s],
    [2.85 * s, -9.0 * s],
    [-2.85 * s, -9.0 * s],
  ]);

  return [
    {
      id: 'car-shadow',
      polygon: shadowPoly,
      baseElevation: 0.3,
      extrusionHeight: 0.6,
      kind: 'shadow',
    },
    {
      id: 'car-headlight-l',
      polygon: leftHeadlight,
      baseElevation: 1.4,
      extrusionHeight: 1.1,
      kind: 'headlight',
    },
    {
      id: 'car-headlight-r',
      polygon: rightHeadlight,
      baseElevation: 1.4,
      extrusionHeight: 1.1,
      kind: 'headlight',
    },
    {
      id: 'car-chassis',
      polygon: chassisPoly,
      baseElevation: 1.0,
      extrusionHeight: 5.2 * s,
      kind: 'chassis',
    },
    {
      id: 'car-cabin',
      polygon: cabinPoly,
      baseElevation: 5.9 * s,
      extrusionHeight: 3.6 * s,
      kind: 'cabin',
    },
    {
      id: 'car-roof',
      polygon: roofPoly,
      baseElevation: 9.2 * s,
      extrusionHeight: 1.0 * s,
      kind: 'roof',
    },
    {
      id: 'car-taillight',
      polygon: taillightBar,
      baseElevation: 2.5 * s,
      extrusionHeight: 2.4 * s,
      kind: 'taillight',
    },
  ];
}
