import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { MapboxOverlay } from '@deck.gl/mapbox';
import { ColumnLayer, PathLayer, PolygonLayer, ScatterplotLayer } from '@deck.gl/layers';
import { TripsLayer } from '@deck.gl/geo-layers';
import {
  COUNTRY_HUB_CALLOUTS,
  DHAKA_ARCHITECTURAL_CALLOUTS,
  evaluateCinemaReelState,
} from '../data/architecturalCallouts';
import {
  BANGLADESH_MAX_BOUNDS,
  buildBangladeshBorderLineGeoJson,
  buildBangladeshInvertedMaskGeoJson,
} from '../data/bangladeshBorder';
import {
  DHAKA_GOD_EYE_CAMERA,
  MAP_STYLES,
  MRT_ELEVATION_METERS,
  MRT_LINE_6_PATH,
  MRT_LINE_6_STATIONS,
} from '../data/bangladeshNetwork';
import {
  BANGLADESH_NATIONAL_HIGHWAYS,
  buildNationalHighwayStreams,
  evaluateHighwayChokepoints,
  getInitialNationalHighways,
  hydrateNationalHighwaysWithOsrm,
} from '../data/bangladeshHighways';
import {
  BANGLADESH_RAIL_CORRIDORS,
  BANGLADESH_RAIL_STATIONS,
  getRailCorridorHex,
  getRailCorridorRgb,
} from '../data/bangladeshRailways';
import {
  ALL_MASTER_PLAN_STATIONS,
  METRO_INTERCHANGE_HUBS,
  PRECOMPUTED_MASTER_DASHED_SEGMENTS,
  PRECOMPUTED_MASTER_SOLID_CORRIDORS,
  PRECOMPUTED_MRT6_EXT_DASHED,
  PRECOMPUTED_MRT6_EXT_SOLID_3D,
  evaluateVision2033MrtTrains,
  getMetroLineRgb,
  type MasterDashedSegment,
  type MasterSolidCorridor,
} from '../data/dhakaMetroNetwork';
import {
  getActiveDhakaHotzoneGlows,
  getAerialTrafficColors,
  getHotzoneGaussianWeight,
  getLocalCongestionAtCoord,
  getRushHourIntensity,
  type ActiveDhakaHotzoneGlow,
} from '../data/dhakaTrafficSchedule';
import {
  buildSculpted3DCarGeometry,
  type SculptedCarPartPolygon,
} from '../engine/car3dGeometry';
import {
  evaluateDmtclMrtService,
  getCurrentBstClock,
} from '../engine/mrtSchedule';
import {
  evaluateLiveBangladeshRailways,
  getNextDeparturesForStation,
} from '../engine/railwaySchedule';
import {
  getCongestionProfile,
  getModePalette,
  MINUTES_PER_DAY,
  TRAFFIC_LOOP_PERIOD,
} from '../engine/simulation';
import {
  buildRealRoadTrafficStreams,
  extractRealRoadSegments,
  type ExtractedRoadSegment,
  type RawVectorFeatureLike,
  type RealRoadTrafficStream,
} from '../engine/roadTrafficExtractor';
import {
  buildCongestionRouteSegments,
  evaluateLiveTripTelemetry,
  extractTripVehicleWake,
  getRouteRibbonColor,
} from '../engine/tripRouter';
import type {
  ActiveHighwayChokepoint,
  HighwayTrafficStream,
  LayerVisibility,
  LiveIntercityTrainRibbon,
  LiveMasterMrtTrainRibbon,
  LngLat,
  LngLatZ,
  MetroEraMode,
  MetroInterchangeHub,
  MetroMasterStation,
  MrtServiceSnapshot,
  NationalHighwayDef,
  PinPickMode,
  RailwayStation,
  SimSpeed,
  SimulatedTripRoute,
  TripLiveTelemetry,
  TripPreviewMode,
  VisualMode,
} from '../types/simulation';
import { isSoftwareWebGL } from '../utils/webgl';

maplibregl.setWorkerUrl(maplibreWorkerUrl);

export interface BangladeshMapHandle {
  flyToDhaka: () => void;
  flyToLocation: (
    coords: LngLat,
    options?: { zoom?: number; pitch?: number; bearing?: number; duration?: number }
  ) => void;
  jumpToCamera: (options: {
    center: LngLat;
    zoom: number;
    pitch: number;
    bearing: number;
  }) => void;
  fitTripRoute: (path: LngLat[]) => void;
  getContainer: () => HTMLDivElement | null;
  getCenterLabel: () => string;
  forceRenderFrame: () => void;
}

export interface CinemaReelHudUpdate {
  shotIndex: number;
  totalShots: number;
  caption: string;
  subcaption: string;
  progress: number;
  targetMinutes?: number;
  targetEra?: MetroEraMode;
  finished: boolean;
}

interface BangladeshMap3DProps {
  mode: VisualMode;
  metroEra: MetroEraMode;
  layers: LayerVisibility;
  monsoonRain: boolean;
  isPlaying: boolean;
  isLiveSynced: boolean;
  simSpeed: SimSpeed;
  cinemaReelActive: boolean;
  cinemaReelStartedAtRef: React.MutableRefObject<number>;
  /** Authoritative simulated minutes ref shared with App for smooth 60fps reading without 60Hz React state */
  simMinutesRef: React.MutableRefObject<number>;
  /** Authoritative BST day-of-week ref (0 = Sun .. 5 = Fri .. 6 = Sat) */
  dayOfWeekRef: React.MutableRefObject<number>;
  /** Trigger counter incremented when user scrubs the timeline or flips day manually */
  scrubVersion: number;
  activeTrip: SimulatedTripRoute | null;
  tripPreviewMode: TripPreviewMode;
  followedTrainId: string | null;
  pinPickMode: PinPickMode;
  draftOrigin: LngLat | null;
  draftDestination: LngLat | null;
  onTripPreviewModeChange: (nextMode: TripPreviewMode) => void;
  onSelectRailTrain: (train: LiveIntercityTrainRibbon) => void;
  onClearFollowTrain: () => void;
  onSelectStation: (station: RailwayStation) => void;
  onPickMapCoord: (coords: LngLat) => void;
  onCinemaReelUpdate: (update: CinemaReelHudUpdate) => void;
  onCancelCinemaReel: () => void;
  onSyncHud: (payload: {
    simMinutes: number;
    dayOfWeek: number;
    mrtService: MrtServiceSnapshot;
    visionMrtCount: number;
    activeRailTrains: LiveIntercityTrainRibbon[];
    followedTrain: LiveIntercityTrainRibbon | null;
    tripTelemetry: TripLiveTelemetry | null;
    centerLabel: string;
    extractedRoadCount: number;
  }) => void;
}

interface HoveredStationTooltip {
  station: RailwayStation;
  x: number;
  y: number;
  nextSummary: string;
}

interface HoveredInterchangeTooltip {
  hub: MetroInterchangeHub;
  x: number;
  y: number;
}

const BANGLADESH_MASK_GEOJSON = buildBangladeshInvertedMaskGeoJson();
const BANGLADESH_BORDER_GEOJSON = buildBangladeshBorderLineGeoJson();

/**
 * luma.gl v9 additive blending parameters for luminous micro-particle light rivers in dark modes.
 * Never applied in Daylight Alabaster (where additive blending washes colors out to white).
 */
const ADDITIVE_BLEND_PARAMS = {
  blend: true,
  blendColorOperation: 'add' as const,
  blendColorSrcFactor: 'src-alpha' as const,
  blendColorDstFactor: 'one' as const,
  blendAlphaOperation: 'add' as const,
  blendAlphaSrcFactor: 'one' as const,
  blendAlphaDstFactor: 'one-minus-src-alpha' as const,
};

const MRT_PATH_3D: LngLatZ[] = MRT_LINE_6_PATH.map(
  ([lng, lat]) => [lng, lat, MRT_ELEVATION_METERS] as LngLatZ
);
const MRT_GLOW_PATH_3D: LngLatZ[] = MRT_LINE_6_PATH.map(
  ([lng, lat]) => [lng, lat, MRT_ELEVATION_METERS - 0.5] as LngLatZ
);

const PRECOMPUTED_RAIL_CORRIDOR_PATHS = BANGLADESH_RAIL_CORRIDORS.map((c) => ({
  id: c.id,
  colorKey: c.colorKey,
  path3d: c.path.map(([lng, lat]) => [lng, lat, 3.2] as LngLatZ),
}));

/**
 * Inspect the active MapLibre style dynamically to find the OpenFreeMap vector source ID
 * across `dark`, `fiord`, and `positron`.
 */
function findOpenFreeMapVectorSourceId(map: maplibregl.Map): string | null {
  const style = map.getStyle();
  if (!style || !style.sources) return null;
  if (style.sources['openmaptiles']?.type === 'vector') return 'openmaptiles';
  const found = Object.keys(style.sources).find(
    (key) => style.sources[key]?.type === 'vector'
  );
  return found ?? null;
}

/**
 * Style OpenFreeMap's real `transportation` (`class: 'rail'`) vector layer across all of Bangladesh
 * as an illuminated dark-steel / subtle luminescent railway network from zoom 6 to 18.
 */
function ensureOpenFreeMapRailwayLayers(
  map: maplibregl.Map,
  mode: VisualMode,
  visible: boolean
) {
  const vectorSourceId = findOpenFreeMapVectorSourceId(map);
  if (!vectorSourceId) return;

  const glowLayerId = 'deshpulse-ofm-rail-glow';
  const coreLayerId = 'deshpulse-ofm-rail-core';
  const isDay = mode === 'daylight';
  const visibility = visible ? 'visible' : 'none';

  const glowColor = isDay
    ? 'rgba(30, 41, 59, 0.14)'
    : mode === 'blueprint'
    ? 'rgba(125, 211, 252, 0.16)'
    : 'rgba(100, 116, 139, 0.15)';

  const coreColor = isDay
    ? '#475569'
    : mode === 'blueprint'
    ? '#60A5FA'
    : '#64748B';

  const beforeId = map.getLayer('deshpulse-bd-mask-fill')
    ? 'deshpulse-bd-mask-fill'
    : undefined;

  try {
    if (map.getLayer(glowLayerId)) {
      map.setLayoutProperty(glowLayerId, 'visibility', visibility);
      map.setPaintProperty(glowLayerId, 'line-color', glowColor);
    } else {
      map.addLayer(
        {
          id: glowLayerId,
          type: 'line',
          source: vectorSourceId,
          'source-layer': 'transportation',
          minzoom: 6,
          filter: ['==', ['get', 'class'], 'rail'],
          layout: {
            visibility,
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': glowColor,
            'line-width': [
              'interpolate',
              ['linear'],
              ['zoom'],
              6,
              1.1,
              10,
              1.7,
              14,
              2.4,
            ],
            'line-blur': 1.0,
          },
        },
        beforeId
      );
    }

    if (map.getLayer(coreLayerId)) {
      map.setLayoutProperty(coreLayerId, 'visibility', visibility);
      map.setPaintProperty(coreLayerId, 'line-color', coreColor);
      map.setPaintProperty(coreLayerId, 'line-opacity', isDay ? 0.52 : 0.42);
    } else {
      map.addLayer(
        {
          id: coreLayerId,
          type: 'line',
          source: vectorSourceId,
          'source-layer': 'transportation',
          minzoom: 6,
          filter: ['==', ['get', 'class'], 'rail'],
          layout: {
            visibility,
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': coreColor,
            'line-opacity': isDay ? 0.52 : 0.42,
            'line-width': [
              'interpolate',
              ['linear'],
              ['zoom'],
              6,
              0.7,
              10,
              1.0,
              14,
              1.35,
            ],
          },
        },
        beforeId
      );
    }
  } catch {
    // Gracefully skip during style transitions
  }
}

/**
 * Highlight OpenFreeMap's real `motorway` and `trunk` vector highway backbone as restrained
 * dark architectural hairline veins (1px–1.5px, low opacity) so moving micro-particles shine.
 */
function ensureOpenFreeMapHighwayLayers(
  map: maplibregl.Map,
  mode: VisualMode,
  visible: boolean
) {
  const vectorSourceId = findOpenFreeMapVectorSourceId(map);
  if (!vectorSourceId) return;

  const glowLayerId = 'deshpulse-ofm-hwy-glow';
  const coreLayerId = 'deshpulse-ofm-hwy-core';
  const isDay = mode === 'daylight';
  const visibility = visible ? 'visible' : 'none';

  const glowColor = isDay
    ? 'rgba(180, 83, 9, 0.14)'
    : mode === 'blueprint'
    ? 'rgba(245, 158, 11, 0.14)'
    : 'rgba(245, 158, 11, 0.12)';

  const coreColor = isDay
    ? '#B45309'
    : mode === 'blueprint'
    ? '#D97706'
    : '#B45309';

  const beforeId = map.getLayer('deshpulse-ofm-rail-glow')
    ? 'deshpulse-ofm-rail-glow'
    : map.getLayer('deshpulse-bd-mask-fill')
      ? 'deshpulse-bd-mask-fill'
      : undefined;

  const highwayFilter: maplibregl.FilterSpecification = [
    'in',
    ['get', 'class'],
    ['literal', ['motorway', 'trunk']],
  ];

  try {
    if (map.getLayer(glowLayerId)) {
      map.setLayoutProperty(glowLayerId, 'visibility', visibility);
      map.setPaintProperty(glowLayerId, 'line-color', glowColor);
    } else {
      map.addLayer(
        {
          id: glowLayerId,
          type: 'line',
          source: vectorSourceId,
          'source-layer': 'transportation',
          minzoom: 5.4,
          filter: highwayFilter,
          layout: {
            visibility,
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': glowColor,
            'line-width': [
              'interpolate',
              ['linear'],
              ['zoom'],
              5.4,
              1.1,
              9,
              1.8,
              13,
              2.6,
            ],
            'line-blur': 1.1,
          },
        },
        beforeId
      );
    }

    if (map.getLayer(coreLayerId)) {
      map.setLayoutProperty(coreLayerId, 'visibility', visibility);
      map.setPaintProperty(coreLayerId, 'line-color', coreColor);
      map.setPaintProperty(coreLayerId, 'line-opacity', isDay ? 0.28 : 0.24);
    } else {
      map.addLayer(
        {
          id: coreLayerId,
          type: 'line',
          source: vectorSourceId,
          'source-layer': 'transportation',
          minzoom: 5.4,
          filter: highwayFilter,
          layout: {
            visibility,
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': coreColor,
            'line-opacity': isDay ? 0.28 : 0.24,
            'line-width': [
              'interpolate',
              ['linear'],
              ['zoom'],
              5.4,
              0.7,
              9,
              1.05,
              13,
              1.45,
            ],
          },
        },
        beforeId
      );
    }
  } catch {
    // Gracefully skip during style transitions
  }
}

/**
 * Configure cinematic atmospheric horizon haze (MapLibre v6 `setSky`) + dramatic low-angle
 * directional architectural lighting (`setLight`) so the tilted 3D skyline melts into horizon mist.
 */
function ensureAtmosphericSkyAndLight(map: maplibregl.Map, mode: VisualMode) {
  try {
    if (typeof map.setSky === 'function') {
      if (mode === 'daylight') {
        map.setSky({
          'sky-color': '#D2E2F0',
          'sky-horizon-blend': 0.55,
          'horizon-color': '#EEF4FA',
          'horizon-fog-blend': 0.72,
          'fog-color': '#E5E9EF',
          'fog-ground-blend': 0.3,
          'atmosphere-blend': 0.78,
        });
      } else if (mode === 'blueprint') {
        map.setSky({
          'sky-color': '#091324',
          'sky-horizon-blend': 0.58,
          'horizon-color': '#183154',
          'horizon-fog-blend': 0.76,
          'fog-color': '#0E1C33',
          'fog-ground-blend': 0.34,
          'atmosphere-blend': 0.86,
        });
      } else {
        // Obsidian Night — blends distant 3D skyline smoothly into #070B14 -> #0F1B33 midnight horizon haze
        map.setSky({
          'sky-color': '#070B14',
          'sky-horizon-blend': 0.6,
          'horizon-color': '#0F1B33',
          'horizon-fog-blend': 0.78,
          'fog-color': '#091020',
          'fog-ground-blend': 0.36,
          'atmosphere-blend': 0.88,
        });
      }
    }
  } catch {
    // Gracefully skip if style spec rejects setSky
  }

  try {
    map.setLight({
      anchor: 'viewport',
      color:
        mode === 'daylight'
          ? '#FFFDF8'
          : mode === 'blueprint'
          ? '#CFE8FF'
          : '#DCE8FA',
      intensity: mode === 'daylight' ? 0.62 : mode === 'blueprint' ? 0.8 : 0.84,
      position: [1.55, 224, 28],
    });
  } catch {
    // Gracefully skip if style spec rejects setLight
  }
}

/**
 * Style OpenFreeMap's `water` and `waterway` layers (Hatirjheel, Dhanmondi Lake, Gulshan Lake,
 * Buriganga, Turag, Balu) in reflective midnight sapphire with a razor-thin luminous shoreline rim.
 */
function ensureReflectiveWaterStyle(map: maplibregl.Map, mode: VisualMode) {
  const style = map.getStyle();
  if (!style || !style.layers) return;
  const vectorSourceId = findOpenFreeMapVectorSourceId(map);

  const waterFill =
    mode === 'daylight'
      ? '#BCD3E6'
      : mode === 'blueprint'
      ? '#0C213D'
      : '#08182E';
  const waterwayColor =
    mode === 'daylight'
      ? '#9BC0DC'
      : mode === 'blueprint'
      ? '#14355C'
      : '#0E284A';
  const shorelineRim =
    mode === 'daylight'
      ? '#8CB1CC'
      : mode === 'blueprint'
      ? '#1E4A78'
      : '#143254';

  let lastWaterLayerId: string | undefined;

  for (const lyr of style.layers) {
    const srcLayer = 'source-layer' in lyr ? lyr['source-layer'] : undefined;
    try {
      if (srcLayer === 'water' && lyr.type === 'fill') {
        map.setPaintProperty(lyr.id, 'fill-color', waterFill);
        lastWaterLayerId = lyr.id;
      } else if (srcLayer === 'waterway' && lyr.type === 'line') {
        map.setPaintProperty(lyr.id, 'line-color', waterwayColor);
      }
    } catch {
      // Ignore layers with expression overrides
    }
  }

  if (!vectorSourceId) return;

  const rimLayerId = 'deshpulse-water-shoreline-rim';
  try {
    if (map.getLayer(rimLayerId)) {
      map.setPaintProperty(rimLayerId, 'line-color', shorelineRim);
    } else {
      // Insert right above the water fill layer (below buildings & transport)
      const layersList = style.layers;
      const waterIdx = lastWaterLayerId
        ? layersList.findIndex((l) => l.id === lastWaterLayerId)
        : -1;
      const beforeId =
        waterIdx >= 0 && waterIdx + 1 < layersList.length
          ? layersList[waterIdx + 1].id
          : map.getLayer('deshpulse-3d-buildings')
            ? 'deshpulse-3d-buildings'
            : undefined;

      map.addLayer(
        {
          id: rimLayerId,
          type: 'line',
          source: vectorSourceId,
          'source-layer': 'water',
          minzoom: 9,
          paint: {
            'line-color': shorelineRim,
            'line-width': [
              'interpolate',
              ['linear'],
              ['zoom'],
              9,
              0.6,
              13,
              1.1,
              16,
              1.5,
            ],
            'line-opacity': mode === 'daylight' ? 0.78 : 0.92,
          },
        },
        beforeId
      );
    }
  } catch {
    // Gracefully skip during style transitions
  }
}

/**
 * Hide muddy default OpenFreeMap road/neighborhood/place text symbol clutter so our curated
 * ultra-minimal architectural 3D callouts & country hubs own map typography cleanly.
 */
function ensureCleanMapTypography(map: maplibregl.Map, mode: VisualMode) {
  const style = map.getStyle();
  if (!style || !style.layers) return;

  for (const lyr of style.layers) {
    if (lyr.type !== 'symbol') continue;
    // Mute all noisy OSM text clutter in obsidian & blueprint; in daylight also keep clutter off
    // so our tracked architectural callouts render with zero muddy overlap
    const shouldHide = mode === 'obsidian' || mode === 'blueprint' || mode === 'daylight';
    if (shouldHide) {
      try {
        map.setLayoutProperty(lyr.id, 'visibility', 'none');
      } catch {
        // ignore
      }
    }
  }
}

/**
 * Add or update the inverted world-outside-Bangladesh obsidian/alabaster mask
 * plus the crisp 1.2px luminous Bangladesh national border outline.
 */
function ensureBangladeshBorderMask(map: maplibregl.Map, mode: VisualMode) {
  const palette = getModePalette(mode);
  const maskSourceId = 'deshpulse-bd-mask-src';
  const maskLayerId = 'deshpulse-bd-mask-fill';
  const borderSourceId = 'deshpulse-bd-border-src';
  const borderLayerId = 'deshpulse-bd-border-line';

  try {
    if (!map.getSource(maskSourceId)) {
      map.addSource(maskSourceId, {
        type: 'geojson',
        data: BANGLADESH_MASK_GEOJSON as unknown as GeoJSON.GeoJSON,
      });
    }
    if (!map.getSource(borderSourceId)) {
      map.addSource(borderSourceId, {
        type: 'geojson',
        data: BANGLADESH_BORDER_GEOJSON as unknown as GeoJSON.GeoJSON,
      });
    }

    if (map.getLayer(maskLayerId)) {
      map.setPaintProperty(maskLayerId, 'fill-color', palette.maskFill);
      map.setPaintProperty(maskLayerId, 'fill-opacity', palette.maskOpacity);
    } else {
      map.addLayer({
        id: maskLayerId,
        type: 'fill',
        source: maskSourceId,
        paint: {
          'fill-color': palette.maskFill,
          'fill-opacity': palette.maskOpacity,
        },
      });
    }

    if (map.getLayer(borderLayerId)) {
      map.setPaintProperty(borderLayerId, 'line-color', palette.borderLine);
    } else {
      map.addLayer({
        id: borderLayerId,
        type: 'line',
        source: borderSourceId,
        paint: {
          'line-color': palette.borderLine,
          'line-width': 1.2,
          'line-blur': 0.18,
        },
      });
    }
  } catch {
    // Gracefully skip if style is transitioning
  }
}

/**
 * Dramatic 3D Dhaka skyline from OpenFreeMap's `building` vector source-layer:
 * - Realistic 1.85× multiplier on `render_height` so real towers in Motijheel, Karwan Bazar,
 *   Gulshan, Banani & Bashundhara rise unmistakably in 3D
 * - Deterministic per-building height variation (12m–48m) when OSM metadata is missing/flat
 * - Deep charcoal-to-moonlit-steel vertical facade ramp with crisp directional lighting
 */
function ensure3DBuildingsLayer(
  map: maplibregl.Map,
  mode: VisualMode,
  visible: boolean
) {
  const layerId = 'deshpulse-3d-buildings';
  const style = map.getStyle();
  if (!style || !style.sources) return;

  const vectorSourceId = findOpenFreeMapVectorSourceId(map);
  if (!vectorSourceId) return;

  const palette = getModePalette(mode);

  for (const lyr of style.layers || []) {
    if (lyr.type === 'fill-extrusion' && lyr.id !== layerId) {
      try {
        map.setLayoutProperty(lyr.id, 'visibility', 'none');
      } catch {
        // ignore
      }
    }
  }

  // Deterministic height variation (12m–48m) when render_height is absent or flat default,
  // plus 1.85x scale on real tall Dhaka towers so the skyline looks unmistakably sculptural!
  const idBucketExpr: maplibregl.ExpressionSpecification = [
    '%',
    ['floor', ['abs', ['to-number', ['coalesce', ['id'], 7], 7]]],
    12,
  ];
  const deterministicHeightExpr: maplibregl.ExpressionSpecification = [
    '+',
    12,
    ['*', idBucketExpr, 3.2],
  ];
  const buildingHeightExpr: maplibregl.ExpressionSpecification = [
    'case',
    ['>', ['coalesce', ['get', 'render_height'], 0], 14],
    ['min', 240, ['*', ['get', 'render_height'], 1.85]],
    [
      'max',
      ['*', ['coalesce', ['get', 'render_height'], 8], 1.8],
      deterministicHeightExpr,
    ],
  ];

  const heightColorExpr: maplibregl.ExpressionSpecification = [
    'interpolate',
    ['linear'],
    buildingHeightExpr,
    0,
    palette.buildingBase,
    26,
    palette.buildingMid,
    68,
    palette.buildingTop,
  ];

  if (map.getLayer(layerId)) {
    map.setLayoutProperty(layerId, 'visibility', visible ? 'visible' : 'none');
    map.setPaintProperty(layerId, 'fill-extrusion-color', heightColorExpr);
    map.setPaintProperty(
      layerId,
      'fill-extrusion-opacity',
      mode === 'daylight' ? 0.93 : 0.96
    );
    return;
  }

  const firstLabelLayer = (style.layers || []).find(
    (l: maplibregl.LayerSpecification) =>
      l.type === 'symbol' && l.layout && 'text-field' in l.layout
  );

  try {
    map.addLayer(
      {
        id: layerId,
        source: vectorSourceId,
        'source-layer': 'building',
        type: 'fill-extrusion',
        minzoom: 11.6,
        filter: ['!=', ['get', 'hide_3d'], true],
        layout: {
          visibility: visible ? 'visible' : 'none',
        },
        paint: {
          'fill-extrusion-color': heightColorExpr,
          'fill-extrusion-height': [
            'interpolate',
            ['linear'],
            ['zoom'],
            11.6,
            0,
            12.2,
            buildingHeightExpr,
          ],
          'fill-extrusion-base': [
            'coalesce',
            ['get', 'render_min_height'],
            0,
          ],
          'fill-extrusion-opacity': mode === 'daylight' ? 0.93 : 0.96,
          'fill-extrusion-vertical-gradient': true,
        },
      },
      firstLabelLayer?.id
    );
  } catch {
    // Gracefully skip if style lacks a `building` source-layer
  }
}

export const BangladeshMap3D = forwardRef<BangladeshMapHandle, BangladeshMap3DProps>(
  function BangladeshMap3D(
    {
      mode,
      metroEra,
      layers,
      monsoonRain,
      isPlaying,
      isLiveSynced,
      simSpeed,
      cinemaReelActive,
      cinemaReelStartedAtRef,
      simMinutesRef,
      dayOfWeekRef,
      scrubVersion,
      activeTrip,
      tripPreviewMode,
      followedTrainId,
      pinPickMode,
      draftOrigin,
      draftDestination,
      onTripPreviewModeChange,
      onSelectRailTrain,
      onClearFollowTrain,
      onSelectStation,
      onPickMapCoord,
      onCinemaReelUpdate,
      onCancelCinemaReel,
      onSyncHud,
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<maplibregl.Map | null>(null);
    const overlayRef = useRef<MapboxOverlay | null>(null);

    // Live road traffic streams & segments extracted strictly from OpenFreeMap vector tiles
    const roadSegmentsRef = useRef<ExtractedRoadSegment[]>([]);
    const roadStreamsRef = useRef<RealRoadTrafficStream[]>([]);
    const roadVersionRef = useRef<number>(0);
    const cachedRoadRenderRef = useRef<{
      key: string;
      segments: (ExtractedRoadSegment & { path3d: LngLatZ[] })[];
      streams: RealRoadTrafficStream[];
    }>({ key: '', segments: [], streams: [] });
    const extractedRoadCountRef = useRef<number>(0);
    const roadExtractDebounceRef = useRef<number | null>(null);

    // Live simulated trip vehicle progress [0..1] (starts cleanly down the street away from Origin A pin)
    const tripProgressRef = useRef<number>(0.12);
    const lastTripIdRef = useRef<string | null>(null);
    const pulseClockRef = useRef<number>(0);

    const [contextLost, setContextLost] = useState(false);
    const [mapReady, setMapReady] = useState(false);
    const [hoveredStation, setHoveredStation] = useState<HoveredStationTooltip | null>(null);
    const [hoveredHub, setHoveredHub] = useState<HoveredInterchangeTooltip | null>(null);

    // Keep reactive props in refs so WebGL instance & rAF loop NEVER tear down on HUD updates
    const propsRef = useRef({
      mode,
      metroEra,
      layers,
      monsoonRain,
      isPlaying,
      isLiveSynced,
      simSpeed,
      cinemaReelActive,
      activeTrip,
      tripPreviewMode,
      followedTrainId,
      pinPickMode,
      draftOrigin,
      draftDestination,
      onTripPreviewModeChange,
      onSelectRailTrain,
      onClearFollowTrain,
      onSelectStation,
      onPickMapCoord,
      onCinemaReelUpdate,
      onCancelCinemaReel,
      onSyncHud,
    });
    propsRef.current = {
      mode,
      metroEra,
      layers,
      monsoonRain,
      isPlaying,
      isLiveSynced,
      simSpeed,
      cinemaReelActive,
      activeTrip,
      tripPreviewMode,
      followedTrainId,
      pinPickMode,
      draftOrigin,
      draftDestination,
      onTripPreviewModeChange,
      onSelectRailTrain,
      onClearFollowTrain,
      onSelectStation,
      onPickMapCoord,
      onCinemaReelUpdate,
      onCancelCinemaReel,
      onSyncHud,
    };

    const currentStyleModeRef = useRef<VisualMode>(mode);
    const trafficPhaseRef = useRef<number>(48);
    const renderDeckRef = useRef<(() => void) | null>(null);
    const syncShieldsRef = useRef<(() => void) | null>(null);
    const syncCalloutsRef = useRef<(() => void) | null>(null);
    const userDraggingRef = useRef(false);
    const ambientDriftActiveRef = useRef<boolean>(true);
    const lastReelShotIndexRef = useRef<number>(-1);
    const lastReelHudSyncRef = useRef<number>(0);

    // Wave 3: National Highways (N1-N8) cached OSRM geometries, streams & zero-re-render overlay refs
    const highwaysRef = useRef<NationalHighwayDef[]>(getInitialNationalHighways());
    const highwayStreamsRef = useRef<HighwayTrafficStream[]>(
      buildNationalHighwayStreams(highwaysRef.current)
    );
    const highwayBasePathsRef = useRef<{ id: string; path3d: LngLatZ[] }[]>(
      highwaysRef.current.flatMap((h) => {
        const items: { id: string; path3d: LngLatZ[] }[] = [
          {
            id: h.id,
            path3d: h.path.map(([lng, lat]) => [lng, lat, 2.2] as LngLatZ),
          },
        ];
        if (h.branchPath && h.branchPath.length >= 2) {
          items.push({
            id: `${h.id}-branch`,
            path3d: h.branchPath.map(([lng, lat]) => [lng, lat, 2.2] as LngLatZ),
          });
        }
        return items;
      })
    );
    const shieldElsRef = useRef<Record<string, HTMLButtonElement | null>>({});
    const dhakaCalloutElsRef = useRef<Record<string, HTMLDivElement | null>>({});
    const countryCalloutElsRef = useRef<Record<string, HTMLDivElement | null>>({});
    const horizonHazeElRef = useRef<HTMLDivElement | null>(null);

    const formatCoordsLabel = (map: maplibregl.Map | null): string => {
      if (!map) return '23.7605°N  90.3985°E';
      const c = map.getCenter();
      return `${c.lat.toFixed(4)}°N  ${c.lng.toFixed(4)}°E`;
    };

    useImperativeHandle(ref, () => ({
      flyToDhaka: () => {
        const map = mapRef.current;
        if (!map) return;
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        map.flyTo({
          center: DHAKA_GOD_EYE_CAMERA.center,
          zoom: DHAKA_GOD_EYE_CAMERA.zoom,
          pitch: DHAKA_GOD_EYE_CAMERA.pitch,
          bearing: DHAKA_GOD_EYE_CAMERA.bearing,
          duration: reduced ? 0 : 1200,
          essential: true,
        });
      },
      flyToLocation: (coords, options) => {
        const map = mapRef.current;
        if (!map) return;
        ambientDriftActiveRef.current = false;
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        map.flyTo({
          center: coords,
          zoom: options?.zoom ?? 14.5,
          pitch: options?.pitch ?? 60,
          bearing: options?.bearing ?? map.getBearing(),
          duration: reduced ? 0 : options?.duration ?? 1150,
          essential: true,
        });
      },
      jumpToCamera: (options) => {
        const map = mapRef.current;
        if (!map) return;
        ambientDriftActiveRef.current = false;
        map.jumpTo({
          center: options.center,
          zoom: options.zoom,
          pitch: options.pitch,
          bearing: options.bearing,
        });
        syncCalloutsRef.current?.();
        syncShieldsRef.current?.();
      },
      fitTripRoute: (path: LngLat[]) => {
        const map = mapRef.current;
        if (!map || path.length < 2) return;
        let minLng = Infinity;
        let maxLng = -Infinity;
        let minLat = Infinity;
        let maxLat = -Infinity;
        for (const [lng, lat] of path) {
          if (lng < minLng) minLng = lng;
          if (lng > maxLng) maxLng = lng;
          if (lat < minLat) minLat = lat;
          if (lat > maxLat) maxLat = lat;
        }
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        map.fitBounds(
          [
            [minLng, minLat],
            [maxLng, maxLat],
          ],
          {
            padding: { top: 96, bottom: 112, left: 96, right: 320 },
            pitch: 58,
            bearing: -16,
            maxZoom: 14.8,
            duration: reduced ? 0 : 1200,
          }
        );
      },
      getContainer: () => containerRef.current,
      getCenterLabel: () => formatCoordsLabel(mapRef.current),
      forceRenderFrame: () => {
        renderDeckRef.current?.();
        mapRef.current?.triggerRepaint();
      },
    }));

    // Query 100% road-accurate street LineStrings directly from loaded OpenFreeMap vector tiles
    const refreshRealRoadsFromTiles = (map: maplibregl.Map) => {
      try {
        const vectorSourceId = findOpenFreeMapVectorSourceId(map);
        if (!vectorSourceId) return;

        const rawFeatures = map.querySourceFeatures(vectorSourceId, {
          sourceLayer: 'transportation',
        }) as unknown as RawVectorFeatureLike[];

        if (!rawFeatures || rawFeatures.length === 0) return;

        const zoom = map.getZoom();
        const b = map.getBounds();
        const lngSpan = Math.max(0.02, b.getEast() - b.getWest());
        const latSpan = Math.max(0.02, b.getNorth() - b.getSouth());
        // Strictly scope road traffic simulation to Greater Dhaka Metro (zero spillover outside Bangladesh)
        const DHAKA_BOUNDS = {
          west: 90.24,
          east: 90.56,
          south: 23.62,
          north: 23.96,
        };
        const clampedBounds = {
          west: Math.max(DHAKA_BOUNDS.west, b.getWest() - lngSpan * 0.25),
          east: Math.min(DHAKA_BOUNDS.east, b.getEast() + lngSpan * 0.25),
          south: Math.max(DHAKA_BOUNDS.south, b.getSouth() - latSpan * 0.25),
          north: Math.min(DHAKA_BOUNDS.north, b.getNorth() + latSpan * 0.25),
        };
        const centerPt = map.getCenter();

        if (
          clampedBounds.west >= clampedBounds.east ||
          clampedBounds.south >= clampedBounds.north
        ) {
          return;
        }

        const segments = extractRealRoadSegments(rawFeatures, {
          maxSegments: zoom >= 12 ? 360 : 210,
          minLengthKm: zoom < 10 ? 0.24 : 0.055,
          bounds: clampedBounds,
          center: [centerPt.lng, centerPt.lat],
        });

        if (segments.length === 0) return;

        extractedRoadCountRef.current = segments.length;
        roadSegmentsRef.current = segments;
        const streamCap = isSoftwareWebGL()
          ? zoom >= 12
            ? 1750
            : 950
          : zoom >= 12
          ? 3800
          : 1900;
        roadStreamsRef.current = buildRealRoadTrafficStreams(segments, streamCap);
        roadVersionRef.current += 1;
        renderDeckRef.current?.();
      } catch {
        // Ignore transient style transition errors
      }
    };

    // Initialize MapLibre GL JS + deck.gl MapboxOverlay ONCE
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const softwareGl = isSoftwareWebGL();
      if (softwareGl) {
        document.documentElement.classList.add('software-gl');
      }

      const map = new maplibregl.Map({
        container,
        style: MAP_STYLES[propsRef.current.mode],
        center: DHAKA_GOD_EYE_CAMERA.center,
        zoom: DHAKA_GOD_EYE_CAMERA.zoom,
        pitch: DHAKA_GOD_EYE_CAMERA.pitch,
        bearing: DHAKA_GOD_EYE_CAMERA.bearing,
        maxBounds: BANGLADESH_MAX_BOUNDS,
        maxPitch: 74,
        minZoom: 5.4,
        maxZoom: 18,
        pixelRatio: softwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
        attributionControl: false,
        canvasContextAttributes: {
          antialias: true,
          preserveDrawingBuffer: true,
        },
      });

      const attribControl = new maplibregl.AttributionControl({ compact: true });
      map.addControl(attribControl, 'bottom-right');
      requestAnimationFrame(() => {
        const attribEl = container.querySelector('.maplibregl-ctrl-attrib');
        attribEl?.classList.remove('maplibregl-compact-show');
      });

      mapRef.current = map;
      currentStyleModeRef.current = propsRef.current.mode;

      const overlay = new MapboxOverlay({
        interleaved: false,
        useDevicePixels: softwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
        deviceProps: {
          webgl: {
            preserveDrawingBuffer: true,
            antialias: true,
          },
        } as Record<string, unknown>,
        getCursor: ({ isHovering }) => {
          if (propsRef.current.pinPickMode !== 'none') return 'crosshair';
          return isHovering ? 'pointer' : 'grab';
        },
        layers: [],
      });

      overlayRef.current = overlay;
      map.addControl(overlay as unknown as maplibregl.IControl);

      const canvas = map.getCanvas();
      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const handleContextRestored = () => {
        setContextLost(false);
      };
      canvas.addEventListener('webglcontextlost', handleContextLost);
      canvas.addEventListener('webglcontextrestored', handleContextRestored);

      const reducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;
      ambientDriftActiveRef.current = !reducedMotion;

      const cancelAmbientAndReelOnUserInput = () => {
        ambientDriftActiveRef.current = false;
        if (propsRef.current.cinemaReelActive) {
          propsRef.current.onCancelCinemaReel();
        }
      };

      canvas.addEventListener('pointerdown', cancelAmbientAndReelOnUserInput, {
        passive: true,
      });
      canvas.addEventListener('wheel', cancelAmbientAndReelOnUserInput, {
        passive: true,
      });
      canvas.addEventListener('touchstart', cancelAmbientAndReelOnUserInput, {
        passive: true,
      });

      const handleDragStart = () => {
        ambientDriftActiveRef.current = false;
        userDraggingRef.current = true;
        setHoveredStation(null);
        if (propsRef.current.cinemaReelActive) {
          propsRef.current.onCancelCinemaReel();
        }
        if (
          propsRef.current.activeTrip &&
          propsRef.current.tripPreviewMode !== 'freecam'
        ) {
          propsRef.current.onTripPreviewModeChange('freecam');
        }
        if (propsRef.current.followedTrainId) {
          propsRef.current.onClearFollowTrain();
        }
      };
      const handleDragEnd = () => {
        userDraggingRef.current = false;
      };
      const handleMapClick = (e: maplibregl.MapMouseEvent) => {
        ambientDriftActiveRef.current = false;
        if (propsRef.current.pinPickMode !== 'none') {
          propsRef.current.onPickMapCoord([e.lngLat.lng, e.lngLat.lat]);
        }
      };

      const scheduleRoadExtract = () => {
        if (roadExtractDebounceRef.current !== null) {
          window.clearTimeout(roadExtractDebounceRef.current);
        }
        roadExtractDebounceRef.current = window.setTimeout(() => {
          roadExtractDebounceRef.current = null;
          refreshRealRoadsFromTiles(map);
        }, 260);
      };

      const handleIdle = () => {
        refreshRealRoadsFromTiles(map);
      };

      const handleSourceData = (e: maplibregl.MapSourceDataEvent) => {
        if (
          e.isSourceLoaded &&
          e.sourceDataType !== 'metadata' &&
          roadStreamsRef.current.length === 0
        ) {
          scheduleRoadExtract();
        }
      };

      // Zero-re-render screen-space positioning for sleek de-overlapped N1-N8 highway shield badges (zoom <= 10.5)
      const syncHighwayShields = () => {
        const zoom = map.getZoom();
        const showShields = propsRef.current.layers.highways && zoom <= 10.5;
        const rect = container.getBoundingClientRect();
        const placed: { x: number; y: number }[] = [];

        for (const hwy of BANGLADESH_NATIONAL_HIGHWAYS) {
          const el = shieldElsRef.current[hwy.code];
          if (!el) continue;
          if (!showShields) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }
          const pt = map.project(hwy.shieldCoord);
          const inSafeViewport =
            pt.x > 64 &&
            pt.x < rect.width - 78 &&
            pt.y > 76 &&
            pt.y < rect.height - 92;
          const overlapsExisting = placed.some(
            (p) => Math.hypot(p.x - pt.x, p.y - pt.y) < 38
          );

          if (!inSafeViewport || overlapsExisting) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            continue;
          }

          placed.push({ x: pt.x, y: pt.y });
          el.style.transform = `translate3d(${Math.round(pt.x)}px, ${Math.round(pt.y)}px, 0) translate(-50%, -50%)`;
          el.style.opacity = zoom > 9.8 ? String(Math.max(0, (10.5 - zoom) / 0.7)) : '1';
          el.style.pointerEvents = 'auto';
        }
      };
      syncShieldsRef.current = syncHighwayShields;

      // Zero-re-render screen-space positioning for ultra-minimal architectural 3D callouts & country hubs
      const syncArchitecturalCallouts = () => {
        const zoom = map.getZoom();
        const pitch = map.getPitch();
        const rect = container.getBoundingClientRect();

        // Smooth top atmospheric horizon mist scrim when tilted steeply in 3D
        const hazeEl = horizonHazeElRef.current;
        if (hazeEl) {
          const hazeOpacity =
            pitch <= 42 ? 0 : Math.min(1, (pitch - 42) / 22);
          hazeEl.style.opacity = hazeOpacity.toFixed(3);
        }

        // 1. Dhaka 9 curated architectural callouts + Jatiya Sangsad (zoom >= 10.6)
        const dhakaAlpha =
          zoom < 10.6 ? 0 : zoom >= 11.4 ? 1 : (zoom - 10.6) / 0.8;
        const dhakaPlaced: { x: number; y: number }[] = [];
        const sortedDhaka = [...DHAKA_ARCHITECTURAL_CALLOUTS].sort(
          (a, b) => b.priority - a.priority
        );

        for (const item of sortedDhaka) {
          const el = dhakaCalloutElsRef.current[item.id];
          if (!el) continue;
          if (dhakaAlpha <= 0.01) {
            el.style.opacity = '0';
            continue;
          }
          const pt = map.project(item.coords);
          const inViewport =
            pt.x > 64 &&
            pt.x < rect.width - 78 &&
            pt.y > 88 &&
            pt.y < rect.height - 96;
          const overlaps = dhakaPlaced.some(
            (p) => Math.abs(p.x - pt.x) < 88 && Math.abs(p.y - pt.y) < 34
          );
          if (!inViewport || overlaps) {
            el.style.opacity = '0';
            continue;
          }
          dhakaPlaced.push({ x: pt.x, y: pt.y });
          el.style.transform = `translate3d(${Math.round(pt.x)}px, ${Math.round(pt.y)}px, 0) translate(-50%, -100%)`;
          el.style.opacity = dhakaAlpha.toFixed(3);
        }

        // 2. Country-scale 8 major hubs (smooth cross-fade in when zoom < 10.4)
        const countryAlpha =
          zoom >= 10.4 ? 0 : zoom <= 9.5 ? 1 : (10.4 - zoom) / 0.9;
        const countryPlaced: { x: number; y: number }[] = [];
        const sortedCountry = [...COUNTRY_HUB_CALLOUTS].sort(
          (a, b) => b.priority - a.priority
        );

        for (const hub of sortedCountry) {
          const el = countryCalloutElsRef.current[hub.id];
          if (!el) continue;
          if (countryAlpha <= 0.01) {
            el.style.opacity = '0';
            continue;
          }
          const pt = map.project(hub.coords);
          const inViewport =
            pt.x > 58 &&
            pt.x < rect.width - 68 &&
            pt.y > 76 &&
            pt.y < rect.height - 88;
          const overlaps = countryPlaced.some(
            (p) => Math.abs(p.x - pt.x) < 82 && Math.abs(p.y - pt.y) < 28
          );
          if (!inViewport || overlaps) {
            el.style.opacity = '0';
            continue;
          }
          countryPlaced.push({ x: pt.x, y: pt.y });
          el.style.transform = `translate3d(${Math.round(pt.x)}px, ${Math.round(pt.y)}px, 0) translate(-50%, -100%)`;
          el.style.opacity = countryAlpha.toFixed(3);
        }
      };
      syncCalloutsRef.current = syncArchitecturalCallouts;

      const syncAllOverlays = () => {
        syncHighwayShields();
        syncArchitecturalCallouts();
      };

      map.on('dragstart', handleDragStart);
      map.on('dragend', handleDragEnd);
      map.on('click', handleMapClick);
      map.on('idle', handleIdle);
      map.on('move', syncAllOverlays);
      map.on('zoom', syncAllOverlays);
      map.on('pitch', syncAllOverlays);
      map.on('moveend', scheduleRoadExtract);
      map.on('sourcedata', handleSourceData);

      // Background polite OSRM road-snapping for any uncached N1-N8 highway corridors (cached forever in localStorage)
      const hwyHydrateAbort = new AbortController();
      void hydrateNationalHighwaysWithOsrm(
        highwaysRef.current,
        (updated) => {
          highwaysRef.current = updated;
          highwayStreamsRef.current = buildNationalHighwayStreams(updated);
          highwayBasePathsRef.current = updated.flatMap((h) => {
            const items: { id: string; path3d: LngLatZ[] }[] = [
              {
                id: h.id,
                path3d: h.path.map(([lng, lat]) => [lng, lat, 2.2] as LngLatZ),
              },
            ];
            if (h.branchPath && h.branchPath.length >= 2) {
              items.push({
                id: `${h.id}-branch`,
                path3d: h.branchPath.map(([lng, lat]) => [lng, lat, 2.2] as LngLatZ),
              });
            }
            return items;
          });
          renderDeckRef.current?.();
        },
        hwyHydrateAbort.signal
      );

      const collapseAttribution = () => {
        const attribEl = container.querySelector('.maplibregl-ctrl-attrib');
        if (attribEl) {
          attribEl.classList.remove('maplibregl-compact-show');
          attribEl.removeAttribute('open');
        }
      };

      map.on('load', () => {
        collapseAttribution();
        refreshRealRoadsFromTiles(map);
        syncAllOverlays();
      });
      map.on('resize', () => {
        collapseAttribution();
        syncAllOverlays();
      });

      map.on('style.load', () => {
        ensureAtmosphericSkyAndLight(map, propsRef.current.mode);
        ensureReflectiveWaterStyle(map, propsRef.current.mode);
        ensure3DBuildingsLayer(
          map,
          propsRef.current.mode,
          propsRef.current.layers.buildings3D
        );
        ensureCleanMapTypography(map, propsRef.current.mode);
        ensureBangladeshBorderMask(map, propsRef.current.mode);
        ensureOpenFreeMapRailwayLayers(
          map,
          propsRef.current.mode,
          propsRef.current.layers.bdRailways
        );
        ensureOpenFreeMapHighwayLayers(
          map,
          propsRef.current.mode,
          propsRef.current.layers.highways
        );
        collapseAttribution();
        setMapReady(true);
        scheduleRoadExtract();
        syncAllOverlays();
      });

      // Core deck.gl layer builder executed inside the animation loop
      const buildAndPushDeckLayers = () => {
        const {
          mode: activeMode,
          metroEra: activeEra,
          layers: vis,
          monsoonRain: rain,
          activeTrip: trip,
          tripPreviewMode: previewMode,
          followedTrainId: followId,
          draftOrigin: originDraft,
          draftDestination: destDraft,
        } = propsRef.current;

        const minutes = simMinutesRef.current;
        const dayOfWeek = dayOfWeekRef.current;
        const minuteBucket = Math.floor(minutes / 15);
        const congestion = getCongestionProfile(minutes);
        const palette = getModePalette(activeMode);
        const zoom = map.getZoom();

        const mrtService = evaluateDmtclMrtService(minutes, dayOfWeek);
        const visionMrtTrains: LiveMasterMrtTrainRibbon[] =
          activeEra === '2033' ? evaluateVision2033MrtTrains(minutes, dayOfWeek) : [];
        const activeRailTrains = evaluateLiveBangladeshRailways(minutes, dayOfWeek);
        const deckLayers: unknown[] = [];

        // 1. 100% Road-Accurate Dhaka Major Arterials (Gaussian Hotzone Thermal Concentration & High-Contrast Lighting)
        if (vis.roadTraffic && roadStreamsRef.current.length > 0) {
          const isNightCalm = congestion.factor < 0.26;
          const isDaylightMode = activeMode === 'daylight';
          const rushIntensity = getRushHourIntensity(minutes);
          const isRushPeak = rushIntensity >= 0.35;
          const densityCutoff = isNightCalm
            ? 0.34
            : Math.min(1, 0.36 + congestion.densityFactor * 0.66);
          const densityBucket = Math.round(densityCutoff * 16);
          const cacheKey = `${roadVersionRef.current}:${isNightCalm ? 1 : 0}:${isRushPeak ? 1 : 0}:${densityBucket}`;

          if (cachedRoadRenderRef.current.key !== cacheKey) {
            const filteredSegments = roadSegmentsRef.current.map((s) => ({
              ...s,
              path3d: s.path.map(
                ([lng, lat]: [number, number]) => [lng, lat, 1.2] as LngLatZ
              ),
            }));

            const filteredStreams = roadStreamsRef.current.filter((s) => {
              // Extra crimson gridlock cluster waves ignite strictly inside rush-hour hotzones
              if (s.hotzoneClusterOnly && !isRushPeak) return false;
              return s.densitySlot <= densityCutoff;
            });

            cachedRoadRenderRef.current = {
              key: cacheKey,
              segments: filteredSegments,
              streams: filteredStreams,
            };
          }

          const activeSegments = cachedRoadRenderRef.current.segments;
          const visibleStreams = cachedRoadRenderRef.current.streams;

          // Soft 3-step feathered radial thermal glow exclusively over Dhaka's real gridlock hotzones during rush hours
          const additiveParams = isDaylightMode ? undefined : ADDITIVE_BLEND_PARAMS;
          const hotzoneGlows = getActiveDhakaHotzoneGlows(minutes);
          if (hotzoneGlows.length > 0 && zoom >= 9.6) {
            const heatPulse = 0.5 + 0.5 * Math.sin(pulseClockRef.current * 1.9);
            const featherRings = [
              { suffix: 'outer', scale: 1.08, maxPx: 92, alphaDark: 8, alphaDay: 8 },
              { suffix: 'mid', scale: 0.68, maxPx: 58, alphaDark: 11, alphaDay: 11 },
              { suffix: 'core', scale: 0.36, maxPx: 32, alphaDark: 15, alphaDay: 14 },
            ] as const;

            for (const ring of featherRings) {
              deckLayers.push(
                new ScatterplotLayer<ActiveDhakaHotzoneGlow>({
                  id: `dhaka-hotzone-thermal-${ring.suffix}`,
                  data: hotzoneGlows,
                  getPosition: (d) => [d.coords[0], d.coords[1], 0.8],
                  getRadius: (d) =>
                    d.radiusKm * 1000 * ring.scale * (0.95 + 0.06 * heatPulse),
                  radiusMinPixels: Math.round(ring.maxPx * 0.18),
                  radiusMaxPixels: ring.maxPx,
                  stroked: false,
                  filled: true,
                  parameters: additiveParams,
                  getFillColor: (d) => [
                    isDaylightMode ? 220 : 239,
                    isDaylightMode ? 38 : 68,
                    isDaylightMode ? 38 : 68,
                    Math.round(
                      (isDaylightMode ? ring.alphaDay : ring.alphaDark) *
                        d.intensity *
                        (0.88 + 0.12 * heatPulse)
                    ),
                  ],
                  updateTriggers: {
                    getFillColor: [activeMode, minuteBucket],
                  },
                })
              );
            }
          }

          const taillightMinPx = isNightCalm
            ? 1.35
            : Number((1.55 + rushIntensity * 0.65).toFixed(2));
          const taillightMaxPx = isNightCalm ? 2.5 : 3.4;

          deckLayers.push(
            new PathLayer<(typeof activeSegments)[number]>({
              id: 'real-road-arterial-glow',
              data: activeSegments,
              getPath: (d) => d.path3d,
              getColor: (d) => {
                const { weight: hotWeight } = getHotzoneGaussianWeight(
                  d.midpoint,
                  minutes
                );
                const localCong = getLocalCongestionAtCoord(
                  d.midpoint,
                  minutes,
                  d.roadClass
                );
                const colors = getAerialTrafficColors(localCong, activeMode, hotWeight);
                return [
                  colors.taillight[0],
                  colors.taillight[1],
                  colors.taillight[2],
                  colors.roadGlowAlpha,
                ];
              },
              getWidth: (d) => {
                const { weight: hotWeight } = getHotzoneGaussianWeight(
                  d.midpoint,
                  minutes
                );
                return 3.2 + hotWeight * 3.8;
              },
              widthMinPixels: 0.75,
              widthMaxPixels: isRushPeak ? 1.55 : 1.15,
              capRounded: true,
              jointRounded: true,
              updateTriggers: {
                getColor: [activeMode, minuteBucket],
                getWidth: [minuteBucket],
              },
            }),
            new TripsLayer<RealRoadTrafficStream>({
              id: 'real-road-taillights',
              data: visibleStreams,
              getPath: (d) => d.path,
              getTimestamps: (d) => d.timestamps,
              parameters: additiveParams,
              getColor: (d) => {
                const { weight: hotWeight } = getHotzoneGaussianWeight(
                  d.midpoint,
                  minutes
                );
                const localCong = getLocalCongestionAtCoord(
                  d.midpoint,
                  minutes,
                  d.roadClass
                );
                return getAerialTrafficColors(localCong, activeMode, hotWeight).taillight;
              },
              getWidth: (d) => {
                const { weight: hotWeight } = getHotzoneGaussianWeight(
                  d.midpoint,
                  minutes
                );
                // Razor-thin tapered crimson/amber streaks that naturally bloom additively
                return (5.0 + hotWeight * 5.2) * d.classWeight;
              },
              opacity: isRushPeak ? (rain ? 0.96 : 0.94) : 0.78,
              widthMinPixels: taillightMinPx,
              widthMaxPixels: taillightMaxPx,
              fadeTrail: true,
              trailLength: isNightCalm ? 8.8 : 11.2 + rushIntensity * 11.5,
              currentTime: trafficPhaseRef.current,
              capRounded: true,
              jointRounded: true,
              updateTriggers: {
                getColor: [activeMode, minuteBucket],
                getWidth: [minuteBucket],
              },
            }),
            new TripsLayer<RealRoadTrafficStream>({
              id: 'real-road-headlights',
              data: visibleStreams,
              getPath: (d) => d.path,
              getTimestamps: (d) => d.timestamps,
              parameters: additiveParams,
              getColor: (d) => {
                const { weight: hotWeight } = getHotzoneGaussianWeight(
                  d.midpoint,
                  minutes
                );
                const localCong = getLocalCongestionAtCoord(
                  d.midpoint,
                  minutes,
                  d.roadClass
                );
                return getAerialTrafficColors(localCong, activeMode, hotWeight).headlight;
              },
              getWidth: (d) => 5.4 * d.classWeight,
              opacity: isDaylightMode ? 0.94 : 1.0,
              widthMinPixels: 1.5,
              widthMaxPixels: 2.9,
              fadeTrail: true,
              trailLength: isNightCalm ? 5.2 : 4.8,
              currentTime: trafficPhaseRef.current,
              capRounded: true,
              jointRounded: true,
              updateTriggers: {
                getColor: [activeMode, minuteBucket],
              },
            })
          );
        }

        // 1.5. Wave 3: National Highway Backbone (N1–N8 + N405) Hairline Veins + Additive Intercity Micro-Streams
        if (vis.highways && highwayStreamsRef.current.length > 0) {
          const isDay = activeMode === 'daylight';
          const hwyAdditiveParams = isDay ? undefined : ADDITIVE_BLEND_PARAMS;
          const hwyBaseFade =
            zoom >= 11.8 ? 0 : zoom <= 10.2 ? 1 : (11.8 - zoom) / 1.6;
          const hwyPulse = 0.5 + 0.5 * Math.sin(pulseClockRef.current * 2.6);

          if (hwyBaseFade > 0.02) {
            deckLayers.push(
              new PathLayer<{ id: string; path3d: LngLatZ[] }>({
                id: 'bd-highways-base-glow',
                data: highwayBasePathsRef.current,
                getPath: (d) => d.path3d,
                getColor: isDay
                  ? [180, 83, 9, Math.round(54 * hwyBaseFade)]
                  : [245, 158, 11, Math.round(44 * hwyBaseFade)],
                getWidth: 120,
                widthMinPixels: 0.85,
                widthMaxPixels: 1.55,
                capRounded: true,
                jointRounded: true,
                updateTriggers: {
                  getColor: [activeMode, Math.round(hwyBaseFade * 20)],
                },
              })
            );
          }

          // Flowing warm-white/amber razor-thin intercity bus, freight, and car micro-streams
          const hwyStreamAlphaScale = zoom >= 12.6 ? 0.54 : 0.92;
          deckLayers.push(
            new TripsLayer<HighwayTrafficStream>({
              id: 'bd-highways-traffic-streams',
              data: highwayStreamsRef.current,
              getPath: (d) => d.path,
              getTimestamps: (d) => d.timestamps,
              parameters: hwyAdditiveParams,
              getColor: (d) => {
                if (isDay) {
                  if (d.vehicleClass === 'car') return [180, 83, 9];
                  if (d.vehicleClass === 'bus') return [217, 119, 6];
                  return [194, 65, 12];
                }
                if (d.vehicleClass === 'car') return [255, 248, 231]; // crisp #FFF8E7 lead
                if (d.vehicleClass === 'bus') return [251, 191, 36]; // luminous amber-gold intercity coach
                return [245, 158, 11]; // warm amber freight streak
              },
              getWidth: (d) =>
                d.vehicleClass === 'bus' ? 165 : d.vehicleClass === 'freight' ? 140 : 115,
              opacity: hwyStreamAlphaScale,
              widthMinPixels: 1.25,
              widthMaxPixels: 2.8,
              fadeTrail: true,
              trailLength: 8.5 + congestion.factor * 5.0,
              currentTime: trafficPhaseRef.current,
              capRounded: true,
              jointRounded: true,
              updateTriggers: {
                getColor: [activeMode],
              },
            })
          );

          // Pulsing Peak-Hour Bridge/Toll Chokepoint Congestion Glows (07:30–10:30 & 16:30–20:30 BST)
          const activeChokepoints = evaluateHighwayChokepoints(minutes);
          if (activeChokepoints.length > 0) {
            deckLayers.push(
              new ScatterplotLayer<ActiveHighwayChokepoint>({
                id: 'bd-highways-chokepoint-glow',
                data: activeChokepoints,
                getPosition: (d) => [d.coords[0], d.coords[1], 3.0],
                getRadius: (d) => (3200 + hwyPulse * 1800) * d.intensity,
                radiusMinPixels: 9 + hwyPulse * 5,
                radiusMaxPixels: 28,
                stroked: false,
                filled: true,
                getFillColor: (d) => [
                  isDay ? 220 : 244,
                  isDay ? 38 : 63,
                  isDay ? 38 : 94,
                  Math.round((isDay ? 86 : 102) * d.intensity * (0.76 + 0.24 * hwyPulse)),
                ],
                updateTriggers: {
                  getFillColor: [activeMode, minuteBucket],
                },
              }),
              new ScatterplotLayer<ActiveHighwayChokepoint>({
                id: 'bd-highways-chokepoint-ring',
                data: activeChokepoints,
                getPosition: (d) => [d.coords[0], d.coords[1], 3.4],
                getRadius: (d) => (2200 + hwyPulse * 3000) * d.intensity,
                radiusMinPixels: 7 + hwyPulse * 7,
                radiusMaxPixels: 26,
                stroked: true,
                filled: false,
                lineWidthMinPixels: 1.75,
                getLineColor: (d) => [
                  251,
                  146,
                  60,
                  Math.round(210 * d.intensity * (1 - hwyPulse * 0.45)),
                ],
                updateTriggers: {
                  getLineColor: [activeMode, minuteBucket],
                },
              })
            );
          }
        }

        // 2. Wave 2: Bangladesh Railway Network (Subtle Corridor Sheen + Luminous Ray-Trail Comet Trains + Architectural Station Nodes — ZERO train balls!)
        if (vis.bdRailways) {
          const isDay = activeMode === 'daylight';
          const railTailsFlat = activeRailTrains.flatMap((train) =>
            train.tailSegments.map((seg, idx) => ({
              id: `${train.id}-ray-${idx}`,
              train,
              path: seg.path,
              fadeIndex: seg.fadeIndex,
              colorKey: seg.colorKey,
            }))
          );

          // Zoom-scaled architectural station nodes (never cluttering the viewport)
          const visibleStations = BANGLADESH_RAIL_STATIONS.filter((st) => {
            if (st.tier === 'hub') return true;
            if (st.tier === 'major') return zoom >= 8.2;
            return zoom >= 10.4;
          });

          // Fade corridor tint out cleanly when zoomed into city level (zoom >= 10.8) so ONLY OpenFreeMap's exact vector rail tracks appear up close
          const corridorTintFade =
            zoom >= 10.8 ? 0 : zoom <= 9.2 ? 1 : (10.8 - zoom) / 1.6;
          if (corridorTintFade > 0.02) {
            deckLayers.push(
              new PathLayer<(typeof PRECOMPUTED_RAIL_CORRIDOR_PATHS)[number]>({
                id: 'bd-rail-corridor-tint',
                data: PRECOMPUTED_RAIL_CORRIDOR_PATHS,
                getPath: (d) => d.path3d,
                getColor: (d) => {
                  const rgb = getRailCorridorRgb(d.colorKey, activeMode);
                  const baseAlpha = isDay ? 62 : 52;
                  return [
                    rgb[0],
                    rgb[1],
                    rgb[2],
                    Math.round(baseAlpha * corridorTintFade),
                  ];
                },
                getWidth: 160,
                widthMinPixels: 1.15,
                widthMaxPixels: 2.4,
                capRounded: true,
                jointRounded: true,
                updateTriggers: {
                  getColor: [activeMode, Math.round(corridorTintFade * 20)],
                },
              })
            );
          }

          deckLayers.push(
            // Architectural Bangladesh Railway Station Nodes (hover tooltip + click departures popover)
            new ScatterplotLayer<RailwayStation>({
              id: 'bd-rail-stations',
              data: visibleStations,
              getPosition: (d) => [d.coords[0], d.coords[1], 4.2],
              getRadius: (d) => (d.tier === 'hub' ? 420 : d.tier === 'major' ? 280 : 190),
              radiusMinPixels: 3.5,
              radiusMaxPixels: 8.5,
              stroked: true,
              filled: true,
              lineWidthMinPixels: 1.5,
              getFillColor: isDay ? [248, 250, 252, 235] : [9, 13, 22, 235],
              getLineColor: (d) => {
                const rgb = getRailCorridorRgb(d.colorKey, activeMode);
                return [rgb[0], rgb[1], rgb[2], 225];
              },
              pickable: true,
              autoHighlight: true,
              highlightColor: [255, 255, 255, 220],
              onHover: (info) => {
                if (info.object && typeof info.x === 'number' && typeof info.y === 'number') {
                  const st = info.object as RailwayStation;
                  const deps = getNextDeparturesForStation(
                    st.id,
                    simMinutesRef.current,
                    dayOfWeekRef.current,
                    1
                  );
                  const nextSummary = deps[0]
                    ? `Next: ${deps[0].trainName} (${deps[0].trainNumber}) · ${deps[0].scheduledBst}`
                    : `${st.corridorLabel} · ${st.zone}`;
                  setHoveredStation({
                    station: st,
                    x: info.x,
                    y: info.y,
                    nextSummary,
                  });
                } else {
                  setHoveredStation(null);
                }
              },
              onClick: (info) => {
                if (propsRef.current.pinPickMode !== 'none') return;
                if (info.object) {
                  const st = info.object as RailwayStation;
                  propsRef.current.onSelectStation(st);
                }
              },
              updateTriggers: {
                getFillColor: [activeMode],
                getLineColor: [activeMode],
              },
            })
          );

          // Luminous Tapered Ray-Trail Intercity Trains (true-to-scale & razor-sleek at city zoom, glowing comets at country zoom!)
          if (activeRailTrains.length > 0) {
            const railZoomScale =
              zoom >= 11.8 ? 0.16 : zoom <= 8.5 ? 1 : 0.16 + ((11.8 - zoom) / 3.3) * 0.84;
            const isCloseCityZoom = zoom >= 11.5;

            deckLayers.push(
              new PathLayer<(typeof railTailsFlat)[number]>({
                id: 'bd-rail-train-comet-tails',
                data: railTailsFlat,
                getPath: (d) => d.path,
                getColor: (d) => {
                  const rgb = getRailCorridorRgb(d.colorKey, activeMode);
                  const fade = Math.pow(1 - d.fadeIndex, 1.55);
                  const alpha = Math.max(14, Math.round(fade * (isCloseCityZoom ? 165 : isDay ? 215 : 225)));
                  return [rgb[0], rgb[1], rgb[2], alpha];
                },
                getWidth: (d) => 150 * railZoomScale * (1 - d.fadeIndex * 0.72),
                widthMinPixels: isCloseCityZoom ? 1.2 : 1.7,
                widthMaxPixels: isCloseCityZoom ? 3.2 : 6.2,
                capRounded: true,
                jointRounded: true,
                pickable: true,
                onClick: (info) => {
                  if (propsRef.current.pinPickMode !== 'none') return;
                  const obj = info.object as (typeof railTailsFlat)[number] | undefined;
                  if (obj?.train) {
                    propsRef.current.onSelectRailTrain(obj.train);
                  }
                },
              }),
              new PathLayer<LiveIntercityTrainRibbon>({
                id: 'bd-rail-train-head-bloom',
                data: activeRailTrains,
                getPath: (d) => d.bodyPath,
                getColor: (d) => {
                  const rgb = getRailCorridorRgb(d.colorKey, activeMode);
                  return [
                    rgb[0],
                    rgb[1],
                    rgb[2],
                    d.id === followId ? 175 : isCloseCityZoom ? 88 : 122,
                  ];
                },
                getWidth: (d) => (d.id === followId ? 210 : 165) * railZoomScale,
                widthMinPixels: isCloseCityZoom ? 3.2 : 6.5,
                widthMaxPixels: isCloseCityZoom ? 6.5 : 12,
                capRounded: true,
                jointRounded: true,
                pickable: true,
                onClick: (info) => {
                  if (propsRef.current.pinPickMode !== 'none') return;
                  if (info.object) {
                    propsRef.current.onSelectRailTrain(
                      info.object as LiveIntercityTrainRibbon
                    );
                  }
                },
              }),
              new PathLayer<LiveIntercityTrainRibbon>({
                id: 'bd-rail-train-head-body',
                data: activeRailTrains,
                getPath: (d) => d.bodyPath,
                getColor: (d) => {
                  if (d.id === followId) return [255, 255, 255, 255];
                  const rgb = getRailCorridorRgb(d.colorKey, activeMode);
                  return [rgb[0], rgb[1], rgb[2], 245];
                },
                getWidth: 105 * railZoomScale,
                widthMinPixels: isCloseCityZoom ? 2.2 : 4.2,
                widthMaxPixels: isCloseCityZoom ? 4.0 : 7.5,
                capRounded: true,
                jointRounded: true,
                pickable: true,
                autoHighlight: true,
                highlightColor: [255, 255, 255, 235],
                onClick: (info) => {
                  if (propsRef.current.pinPickMode !== 'none') return;
                  if (info.object) {
                    propsRef.current.onSelectRailTrain(
                      info.object as LiveIntercityTrainRibbon
                    );
                  }
                },
              }),
              new PathLayer<LiveIntercityTrainRibbon>({
                id: 'bd-rail-train-head-core',
                data: activeRailTrains,
                getPath: (d) =>
                  d.bodyPath.map(
                    ([lng, lat, z]: LngLatZ) => [lng, lat, z + 0.5] as LngLatZ
                  ),
                getColor: [248, 250, 252, 235],
                getWidth: 42 * railZoomScale,
                widthMinPixels: isCloseCityZoom ? 1.0 : 1.7,
                widthMaxPixels: isCloseCityZoom ? 2.0 : 3.2,
                capRounded: true,
                jointRounded: true,
              })
            );
          }
        }

        // 3. Full Dhaka Metro Master Plan (MRT-6 Live DMTCL + MRT-1/2/4/5N/5S + 2026 Live vs 2033 Full MRT + 5 Interchange Hubs)
        if (vis.dhakaMrt) {
          const isDay = activeMode === 'daylight';
          const isVision2033 = activeEra === '2033';
          const stationPulse = 0.5 + 0.5 * Math.sin(pulseClockRef.current * 2.3);
          const activeTrains = mrtService.trains;
          const tailSegmentsFlat = activeTrains.flatMap((train) =>
            train.tailSegments.map((seg, idx) => ({
              id: `${train.id}-tail-${idx}`,
              path: seg.path,
              fadeIndex: seg.fadeIndex,
            }))
          );

          // 3A. Master Plan Corridors (MRT-1 Emerald, MRT-5N Amber, MRT-5S Violet, MRT-2 Rose, MRT-4 Teal-Slate + MRT-6 Kamalapur Ext)
          if (!isVision2033) {
            // 2026 Live: Subtle, elegant translucent dashed planned corridors + dashed Motijheel->Kamalapur extension
            const dashedAll: MasterDashedSegment[] = [
              ...PRECOMPUTED_MRT6_EXT_DASHED,
              ...PRECOMPUTED_MASTER_DASHED_SEGMENTS,
            ];
            deckLayers.push(
              new PathLayer<MasterDashedSegment>({
                id: 'mrt-master-2026-dashed',
                data: dashedAll,
                getPath: (d) => d.path,
                getColor: (d) => {
                  const rgb = getMetroLineRgb(d.lineId, activeMode);
                  const alpha =
                    d.lineId === 'mrt-6'
                      ? isDay
                        ? 170
                        : 185
                      : isDay
                      ? 105
                      : 92;
                  return [rgb[0], rgb[1], rgb[2], alpha];
                },
                getWidth: (d) => (d.lineId === 'mrt-6' ? 12 : 9.5),
                widthMinPixels: 1.5,
                widthMaxPixels: 3.6,
                capRounded: true,
                jointRounded: true,
                updateTriggers: {
                  getColor: [activeMode],
                },
              })
            );
          } else {
            // 2033 Full MRT Vision: Solid luminous corridors across all 6 lines + subtle station dots + simultaneous color-coded ray trains!
            const visionTailsFlat = visionMrtTrains.flatMap((train) =>
              train.tailSegments.map((seg, idx) => ({
                id: `${train.id}-vtail-${idx}`,
                lineId: seg.lineId,
                path: seg.path,
                fadeIndex: seg.fadeIndex,
              }))
            );

            deckLayers.push(
              // Solidified MRT-6 Motijheel -> Kamalapur Extension
              new PathLayer({
                id: 'mrt6-ext-2033-halo',
                data: [{ path: PRECOMPUTED_MRT6_EXT_SOLID_3D }],
                getPath: (d) => d.path,
                getColor: [
                  palette.mrtTailRgb[0],
                  palette.mrtTailRgb[1],
                  palette.mrtTailRgb[2],
                  isDay ? 56 : 64,
                ],
                getWidth: 32,
                widthMinPixels: 4.2,
                widthMaxPixels: 13,
                capRounded: true,
                jointRounded: true,
              }),
              new PathLayer({
                id: 'mrt6-ext-2033-track',
                data: [{ path: PRECOMPUTED_MRT6_EXT_SOLID_3D }],
                getPath: (d) => d.path,
                getColor: palette.mrtTrack,
                getWidth: 14,
                widthMinPixels: 2.2,
                widthMaxPixels: 6,
                capRounded: true,
                jointRounded: true,
              }),
              // Master Plan Solid Corridor Halos (MRT-1, MRT-5N, MRT-5S, MRT-2, MRT-4)
              new PathLayer<MasterSolidCorridor>({
                id: 'mrt-master-2033-halo',
                data: PRECOMPUTED_MASTER_SOLID_CORRIDORS,
                getPath: (d) => d.path3d,
                getColor: (d) => {
                  const rgb = getMetroLineRgb(d.lineId, activeMode);
                  return [rgb[0], rgb[1], rgb[2], isDay ? 46 : 56];
                },
                getWidth: 30,
                widthMinPixels: 3.8,
                widthMaxPixels: 11.5,
                capRounded: true,
                jointRounded: true,
                updateTriggers: {
                  getColor: [activeMode],
                },
              }),
              // Master Plan Solid Luminous Tracks
              new PathLayer<MasterSolidCorridor>({
                id: 'mrt-master-2033-track',
                data: PRECOMPUTED_MASTER_SOLID_CORRIDORS,
                getPath: (d) => d.path3d,
                getColor: (d) => {
                  const rgb = getMetroLineRgb(d.lineId, activeMode);
                  return [rgb[0], rgb[1], rgb[2], isDay ? 215 : 225];
                },
                getWidth: 13,
                widthMinPixels: 2.0,
                widthMaxPixels: 5.2,
                capRounded: true,
                jointRounded: true,
                updateTriggers: {
                  getColor: [activeMode],
                },
              }),
              // Master Plan Non-Interchange Station Rings (revealed at city zoom)
              ...(zoom >= 11.2
                ? [
                    new ScatterplotLayer<MetroMasterStation>({
                      id: 'mrt-master-2033-stations',
                      data: ALL_MASTER_PLAN_STATIONS,
                      getPosition: (d) => [d.coords[0], d.coords[1], 16.5],
                      getRadius: 44,
                      radiusMinPixels: 3,
                      radiusMaxPixels: 7.5,
                      stroked: true,
                      filled: true,
                      lineWidthMinPixels: 1.4,
                      getFillColor: isDay ? [255, 255, 255, 225] : [11, 13, 18, 225],
                      getLineColor: (d) => {
                        const rgb = getMetroLineRgb(d.lineId, activeMode);
                        return [rgb[0], rgb[1], rgb[2], 230];
                      },
                      updateTriggers: {
                        getFillColor: [activeMode],
                        getLineColor: [activeMode],
                      },
                    }),
                  ]
                : [])
            );

            // Color-coded Elongated Ray Trains gliding across MRT-1, MRT-5N, MRT-5S, MRT-2, MRT-4 (STRICTLY ZERO balls/dots!)
            if (visionMrtTrains.length > 0) {
              deckLayers.push(
                new PathLayer<(typeof visionTailsFlat)[number]>({
                  id: 'mrt-master-2033-train-tails',
                  data: visionTailsFlat,
                  getPath: (d) => d.path,
                  getColor: (d) => {
                    const rgb = getMetroLineRgb(d.lineId, activeMode);
                    const fade = Math.pow(1 - d.fadeIndex, 1.55);
                    const alpha = Math.max(16, Math.round(fade * 205));
                    return [rgb[0], rgb[1], rgb[2], alpha];
                  },
                  getWidth: (d) => 15 * (1 - d.fadeIndex * 0.55),
                  widthMinPixels: 2.0,
                  widthMaxPixels: 6.8,
                  capRounded: true,
                  jointRounded: true,
                  updateTriggers: {
                    getColor: [activeMode],
                  },
                }),
                new PathLayer<LiveMasterMrtTrainRibbon>({
                  id: 'mrt-master-2033-train-bloom',
                  data: visionMrtTrains,
                  getPath: (d) => d.bodyPath,
                  getColor: (d) => {
                    const rgb = getMetroLineRgb(d.lineId, activeMode);
                    return [rgb[0], rgb[1], rgb[2], isDay ? 110 : 138];
                  },
                  getWidth: 36,
                  widthMinPixels: 8,
                  widthMaxPixels: 16,
                  capRounded: true,
                  jointRounded: true,
                  updateTriggers: {
                    getColor: [activeMode],
                  },
                }),
                new PathLayer<LiveMasterMrtTrainRibbon>({
                  id: 'mrt-master-2033-train-body',
                  data: visionMrtTrains,
                  getPath: (d) => d.bodyPath,
                  getColor: (d) => {
                    const rgb = getMetroLineRgb(d.lineId, activeMode);
                    return [rgb[0], rgb[1], rgb[2], 255];
                  },
                  getWidth: 20,
                  widthMinPixels: 4.8,
                  widthMaxPixels: 9.8,
                  capRounded: true,
                  jointRounded: true,
                  updateTriggers: {
                    getColor: [activeMode],
                  },
                }),
                new PathLayer<LiveMasterMrtTrainRibbon>({
                  id: 'mrt-master-2033-train-core',
                  data: visionMrtTrains,
                  getPath: (d) =>
                    d.bodyPath.map(
                      ([lng, lat, z]: LngLatZ) => [lng, lat, z + 0.4] as LngLatZ
                    ),
                  getColor: [248, 250, 252, 245],
                  getWidth: 8,
                  widthMinPixels: 1.9,
                  widthMaxPixels: 4.0,
                  capRounded: true,
                  jointRounded: true,
                })
              );
            }
          }

          // 3B. Live DMTCL MRT Line 6 Elevated Viaduct (z = 18m) + 16 Station Rings (city zoom >= 9.4) + Elongated Ray Trains
          deckLayers.push(
            ...(zoom >= 10.2
              ? [
                  new ColumnLayer({
                    id: 'mrt-viaduct-piers',
                    data: MRT_LINE_6_STATIONS,
                    diskResolution: 12,
                    radius: 14,
                    extruded: true,
                    getPosition: (d) => d.coords,
                    getElevation: () => MRT_ELEVATION_METERS,
                    getFillColor: isDay
                      ? [100, 116, 139, 170]
                      : [30, 41, 59, 220],
                  }),
                ]
              : []),
            new PathLayer({
              id: 'mrt-viaduct-halo',
              data: [{ path: MRT_GLOW_PATH_3D }],
              getPath: (d) => d.path,
              getColor: [
                palette.mrtTailRgb[0],
                palette.mrtTailRgb[1],
                palette.mrtTailRgb[2],
                isDay ? 58 : 62,
              ],
              getWidth: 34,
              widthMinPixels: zoom >= 9.5 ? 4.5 : 2.2,
              widthMaxPixels: 14,
              capRounded: true,
              jointRounded: true,
            }),
            new PathLayer({
              id: 'mrt-viaduct-track',
              data: [{ path: MRT_PATH_3D }],
              getPath: (d) => d.path,
              getColor: palette.mrtTrack,
              getWidth: 14,
              widthMinPixels: zoom >= 9.5 ? 2.2 : 1.3,
              widthMaxPixels: 6,
              capRounded: true,
              jointRounded: true,
            }),
            ...(zoom >= 9.4
              ? [
                  new ScatterplotLayer({
                    id: 'mrt-station-pulse',
                    data: MRT_LINE_6_STATIONS,
                    getPosition: (d) => [
                      d.coords[0],
                      d.coords[1],
                      MRT_ELEVATION_METERS + 0.35,
                    ],
                    getRadius: 72 + stationPulse * 42,
                    radiusMinPixels: 5,
                    radiusMaxPixels: 15,
                    stroked: true,
                    filled: false,
                    lineWidthMinPixels: 1.15,
                    getLineColor: [
                      palette.mrtTailRgb[0],
                      palette.mrtTailRgb[1],
                      palette.mrtTailRgb[2],
                      Math.round(125 - stationPulse * 70),
                    ],
                  }),
                  new ScatterplotLayer({
                    id: 'mrt-station-rings',
                    data: MRT_LINE_6_STATIONS,
                    getPosition: (d) => [
                      d.coords[0],
                      d.coords[1],
                      MRT_ELEVATION_METERS + 0.6,
                    ],
                    getRadius: 56,
                    radiusMinPixels: 4,
                    radiusMaxPixels: 10,
                    stroked: true,
                    filled: true,
                    lineWidthMinPixels: 1.6,
                    getFillColor: isDay ? [255, 255, 255, 220] : [11, 13, 18, 225],
                    getLineColor: palette.mrtStationRing,
                    pickable: true,
                    onClick: (info) => {
                      if (propsRef.current.pinPickMode !== 'none') return;
                      if (info.object) {
                        const st = info.object as (typeof MRT_LINE_6_STATIONS)[number];
                        if (propsRef.current.activeTrip) {
                          propsRef.current.onTripPreviewModeChange('freecam');
                        }
                        propsRef.current.onClearFollowTrain();
                        map.flyTo({
                          center: st.coords,
                          zoom: 15.2,
                          pitch: 60,
                          duration: 1100,
                          essential: true,
                        });
                      }
                    },
                  }),
                ]
              : [])
          );

          if (activeTrains.length > 0) {
            deckLayers.push(
              new PathLayer<(typeof tailSegmentsFlat)[number]>({
                id: 'mrt-train-fading-tails',
                data: tailSegmentsFlat,
                getPath: (d) => d.path,
                getColor: (d) => {
                  const fade = Math.pow(1 - d.fadeIndex, 1.55);
                  const alpha = Math.max(16, Math.round(fade * 205));
                  return [
                    palette.mrtTailRgb[0],
                    palette.mrtTailRgb[1],
                    palette.mrtTailRgb[2],
                    alpha,
                  ];
                },
                getWidth: (d) => 16 * (1 - d.fadeIndex * 0.55),
                widthMinPixels: 2.2,
                widthMaxPixels: 7.5,
                capRounded: true,
                jointRounded: true,
              }),
              new PathLayer({
                id: 'mrt-train-body-bloom',
                data: activeTrains,
                getPath: (d) => d.bodyPath,
                getColor: [
                  palette.mrtTailRgb[0],
                  palette.mrtTailRgb[1],
                  palette.mrtTailRgb[2],
                  isDay ? 115 : 135,
                ],
                getWidth: 40,
                widthMinPixels: 9,
                widthMaxPixels: 18,
                capRounded: true,
                jointRounded: true,
              }),
              new PathLayer({
                id: 'mrt-train-body',
                data: activeTrains,
                getPath: (d) => d.bodyPath,
                getColor: palette.mrtTrainBody,
                getWidth: 22,
                widthMinPixels: 5.5,
                widthMaxPixels: 11,
                capRounded: true,
                jointRounded: true,
              }),
              new PathLayer({
                id: 'mrt-train-core',
                data: activeTrains,
                getPath: (d) =>
                  d.bodyPath.map(
                    ([lng, lat, z]: LngLatZ) => [lng, lat, z + 0.4] as LngLatZ
                  ),
                getColor: palette.mrtTrainCore,
                getWidth: 9,
                widthMinPixels: 2.2,
                widthMaxPixels: 4.5,
                capRounded: true,
                jointRounded: true,
              })
            );
          }

          // 3C. 5 Major Metro Interchange Hubs (Mirpur 10, Karwan Bazar, Notun Bazar, Kamalapur, Gabtoli) — Crisp Double-Ring Architectural Markers
          if (zoom >= 9.6) {
            deckLayers.push(
              new ScatterplotLayer<MetroInterchangeHub>({
                id: 'mrt-interchange-outer-ring',
                data: METRO_INTERCHANGE_HUBS,
                getPosition: (d) => [d.coords[0], d.coords[1], MRT_ELEVATION_METERS + 1.8],
                getRadius: isVision2033 ? 132 : 112,
                radiusMinPixels: isVision2033 ? 9 : 7.5,
                radiusMaxPixels: 16,
                stroked: true,
                filled: true,
                lineWidthMinPixels: 1.8,
                getFillColor: isDay ? [248, 250, 252, 235] : [9, 13, 22, 235],
                getLineColor: isDay ? [15, 23, 42, 230] : [248, 250, 252, 235],
                pickable: true,
                autoHighlight: true,
                highlightColor: [56, 189, 248, 220],
                onHover: (info) => {
                  if (info.object && typeof info.x === 'number' && typeof info.y === 'number') {
                    setHoveredHub({
                      hub: info.object as MetroInterchangeHub,
                      x: info.x,
                      y: info.y,
                    });
                  } else {
                    setHoveredHub(null);
                  }
                },
                onClick: (info) => {
                  if (propsRef.current.pinPickMode !== 'none') return;
                  if (info.object) {
                    const hub = info.object as MetroInterchangeHub;
                    if (propsRef.current.activeTrip) {
                      propsRef.current.onTripPreviewModeChange('freecam');
                    }
                    propsRef.current.onClearFollowTrain();
                    map.flyTo({
                      center: hub.coords,
                      zoom: 14.6,
                      pitch: 58,
                      duration: 1100,
                      essential: true,
                    });
                  }
                },
                updateTriggers: {
                  getFillColor: [activeMode],
                  getLineColor: [activeMode],
                  getRadius: [isVision2033],
                },
              }),
              new ScatterplotLayer<MetroInterchangeHub>({
                id: 'mrt-interchange-inner-ring',
                data: METRO_INTERCHANGE_HUBS,
                getPosition: (d) => [d.coords[0], d.coords[1], MRT_ELEVATION_METERS + 2.2],
                getRadius: isVision2033 ? 68 : 56,
                radiusMinPixels: isVision2033 ? 4.8 : 4.0,
                radiusMaxPixels: 9,
                stroked: true,
                filled: false,
                lineWidthMinPixels: 2.0,
                getLineColor: isVision2033
                  ? isDay
                    ? [5, 150, 105, 245]
                    : [52, 211, 153, 245]
                  : isDay
                  ? [2, 132, 199, 245]
                  : [56, 189, 248, 245],
                updateTriggers: {
                  getLineColor: [activeMode, isVision2033],
                  getRadius: [isVision2033],
                },
              })
            );
          }
        }

        // 4. Draft Origin A / Destination B Pins while picking on map before route resolves
        if (!trip && (originDraft || destDraft)) {
          const draftPins: {
            id: string;
            coords: LngLat;
            fill: [number, number, number, number];
          }[] = [];
          if (originDraft) {
            draftPins.push({
              id: 'draft-origin',
              coords: originDraft,
              fill: [16, 185, 129, 240],
            });
          }
          if (destDraft) {
            draftPins.push({
              id: 'draft-dest',
              coords: destDraft,
              fill: [244, 63, 94, 240],
            });
          }
          deckLayers.push(
            new ColumnLayer({
              id: 'draft-pin-pillars',
              data: draftPins,
              diskResolution: 16,
              radius: 12,
              extruded: true,
              getPosition: (d) => d.coords,
              getElevation: () => 42,
              getFillColor: (d) => d.fill,
            }),
            new ScatterplotLayer({
              id: 'draft-pin-rings',
              data: draftPins,
              getPosition: (d) => [d.coords[0], d.coords[1], 3],
              getRadius: 78,
              radiusMinPixels: 6,
              radiusMaxPixels: 14,
              stroked: true,
              filled: true,
              lineWidthMinPixels: 2,
              getFillColor: (d) => [d.fill[0], d.fill[1], d.fill[2], 70],
              getLineColor: (d) => d.fill,
            })
          );
        }

        // 5. Active "Any Place → Any Place" Simulated Trip (OSRM Ribbon + Sculpted 3D Car OR Translucent Cylinder Beacon)
        let tripTelemetry: TripLiveTelemetry | null = null;
        if (trip && trip.path.length >= 2) {
          tripTelemetry = evaluateLiveTripTelemetry(
            trip,
            minutes,
            tripProgressRef.current
          );
          const routeSegments = buildCongestionRouteSegments(trip, minutes);
          const wakePath = extractTripVehicleWake(trip, tripProgressRef.current, 0.055);
          const beaconPulse = 0.5 + 0.5 * Math.sin(pulseClockRef.current * 4.2);

          const pinNodes = [
            {
              id: 'trip-origin',
              coords: trip.from.coords,
              fill: [16, 185, 129, 240] as [number, number, number, number],
            },
            {
              id: 'trip-dest',
              coords: trip.to.coords,
              fill: [244, 63, 94, 240] as [number, number, number, number],
            },
          ];

          deckLayers.push(
            new PathLayer({
              id: 'sim-trip-route-halo',
              data: [
                {
                  path: trip.path.map(
                    ([lng, lat]) => [lng, lat, 2.2] as LngLatZ
                  ),
                },
              ],
              getPath: (d) => d.path,
              getColor:
                activeMode === 'daylight'
                  ? [15, 23, 42, 65]
                  : [56, 189, 248, 72],
              getWidth: 42,
              widthMinPixels: 7,
              widthMaxPixels: 16,
              capRounded: true,
              jointRounded: true,
            }),
            new PathLayer({
              id: 'sim-trip-route-ribbon',
              data: routeSegments,
              getPath: (d: (typeof routeSegments)[number]) =>
                d.path.map(
                  ([lng, lat]: [number, number]) => [lng, lat, 3.4] as LngLatZ
                ),
              getColor: (d: (typeof routeSegments)[number]) =>
                getRouteRibbonColor(d.congestion, activeMode),
              getWidth: 18,
              widthMinPixels: 3.8,
              widthMaxPixels: 8,
              capRounded: true,
              jointRounded: true,
              updateTriggers: {
                getColor: [activeMode, minuteBucket],
              },
            }),
            new PathLayer({
              id: 'sim-trip-vehicle-wake',
              data: [
                {
                  path: wakePath.map(
                    ([lng, lat]) => [lng, lat, 4.4] as LngLatZ
                  ),
                },
              ],
              getPath: (d) => d.path,
              getColor:
                activeMode === 'daylight'
                  ? [2, 132, 199, 245]
                  : [254, 243, 199, 245],
              getWidth: 16,
              widthMinPixels: 4,
              widthMaxPixels: 8,
              capRounded: true,
              jointRounded: true,
            }),
            new ColumnLayer({
              id: 'sim-trip-endpoints-pillars',
              data: pinNodes,
              diskResolution: 16,
              radius: 10,
              extruded: true,
              getPosition: (d) => d.coords,
              getElevation: () => 34,
              getFillColor: (d) => d.fill,
            }),
            new ScatterplotLayer({
              id: 'sim-trip-endpoints-rings',
              data: pinNodes,
              getPosition: (d) => [d.coords[0], d.coords[1], 3.8],
              getRadius: 85,
              radiusMinPixels: 6.5,
              radiusMaxPixels: 15,
              stroked: true,
              filled: true,
              lineWidthMinPixels: 2,
              getFillColor: (d) => [d.fill[0], d.fill[1], d.fill[2], 70],
              getLineColor: (d) => d.fill,
            })
          );

          if (previewMode === 'cylinder') {
            deckLayers.push(
              new ColumnLayer({
                id: 'sim-trip-cylinder-outer',
                data: [tripTelemetry],
                diskResolution: 24,
                radius: 14,
                extruded: true,
                getPosition: (d) => d.position,
                getElevation: () => 74,
                getFillColor:
                  activeMode === 'daylight'
                    ? [2, 132, 199, 165]
                    : [56, 189, 248, 165],
              }),
              new ColumnLayer({
                id: 'sim-trip-cylinder-core',
                data: [tripTelemetry],
                diskResolution: 20,
                radius: 5.5,
                extruded: true,
                getPosition: (d) => d.position,
                getElevation: () => 82,
                getFillColor:
                  activeMode === 'daylight'
                    ? [224, 242, 254, 235]
                    : [254, 243, 199, 235],
              }),
              new ScatterplotLayer({
                id: 'sim-trip-cylinder-pulse',
                data: [tripTelemetry],
                getPosition: (d) => [d.position[0], d.position[1], 4.5],
                getRadius: 55 + beaconPulse * 75,
                radiusMinPixels: 9 + beaconPulse * 7,
                radiusMaxPixels: 26,
                stroked: true,
                filled: false,
                lineWidthMinPixels: 2,
                getLineColor:
                  activeMode === 'daylight'
                    ? [2, 132, 199, Math.round(210 - beaconPulse * 140)]
                    : [56, 189, 248, Math.round(230 - beaconPulse * 150)],
              })
            );
          } else {
            const carScale = zoom >= 15.5 ? 1.25 : zoom >= 14 ? 1.55 : 1.95;
            const carParts = buildSculpted3DCarGeometry(
              tripTelemetry.position,
              tripTelemetry.bearing,
              carScale
            );

            deckLayers.push(
              new PolygonLayer<SculptedCarPartPolygon>({
                id: 'sim-trip-sculpted-3d-car',
                data: carParts,
                extruded: true,
                wireframe: false,
                stroked: true,
                lineWidthMinPixels: 1.2,
                getPolygon: (d) =>
                  d.polygon.map(
                    ([lng, lat]) => [lng, lat, d.baseElevation] as LngLatZ
                  ),
                getElevation: (d) => d.extrusionHeight,
                getFillColor: (d) => {
                  const isDay = activeMode === 'daylight';
                  if (d.kind === 'shadow') {
                    return isDay ? [15, 23, 42, 85] : [3, 7, 18, 190];
                  }
                  if (d.kind === 'headlight') {
                    return isDay ? [245, 158, 11, 160] : [254, 243, 199, 175];
                  }
                  if (d.kind === 'taillight') {
                    return [239, 68, 68, 255];
                  }
                  if (d.kind === 'cabin') {
                    return isDay ? [15, 23, 42, 245] : [14, 165, 233, 240];
                  }
                  if (d.kind === 'roof') {
                    return isDay ? [248, 250, 252, 255] : [241, 245, 249, 255];
                  }
                  // chassis
                  return isDay ? [30, 41, 59, 255] : [226, 232, 240, 255];
                },
                getLineColor: (d) => {
                  if (d.kind === 'chassis') {
                    return [56, 189, 248, 245];
                  }
                  if (d.kind === 'cabin' || d.kind === 'roof') {
                    return [240, 249, 255, 235];
                  }
                  return [0, 0, 0, 0];
                },
                updateTriggers: {
                  getFillColor: [activeMode],
                  getLineColor: [activeMode],
                },
              })
            );
          }
        }

        overlay.setProps({ layers: deckLayers as never });
        return {
          mrtService,
          visionMrtCount: visionMrtTrains.length,
          activeRailTrains,
          tripTelemetry,
        };
      };

      let renderedWhilePaused = false;

      renderDeckRef.current = () => {
        renderedWhilePaused = false;
        buildAndPushDeckLayers();
      };

      // Main 60fps simulation & chase-cam animation loop (paced on software WebGL, idle when paused)
      let rafId = 0;
      let timeoutId = 0;
      let lastTs = performance.now();
      let lastHudSyncTs = 0;
      let destroyed = false;

      const tick = (now: number) => {
        if (destroyed) return;
        const dtSec = Math.min(0.12, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;

        const {
          isPlaying: playing,
          isLiveSynced: liveSynced,
          simSpeed: speed,
          cinemaReelActive: reelActive,
          activeTrip: trip,
          tripPreviewMode: previewMode,
          followedTrainId: followId,
        } = propsRef.current;

        if ((trip?.id ?? null) !== lastTripIdRef.current) {
          lastTripIdRef.current = trip?.id ?? null;
          tripProgressRef.current = 0.12;
          renderedWhilePaused = false;
        }

        const congestion = getCongestionProfile(simMinutesRef.current);

        if (playing || reelActive) {
          renderedWhilePaused = false;
          pulseClockRef.current += dtSec;

          if (!reelActive) {
            if (liveSynced && speed === 1) {
              const liveBst = getCurrentBstClock();
              simMinutesRef.current = liveBst.minutesOfDay;
              dayOfWeekRef.current = liveBst.dayOfWeek;
            } else {
              const nextMin = simMinutesRef.current + (dtSec / 60) * speed;
              if (nextMin >= MINUTES_PER_DAY) {
                simMinutesRef.current = nextMin % MINUTES_PER_DAY;
                dayOfWeekRef.current = (dayOfWeekRef.current + 1) % 7;
              } else {
                simMinutesRef.current = nextMin;
              }
            }
          }

          const trafficSpeedBoost =
            speed === 1 ? 1 : speed === 10 ? 1.55 : speed === 60 ? 2.4 : 3.4;
          const trafficStep =
            dtSec * (9.5 * congestion.speedMultiplier) * trafficSpeedBoost;
          trafficPhaseRef.current =
            (trafficPhaseRef.current + trafficStep) % TRAFFIC_LOOP_PERIOD;

          if (trip && trip.distanceKm > 0) {
            const carBoost =
              speed === 1 ? 1 : speed === 10 ? 1.5 : speed === 60 ? 2.3 : 3.2;
            const progressPerSec =
              (0.02 + congestion.speedMultiplier * 0.026) * carBoost;
            tripProgressRef.current =
              (tripProgressRef.current + dtSec * progressPerSec) % 1;
          }
        }

        const shouldRenderFrame = playing || reelActive || !renderedWhilePaused;
        if (shouldRenderFrame) {
          if (!playing && !reelActive) {
            renderedWhilePaused = true;
          }
          const { mrtService, visionMrtCount, activeRailTrains, tripTelemetry } =
            buildAndPushDeckLayers();

          // Smooth 3D Camera Driver: Cinema Reel > Intercity Train Follow > Trip Chase-Cam > Subtle Ambient Drift
          const followedTrain = followId
            ? activeRailTrains.find((t) => t.id === followId) ?? null
            : null;

          if (reelActive) {
            ambientDriftActiveRef.current = false;
            const elapsedSec = Math.max(
              0,
              (now - cinemaReelStartedAtRef.current) / 1000
            );
            const reelFrame = evaluateCinemaReelState(elapsedSec);
            map.jumpTo({
              center: reelFrame.camera.center,
              zoom: reelFrame.camera.zoom,
              pitch: reelFrame.camera.pitch,
              bearing: reelFrame.camera.bearing,
            });
            syncAllOverlays();

            const shotChanged = reelFrame.shotIndex !== lastReelShotIndexRef.current;
            if (shotChanged || reelFrame.finished || now - lastReelHudSyncRef.current >= 120) {
              lastReelShotIndexRef.current = reelFrame.shotIndex;
              lastReelHudSyncRef.current = now;
              propsRef.current.onCinemaReelUpdate({
                shotIndex: reelFrame.shotIndex,
                totalShots: reelFrame.totalShots,
                caption: reelFrame.shot.caption,
                subcaption: reelFrame.shot.subcaption,
                progress: reelFrame.progress,
                targetMinutes: shotChanged ? reelFrame.shot.targetMinutes : undefined,
                targetEra: shotChanged ? reelFrame.shot.targetEra : undefined,
                finished: reelFrame.finished,
              });
            }
          } else {
            lastReelShotIndexRef.current = -1;
            if (playing && followedTrain && !userDraggingRef.current && !map.isMoving()) {
              const curCenter = map.getCenter();
              const alpha = 1 - Math.exp(-5.0 * dtSec);
              const nextLng =
                curCenter.lng + (followedTrain.position[0] - curCenter.lng) * alpha;
              const nextLat =
                curCenter.lat + (followedTrain.position[1] - curCenter.lat) * alpha;
              map.jumpTo({
                center: [nextLng, nextLat],
              });
            } else if (
              playing &&
              trip &&
              tripTelemetry &&
              (previewMode === 'car3d' || previewMode === 'cylinder') &&
              !userDraggingRef.current &&
              !map.isMoving()
            ) {
              const curCenter = map.getCenter();
              const curBearing = map.getBearing();
              const alpha = 1 - Math.exp(-4.6 * dtSec);
              const nextLng =
                curCenter.lng + (tripTelemetry.position[0] - curCenter.lng) * alpha;
              const nextLat =
                curCenter.lat + (tripTelemetry.position[1] - curCenter.lat) * alpha;

              const deltaB = ((tripTelemetry.bearing - curBearing + 540) % 360) - 180;
              const nextBearing = curBearing + deltaB * (1 - Math.exp(-2.4 * dtSec));

              map.jumpTo({
                center: [nextLng, nextLat],
                bearing: nextBearing,
                pitch: previewMode === 'car3d' ? 66 : 62,
              });
            } else if (
              ambientDriftActiveRef.current &&
              playing &&
              !softwareGl &&
              !userDraggingRef.current &&
              !map.isMoving() &&
              !trip &&
              !followId
            ) {
              // Subtle 0.04°/sec cinematic ambient bearing drift on hero load until first user input
              map.setBearing(map.getBearing() + 0.04 * dtSec);
            }
          }

          // Throttle React HUD telemetry sync to ~6Hz (always sync on paused render)
          if (!playing || now - lastHudSyncTs >= 165) {
            lastHudSyncTs = now;
            propsRef.current.onSyncHud({
              simMinutes: simMinutesRef.current,
              dayOfWeek: dayOfWeekRef.current,
              mrtService,
              visionMrtCount,
              activeRailTrains,
              followedTrain,
              tripTelemetry,
              centerLabel: formatCoordsLabel(map),
              extractedRoadCount: extractedRoadCountRef.current,
            });
          }
        }

        if (!playing && !reelActive) {
          timeoutId = window.setTimeout(() => {
            rafId = requestAnimationFrame(tick);
          }, 220);
        } else if (softwareGl) {
          timeoutId = window.setTimeout(() => {
            rafId = requestAnimationFrame(tick);
          }, 150);
        } else {
          rafId = requestAnimationFrame(tick);
        }
      };

      rafId = requestAnimationFrame(tick);

      return () => {
        destroyed = true;
        hwyHydrateAbort.abort();
        cancelAnimationFrame(rafId);
        clearTimeout(timeoutId);
        if (roadExtractDebounceRef.current !== null) {
          window.clearTimeout(roadExtractDebounceRef.current);
        }
        canvas.removeEventListener('pointerdown', cancelAmbientAndReelOnUserInput);
        canvas.removeEventListener('wheel', cancelAmbientAndReelOnUserInput);
        canvas.removeEventListener('touchstart', cancelAmbientAndReelOnUserInput);
        canvas.removeEventListener('webglcontextlost', handleContextLost);
        canvas.removeEventListener('webglcontextrestored', handleContextRestored);
        map.off('dragstart', handleDragStart);
        map.off('dragend', handleDragEnd);
        map.off('click', handleMapClick);
        map.off('idle', handleIdle);
        map.off('move', syncAllOverlays);
        map.off('zoom', syncAllOverlays);
        map.off('pitch', syncAllOverlays);
        map.off('moveend', scheduleRoadExtract);
        map.off('sourcedata', handleSourceData);
        try {
          map.removeControl(overlay as unknown as maplibregl.IControl);
        } catch {
          // ignore
        }
        overlay.finalize();
        map.remove();
        mapRef.current = null;
        overlayRef.current = null;
      };
    }, [simMinutesRef, dayOfWeekRef, cinemaReelStartedAtRef]);

    // Switch OpenFreeMap style cleanly when Visual Mode changes and sync Atmosphere + Water + 3D Buildings + Typography + Mask + Rail/Hwy
    useEffect(() => {
      const map = mapRef.current;
      if (!map) return;
      const applyStyleLayers = () => {
        ensureAtmosphericSkyAndLight(map, mode);
        ensureReflectiveWaterStyle(map, mode);
        ensure3DBuildingsLayer(map, mode, layers.buildings3D);
        ensureCleanMapTypography(map, mode);
        ensureBangladeshBorderMask(map, mode);
        ensureOpenFreeMapRailwayLayers(map, mode, layers.bdRailways);
        ensureOpenFreeMapHighwayLayers(map, mode, layers.highways);
      };
      if (currentStyleModeRef.current !== mode) {
        currentStyleModeRef.current = mode;
        map.setStyle(MAP_STYLES[mode]);
      } else {
        try {
          applyStyleLayers();
        } catch {
          map.once('styledata', applyStyleLayers);
        }
      }
      renderDeckRef.current?.();
      syncShieldsRef.current?.();
      syncCalloutsRef.current?.();
    }, [mode, layers.buildings3D, layers.bdRailways, layers.highways]);

    // Immediately re-render deck.gl when era, layer visibility, rain, trip, followed train, reel, or scrub changes
    useEffect(() => {
      renderDeckRef.current?.();
      syncShieldsRef.current?.();
      syncCalloutsRef.current?.();
    }, [
      metroEra,
      layers,
      monsoonRain,
      cinemaReelActive,
      activeTrip,
      tripPreviewMode,
      followedTrainId,
      draftOrigin,
      draftDestination,
      scrubVersion,
    ]);

    // Fly smoothly onto any clicked/searched moving intercity train
    useEffect(() => {
      if (!followedTrainId || !mapRef.current) return;
      const liveTrains = evaluateLiveBangladeshRailways(
        simMinutesRef.current,
        dayOfWeekRef.current
      );
      const target = liveTrains.find((t) => t.id === followedTrainId);
      if (!target) return;

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      mapRef.current.flyTo({
        center: [target.position[0], target.position[1]],
        zoom: 10.6,
        pitch: 56,
        bearing: (target.bearing + 22) % 360,
        duration: reduced ? 0 : 1200,
        essential: true,
      });
    }, [followedTrainId, simMinutesRef, dayOfWeekRef]);

    // Automatically swoop into low-angle 3D Car / Cylinder Chase-Cam whenever a trip starts or preview mode switches
    useEffect(() => {
      if (!activeTrip || !mapRef.current) return;
      if (tripPreviewMode === 'freecam') return;

      const snapshot = evaluateLiveTripTelemetry(
        activeTrip,
        simMinutesRef.current,
        tripProgressRef.current
      );
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const isIntercityTrip = activeTrip.distanceKm > 35;
      mapRef.current.flyTo({
        center: snapshot.position,
        zoom: isIntercityTrip
          ? tripPreviewMode === 'car3d'
            ? 13.6
            : 12.8
          : tripPreviewMode === 'car3d'
            ? 16.0
            : 15.35,
        pitch: tripPreviewMode === 'car3d' ? 66 : 62,
        bearing: snapshot.bearing,
        duration: reduced ? 0 : 1150,
        essential: true,
      });
    }, [activeTrip, tripPreviewMode, simMinutesRef]);

    const slateBackdrop =
      mode === 'daylight'
        ? '#E5E9EF'
        : mode === 'blueprint'
        ? '#0D1522'
        : '#070B14';

    const horizonHazeGradient =
      mode === 'daylight'
        ? 'linear-gradient(to bottom, rgba(226, 236, 245, 0.88) 0%, rgba(235, 241, 248, 0.42) 48%, rgba(235, 241, 248, 0) 100%)'
        : mode === 'blueprint'
        ? 'linear-gradient(to bottom, rgba(9, 19, 36, 0.92) 0%, rgba(18, 38, 66, 0.48) 46%, rgba(18, 38, 66, 0) 100%)'
        : 'linear-gradient(to bottom, rgba(7, 11, 20, 0.94) 0%, rgba(15, 27, 51, 0.50) 46%, rgba(15, 27, 51, 0) 100%)';

    const calloutInk =
      mode === 'daylight'
        ? 'rgba(15, 23, 42, 0.88)'
        : 'rgba(241, 245, 249, 0.92)';
    const calloutStemColor =
      mode === 'daylight'
        ? 'rgba(15, 23, 42, 0.34)'
        : 'rgba(148, 163, 184, 0.42)';
    const calloutTextShadow =
      mode === 'daylight'
        ? '0 1px 6px rgba(255, 255, 255, 0.92)'
        : '0 1px 8px rgba(4, 7, 15, 0.96), 0 0 2px rgba(4, 7, 15, 0.9)';

    return (
      <div
        className="relative h-full w-full overflow-hidden"
        style={{ backgroundColor: slateBackdrop }}
      >
        <div
          ref={containerRef}
          data-testid="deshpulse-3d-map"
          data-map-ready={mapReady ? 'true' : 'false'}
          data-visual-mode={mode}
          data-pin-pick={pinPickMode}
          className={`h-full w-full ${pinPickMode !== 'none' ? 'cursor-crosshair' : ''}`}
          style={{ backgroundColor: slateBackdrop }}
        />

        {/* Atmospheric Horizon Haze Scrim (blends steep 3D horizon seamlessly into midnight/blueprint/alabaster sky) */}
        <div
          ref={horizonHazeElRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-[5] h-[24%] transition-opacity duration-200"
          style={{
            background: horizonHazeGradient,
            opacity: 1,
          }}
        />

        {/* Ultra-Clean Curated Architectural 3D Callouts (9 Dhaka Landmarks + Jatiya Sangsad & 8 Country Hubs, zero React re-renders) */}
        <div
          data-testid="architectural-callouts-layer"
          className="pointer-events-none absolute inset-0 z-[9] overflow-hidden"
          aria-hidden="true"
        >
          {DHAKA_ARCHITECTURAL_CALLOUTS.map((item) => (
            <div
              key={item.id}
              ref={(node) => {
                dhakaCalloutElsRef.current[item.id] = node;
              }}
              data-testid={`dhaka-callout-${item.id}`}
              className="pointer-events-none absolute top-0 left-0 flex flex-col items-center transition-opacity duration-200"
              style={{ opacity: 0 }}
            >
              <div
                className="font-telemetry flex items-center gap-1.5 whitespace-nowrap text-[10px] font-medium uppercase tracking-[0.14em]"
                style={{
                  color: calloutInk,
                  textShadow: calloutTextShadow,
                }}
              >
                {item.isLandmark && (
                  <svg
                    width="9"
                    height="9"
                    viewBox="0 0 12 12"
                    fill="none"
                    className="shrink-0"
                    aria-hidden="true"
                  >
                    <polygon
                      points="6,0.8 11.2,6 6,11.2 0.8,6"
                      stroke={mode === 'daylight' ? '#0284C7' : '#38BDF8'}
                      strokeWidth="1.2"
                      fill="none"
                    />
                    <circle
                      cx="6"
                      cy="6"
                      r="1.4"
                      fill={mode === 'daylight' ? '#0284C7' : '#38BDF8'}
                    />
                  </svg>
                )}
                <span>{item.label}</span>
              </div>
              <div
                className="mt-0.5 h-[16px] w-px"
                style={{
                  background: `linear-gradient(to bottom, ${calloutStemColor}, transparent)`,
                }}
              />
              <span
                className="h-[3px] w-[3px] rounded-full"
                style={{
                  backgroundColor: item.isLandmark
                    ? mode === 'daylight'
                      ? '#0284C7'
                      : '#38BDF8'
                    : calloutInk,
                  opacity: 0.72,
                }}
              />
            </div>
          ))}

          {COUNTRY_HUB_CALLOUTS.map((hub) => (
            <div
              key={hub.id}
              ref={(node) => {
                countryCalloutElsRef.current[hub.id] = node;
              }}
              data-testid={`country-callout-${hub.id}`}
              className="pointer-events-none absolute top-0 left-0 flex flex-col items-center transition-opacity duration-200"
              style={{ opacity: 0 }}
            >
              <div
                className="font-telemetry flex items-center gap-1 whitespace-nowrap text-[10px] font-medium uppercase tracking-[0.14em]"
                style={{
                  color:
                    hub.tier === 'infra'
                      ? mode === 'daylight'
                        ? '#0369A1'
                        : '#7DD3FC'
                      : calloutInk,
                  textShadow: calloutTextShadow,
                }}
              >
                {hub.tier === 'capital' && (
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor: mode === 'daylight' ? '#0284C7' : '#38BDF8',
                    }}
                  />
                )}
                <span>{hub.label}</span>
              </div>
              <div
                className="mt-0.5 h-[12px] w-px"
                style={{
                  background: `linear-gradient(to bottom, ${calloutStemColor}, transparent)`,
                }}
              />
              <span
                className="h-[3px] w-[3px] rounded-full"
                style={{
                  backgroundColor:
                    hub.tier === 'infra'
                      ? mode === 'daylight'
                        ? '#0284C7'
                        : '#38BDF8'
                      : calloutInk,
                  opacity: 0.72,
                }}
              />
            </div>
          ))}
        </div>

        {/* Sleek Minimal De-Overlapped N1–N8 National Highway Shield Badges (strictly zoom <= 10.5, zero 60Hz React re-renders) */}
        <div
          data-testid="highway-shields-layer"
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
          aria-hidden={!layers.highways}
        >
          {BANGLADESH_NATIONAL_HIGHWAYS.map((hwy) => (
            <button
              key={hwy.id}
              ref={(node) => {
                shieldElsRef.current[hwy.code] = node;
              }}
              type="button"
              data-testid={`highway-shield-${hwy.code}`}
              title={`${hwy.code} · ${hwy.name} (${hwy.lengthKm} km)`}
              aria-label={`Inspect ${hwy.code} ${hwy.name}`}
              onClick={() => {
                const map = mapRef.current;
                if (!map) return;
                const reduced = window.matchMedia(
                  '(prefers-reduced-motion: reduce)'
                ).matches;
                map.flyTo({
                  center: hwy.shieldCoord,
                  zoom: 8.8,
                  pitch: 46,
                  duration: reduced ? 0 : 950,
                  essential: true,
                });
              }}
              className="cad-glass cad-pressable font-telemetry absolute top-0 left-0 flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-[var(--ink-primary)] transition-opacity duration-150"
              style={{
                opacity: 0,
                pointerEvents: 'none',
                borderColor:
                  mode === 'daylight'
                    ? 'rgba(180, 83, 9, 0.42)'
                    : 'rgba(245, 158, 11, 0.45)',
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  backgroundColor: mode === 'daylight' ? '#D97706' : '#FBBF24',
                }}
                aria-hidden="true"
              />
              <span>{hwy.code}</span>
            </button>
          ))}
        </div>

        {/* Crisp Architectural Hover Tooltip for Dhaka Metro Interchange Hubs */}
        {hoveredHub && (
          <div
            className="cad-glass-elevated pointer-events-none fixed z-30 max-w-[270px] rounded-xl px-2.5 py-1.5"
            style={{
              left: Math.min(window.innerWidth - 280, Math.max(12, hoveredHub.x + 14)),
              top: Math.max(64, hoveredHub.y - 46),
            }}
          >
            <div className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: hoveredHub.hub.accentHex }}
              />
              <span className="truncate text-[11.5px] font-semibold text-[var(--ink-primary)]">
                {hoveredHub.hub.name} Interchange
              </span>
            </div>
            <div className="font-telemetry mt-0.5 truncate text-[10px] text-[var(--ink-secondary)]">
              {hoveredHub.hub.lines.join(' · ')}
            </div>
          </div>
        )}

        {/* Crisp Architectural Hover Tooltip for Bangladesh Railway Stations */}
        {hoveredStation && !hoveredHub && (
          <div
            className="cad-glass-elevated pointer-events-none fixed z-30 max-w-[270px] rounded-xl px-2.5 py-1.5"
            style={{
              left: Math.min(window.innerWidth - 280, Math.max(12, hoveredStation.x + 14)),
              top: Math.max(64, hoveredStation.y - 46),
            }}
          >
            <div className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{
                  backgroundColor: getRailCorridorHex(
                    hoveredStation.station.colorKey,
                    mode
                  ),
                }}
              />
              <span className="truncate text-[11.5px] font-semibold text-[var(--ink-primary)]">
                {hoveredStation.station.name}
              </span>
              <span className="font-telemetry ml-auto text-[10px] text-[var(--ink-muted)]">
                {hoveredStation.station.code}
              </span>
            </div>
            <div className="font-telemetry mt-0.5 truncate text-[10px] text-[var(--ink-secondary)]">
              {hoveredStation.nextSummary}
            </div>
          </div>
        )}

        {!mapReady && (
          <div
            className="pointer-events-none absolute inset-0 z-[2] flex items-center justify-center transition-opacity duration-300"
            style={{
              background:
                mode === 'daylight'
                  ? 'radial-gradient(circle at 50% 45%, #F1F5F9, #E5E9EF)'
                  : mode === 'blueprint'
                  ? 'radial-gradient(circle at 50% 45%, #162338, #0D1522)'
                  : 'radial-gradient(circle at 50% 45%, #101622, #050608)',
            }}
          >
            <div className="flex flex-col items-center gap-2 text-center">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-sky-400/30 border-t-sky-400" />
              <span className="font-telemetry text-xs tracking-wider text-slate-400">
                INITIALIZING DHAKA &amp; BANGLADESH RAILWAY 3D NETWORK
              </span>
            </div>
          </div>
        )}

        {contextLost && (
          <div
            role="alert"
            className="cad-glass-elevated absolute inset-4 z-50 flex flex-col items-center justify-center rounded-2xl p-6 text-center"
          >
            <h2 className="text-base font-semibold">WebGL Graphics Context Paused</h2>
            <p className="mt-1.5 max-w-md text-xs text-[var(--ink-secondary)]">
              The browser suspended the 3D viewport context. Reloading restores full 60fps OpenFreeMap buildings, live Dhaka traffic, and Bangladesh Railways.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="cad-pressable mt-4 rounded-lg bg-sky-500 px-4 py-2 text-xs font-medium text-white"
            >
              Restore 3D Viewport
            </button>
          </div>
        )}
      </div>
    );
  }
);
