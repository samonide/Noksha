import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CINEMA_REEL_DURATION_SEC,
  CINEMA_REEL_SHOTS,
  COUNTRY_HUB_CALLOUTS,
  DHAKA_ARCHITECTURAL_CALLOUTS,
  evaluateCinemaReelState,
} from '../data/architecturalCallouts';
import {
  BANGLADESH_BORDER_RING,
  BANGLADESH_MAX_BOUNDS,
  buildBangladeshBorderLineGeoJson,
  buildBangladeshInvertedMaskGeoJson,
} from '../data/bangladeshBorder';
import {
  DHAKA_GOD_EYE_CAMERA,
  MRT_ELEVATION_METERS,
  MRT_LINE_6_PATH,
  MRT_LINE_6_STATIONS,
} from '../data/bangladeshNetwork';
import {
  BANGLADESH_NATIONAL_HIGHWAYS,
  buildNationalHighwayStreams,
  estimateActiveHighwayFlowCount,
  evaluateHighwayChokepoints,
  NATIONAL_HIGHWAY_CHOKEPOINTS,
} from '../data/bangladeshHighways';
import {
  BANGLADESH_INTERCITY_SCHEDULES,
  BANGLADESH_RAIL_CORRIDORS,
  BANGLADESH_RAIL_STATIONS,
  getRailCorridorHex,
} from '../data/bangladeshRailways';
import {
  DHAKA_METRO_MASTER_LINES,
  METRO_INTERCHANGE_HUBS,
  MRT_LINE_6_KAMALAPUR_EXTENSION_PATH,
  PRECOMPUTED_MASTER_DASHED_SEGMENTS,
  evaluateVision2033MrtTrains,
} from '../data/dhakaMetroNetwork';
import {
  buildCongestionSparklinePath,
  evaluateDhakaTrafficAtMinute,
  getActiveDhakaHotzoneGlows,
  getAerialTrafficColors,
  getHotzoneGaussianWeight,
  getLocalCongestionAtCoord,
} from '../data/dhakaTrafficSchedule';
import { buildSculpted3DCarGeometry, projectCarPoint } from './car3dGeometry';
import {
  buildDmtclDepartureTable,
  evaluateDmtclMrtService,
  getCurrentBstClock,
  getDmtclHeadwayMinutes,
} from './mrtSchedule';
import {
  evaluateLiveBangladeshRailways,
  evaluateTrainActiveElapsed,
  getNextDeparturesForStation,
  searchRailTrainsAndStations,
} from './railwaySchedule';
import {
  buildRealRoadTrafficStreams,
  extractRealRoadSegments,
  normalizeRoadClass,
} from './roadTrafficExtractor';
import {
  computeTelemetrySnapshot,
  formatBstTime,
  getCongestionProfile,
  haversineApproxKm,
  measurePolyline,
} from './simulation';
import {
  buildCongestionRouteSegments,
  computeRouteEtaMinutes,
  detectRouteBottlenecks,
  evaluateLiveTripTelemetry,
} from './tripRouter';
import type { SimulatedTripRoute } from '../types/simulation';

describe('Wave 1 & 2 High-Resolution Bangladesh Border Mask & Bounds', () => {
  it('builds a closed high-resolution inverted polygon mask around Bangladesh with >= 200 smooth vertices', () => {
    const mask = buildBangladeshInvertedMaskGeoJson();
    assert.equal(mask.type, 'FeatureCollection');
    const maskGeom = mask.features[0].geometry;
    assert.equal(maskGeom.type, 'Polygon');
    assert.equal(maskGeom.coordinates.length, 2);

    const outer = maskGeom.coordinates[0];
    const hole = maskGeom.coordinates[1];
    assert.deepEqual(outer[0], outer[outer.length - 1]);
    assert.deepEqual(hole[0], hole[hole.length - 1]);
    assert.ok(
      hole.length >= 200,
      `High-resolution Bangladesh border polygon must have >= 200 vertices (got ${hole.length})`
    );

    const borderLine = buildBangladeshBorderLineGeoJson();
    assert.equal(borderLine.type, 'FeatureCollection');
    const borderGeom = borderLine.features[0].geometry;
    assert.equal(borderGeom.type, 'LineString');
    assert.equal(borderGeom.coordinates.length, BANGLADESH_BORDER_RING.length);
  });

  it('bounds Dhaka God-Eye View cleanly inside BANGLADESH_MAX_BOUNDS', () => {
    const [[minLng, minLat], [maxLng, maxLat]] = BANGLADESH_MAX_BOUNDS;
    const [dhakaLng, dhakaLat] = DHAKA_GOD_EYE_CAMERA.center;
    assert.ok(dhakaLng > minLng && dhakaLng < maxLng);
    assert.ok(dhakaLat > minLat && dhakaLat < maxLat);
  });
});

describe('Verified DMTCL Dhaka MRT Line 6 Schedule & Train Ribbons', () => {
  it('contains all 16 stations from Uttara North to Motijheel including Bangladesh Secretariat', () => {
    assert.equal(MRT_LINE_6_STATIONS.length, 16);
    assert.equal(MRT_LINE_6_STATIONS[0].name, 'Uttara North');
    assert.equal(MRT_LINE_6_STATIONS[14].name, 'Bangladesh Secretariat');
    assert.equal(MRT_LINE_6_STATIONS[15].name, 'Motijheel');
    assert.ok(MRT_LINE_6_PATH.length >= 25);
  });

  it('computes real BST clock (UTC+6) deterministically from UTC Date', () => {
    const utcFriday = new Date('2026-06-12T04:30:00Z');
    const bst = getCurrentBstClock(utcFriday);
    assert.equal(bst.dayOfWeek, 5);
    assert.equal(bst.dayShort, 'FRI');
    assert.equal(bst.minutesOfDay, 10 * 60 + 30);
  });

  it('enforces DMTCL Friday morning closure with MRT-6: STARTS 15:00 FRI banner and afternoon service', () => {
    const friMorning = evaluateDmtclMrtService(10 * 60, 5);
    assert.equal(friMorning.inService, false);
    assert.equal(friMorning.trains.length, 0);
    assert.equal(friMorning.statusBanner, 'MRT-6: STARTS 15:00 FRI');

    const friAfternoon = evaluateDmtclMrtService(17 * 60 + 30, 5);
    assert.equal(friAfternoon.inService, true);
    assert.ok(friAfternoon.trains.length >= 8);
  });

  it('enforces Sat-Thu peak headways (5.5m) vs midday (9m) vs early/late (16m) and elongated train ribbons with fading tails', () => {
    assert.equal(getDmtclHeadwayMinutes(9 * 60, false), 5.5);
    assert.equal(getDmtclHeadwayMinutes(18 * 60, false), 5.5);
    assert.equal(getDmtclHeadwayMinutes(13 * 60, false), 9);
    assert.equal(getDmtclHeadwayMinutes(6 * 60 + 45, false), 16);

    const weekdaySouth = buildDmtclDepartureTable('southbound', false);
    assert.equal(weekdaySouth[0], 6 * 60 + 30);
    assert.ok(weekdaySouth[weekdaySouth.length - 1] <= 21 * 60 + 50.01);

    const peakSnap = evaluateDmtclMrtService(9 * 60, 1);
    assert.equal(peakSnap.inService, true);
    assert.ok(peakSnap.trains.length >= 10);

    for (const train of peakSnap.trains) {
      assert.ok(train.bodyPath.length >= 5, 'Train body must be an elongated curved polyline');
      assert.ok(train.tailSegments.length >= 1, 'Train must emit a luminous fading tail');
      for (const pt of train.bodyPath) {
        assert.ok(pt[2] > MRT_ELEVATION_METERS, 'Train must glide atop elevated 18m viaduct');
      }
      for (let i = 1; i < train.tailSegments.length; i++) {
        assert.ok(
          train.tailSegments[i].fadeIndex > train.tailSegments[i - 1].fadeIndex,
          'Tail fadeIndex must increase monotonically toward the trailing tip'
        );
      }
    }
  });
});

describe('Wave 2 Complete Bangladesh Railway Network & Live BST Schedules', () => {
  it('defines dense geographically accurate rail corridors across East & West Zones and >= 45 major stations', () => {
    assert.ok(
      BANGLADESH_RAIL_STATIONS.length >= 45,
      `Expected >= 45 stations (got ${BANGLADESH_RAIL_STATIONS.length})`
    );
    assert.ok(BANGLADESH_RAIL_CORRIDORS.length >= 10);
    assert.ok(BANGLADESH_INTERCITY_SCHEDULES.length >= 30);

    for (const corridor of BANGLADESH_RAIL_CORRIDORS) {
      assert.ok(
        corridor.path.length >= 5,
        `Corridor ${corridor.id} must have multi-point track curves, not a straight line`
      );
      assert.ok(corridor.stationIds.length >= 2);
    }

    const chattogramMainline = BANGLADESH_RAIL_CORRIDORS.find(
      (c) => c.id === 'dhaka-chattogram'
    )!;
    assert.ok(chattogramMainline.path.length >= 20);
    assert.notEqual(
      getRailCorridorHex('eastern', 'obsidian'),
      getRailCorridorHex('coxsbazar', 'obsidian')
    );
  });

  it('enforces published weekly off-days (Suborno Express 701/702 off Mondays) and overnight midnight wrap (Turna 741 & Coxs Bazar 814)', () => {
    const suborno702 = BANGLADESH_INTERCITY_SCHEDULES.find((s) => s.number === '702')!;
    assert.ok(suborno702);
    // 18:00 BST on Monday (dayOfWeek=1) -> off-day, must NOT be active
    const monState = evaluateTrainActiveElapsed(suborno702, 18 * 60, 1);
    assert.equal(monState.active, false);
    // 18:00 BST on Tuesday (dayOfWeek=2) -> running!
    const tueState = evaluateTrainActiveElapsed(suborno702, 18 * 60, 2);
    assert.equal(tueState.active, true);

    // Overnight Turna 741 (Dep 23:30, Arr 05:10) should be active at 02:00 BST
    const turna741 = BANGLADESH_INTERCITY_SCHEDULES.find((s) => s.number === '741')!;
    const overnight = evaluateTrainActiveElapsed(turna741, 2 * 60, 3);
    assert.equal(overnight.active, true);
    assert.ok(overnight.elapsedMin >= 140);

    // Overnight Cox's Bazar Express 814 (Dep 23:00, Arr 07:20) active at 02:30 BST on Wed (departed Tue)
    const cox814 = BANGLADESH_INTERCITY_SCHEDULES.find((s) => s.number === '814')!;
    const coxNight = evaluateTrainActiveElapsed(cox814, 2 * 60 + 30, 3);
    assert.equal(coxNight.active, true);
  });

  it('emits strictly elongated ray-trail comet ribbons (no circles) with monotonic fading tail segments across corridors', () => {
    // 18:30 BST Tuesday has dense multi-corridor intercity service (Eastern, Coxs Bazar, Padma, Sylhet, North Bengal)
    const liveTrains = evaluateLiveBangladeshRailways(18 * 60 + 30, 2);
    assert.ok(
      liveTrains.length >= 6,
      `Expected >= 6 live intercity trains at 18:30 BST Tue (got ${liveTrains.length})`
    );

    const colorKeys = new Set(liveTrains.map((t) => t.colorKey));
    assert.ok(
      colorKeys.size >= 3,
      'Multiple distinct corridor color palettes should be active simultaneously'
    );

    let cruisingWithTailCount = 0;
    for (const train of liveTrains) {
      assert.ok(train.bodyPath.length >= 5, 'Intercity train body must be an elongated curved ribbon');
      if (train.progress > 0.08) {
        assert.ok(
          train.tailSegments.length >= 5,
          `Cruising train ${train.name} (${train.progress.toFixed(2)}) must trail a multi-segment comet ray`
        );
        cruisingWithTailCount += 1;
      }
      for (let i = 1; i < train.tailSegments.length; i++) {
        assert.ok(
          train.tailSegments[i].fadeIndex > train.tailSegments[i - 1].fadeIndex,
          'Comet tail fadeIndex must increase monotonically toward the trailing tip'
        );
      }
      assert.ok(train.currentSegment.length > 0);
      assert.ok(train.nextStation.length > 0);
    }
    assert.ok(cruisingWithTailCount >= 5, 'At least 5 trains should be cruising with full comet tails');
  });

  it('computes upcoming BST departures for Kamalapur Dhaka station and instant zero-network train/station search', () => {
    const departures = getNextDeparturesForStation('dhaka', 15 * 60, 2, 4);
    assert.equal(departures.length, 4);
    assert.ok(departures[0].minutesAway <= departures[1].minutesAway);

    const liveTrains = evaluateLiveBangladeshRailways(18 * 60 + 30, 2);
    const subornoHits = searchRailTrainsAndStations('Suborno', liveTrains, 5);
    assert.ok(subornoHits.some((h) => h.kind === 'train' && h.title.includes('Suborno Express')));

    const sylhetHits = searchRailTrainsAndStations('Sylhet', liveTrains, 5);
    assert.ok(sylhetHits.some((h) => h.kind === 'station' && h.badge === 'SYL'));
  });
});

describe('Sculpted 3D Car Geometry Builder (Wave 2 +35% Roofed Silhouette)', () => {
  it('builds a multi-part oriented 3D car with roof elevated above cabin, cabin above chassis, and headlights', () => {
    const center: [number, number] = [90.3915, 23.7685];
    const parts = buildSculpted3DCarGeometry(center, 0, 1.0);
    const kinds = new Set(parts.map((p) => p.kind));

    assert.ok(kinds.has('shadow'));
    assert.ok(kinds.has('chassis'));
    assert.ok(kinds.has('cabin'));
    assert.ok(kinds.has('roof'));
    assert.ok(kinds.has('headlight'));
    assert.ok(kinds.has('taillight'));

    const chassis = parts.find((p) => p.kind === 'chassis')!;
    const cabin = parts.find((p) => p.kind === 'cabin')!;
    const roof = parts.find((p) => p.kind === 'roof')!;
    assert.ok(cabin.baseElevation > chassis.baseElevation);
    assert.ok(roof.baseElevation > cabin.baseElevation);

    const northPt = projectCarPoint(center, 0, 0, 10);
    assert.ok(northPt[1] > center[1]);
    const eastPt = projectCarPoint(center, 90, 0, 10);
    assert.ok(eastPt[0] > center[0]);
  });
});

describe('Real Dhaka 24h Traffic Schedule & OpenFreeMap Road Extraction', () => {
  it('models 03:00 BST free-flow (~38 km/h) vs 09:00/18:30 BST gridlock (~9-11 km/h)', () => {
    const night = evaluateDhakaTrafficAtMinute(3 * 60);
    const rush = evaluateDhakaTrafficAtMinute(18 * 60 + 30);

    assert.equal(night.status, 'FLOWING');
    assert.ok(night.avgSpeedKmh >= 34);
    assert.equal(rush.status, 'GRIDLOCK');
    assert.ok(rush.avgSpeedKmh <= 12);
    assert.ok(rush.activeVehicles > night.activeVehicles);

    const spark = buildCongestionSparklinePath(168, 26, 3);
    assert.ok(spark.linePath.startsWith('M'));
    assert.ok(spark.areaPath.endsWith('Z'));

    const dayColors = getAerialTrafficColors(0.85, 'daylight');
    const darkColors = getAerialTrafficColors(0.85, 'obsidian');
    assert.notDeepEqual(dayColors.headlight, darkColors.headlight);
  });

  it('extracts deduplicated road-accurate segments across road classes and builds bidirectional streams', () => {
    const fakeFeatures = [
      {
        geometry: {
          type: 'LineString',
          coordinates: [
            [90.388, 23.757],
            [90.391, 23.762],
            [90.395, 23.770],
          ],
        },
        properties: { class: 'primary' },
      },
      {
        geometry: {
          type: 'LineString',
          coordinates: [
            [90.388, 23.757],
            [90.391, 23.762],
            [90.395, 23.770],
          ],
        },
        properties: { class: 'primary' },
      },
      {
        geometry: {
          type: 'LineString',
          coordinates: [
            [90.402, 23.780],
            [90.410, 23.785],
            [90.416, 23.792],
          ],
        },
        properties: { class: 'secondary' },
      },
    ];

    const segments = extractRealRoadSegments(fakeFeatures, {
      maxSegments: 50,
      minLengthKm: 0.05,
    });
    assert.equal(segments.length, 2);

    const streams = buildRealRoadTrafficStreams(segments, 40);
    assert.ok(streams.length > 0);
    const firstSegStart = segments[0].path[0];
    const firstSegEnd = segments[0].path[segments[0].path.length - 1];
    assert.ok(
      streams.some((s) => haversineApproxKm([s.path[0][0], s.path[0][1]], firstSegStart) < 0.05),
      'Should include forward-direction road stream starting near segment start'
    );
    assert.ok(
      streams.some((s) => haversineApproxKm([s.path[0][0], s.path[0][1]], firstSegEnd) < 0.05),
      'Should include reverse-direction road stream starting near segment end'
    );
  });
});

describe('Universal Trip Router & Telemetry', () => {
  it('computes dynamic Rush Hour vs Night ETAs and detects Dhaka bottlenecks', () => {
    const path: [number, number][] = [
      [90.3982, 23.8732],
      [90.4018, 23.8518],
      [90.4002, 23.7784],
      [90.3895, 23.7573],
      [90.3958, 23.7389],
      [90.4173, 23.7277],
    ];
    const measured = measurePolyline(path);
    const route: SimulatedTripRoute = {
      id: 'test-route',
      label: 'Uttara → Motijheel',
      from: { label: 'Uttara', coords: path[0] },
      to: { label: 'Motijheel', coords: path[path.length - 1] },
      path,
      cumulativeKm: measured.cumulativeKm,
      distanceKm: Number(measured.totalKm.toFixed(2)),
      freeFlowMinutes: 28,
      source: 'osrm-live',
    };

    const nightEta = computeRouteEtaMinutes(route, 3 * 60);
    const rushEta = computeRouteEtaMinutes(route, 9 * 60);
    assert.ok(rushEta > nightEta * 1.8, `Rush ETA (${rushEta}m) must exceed Night ETA (${nightEta}m)`);

    const bottlenecks = detectRouteBottlenecks(route, 9 * 60);
    assert.ok(bottlenecks.length >= 1, 'Should flag active Dhaka chokepoints during rush hour');

    const segments = buildCongestionRouteSegments(route, 9 * 60);
    assert.ok(segments.length >= 1);

    const live = evaluateLiveTripTelemetry(route, 9 * 60, 0.35);
    assert.equal(live.rushHourEtaMin, rushEta);
    assert.equal(live.nightEtaMin, nightEta);
    assert.ok(live.liveSpeedKmh > 0);
  });

  it('formats BST clock and computes Wave 2 telemetry snapshot including bdRailCount cleanly', () => {
    assert.equal(formatBstTime(9 * 60 + 5), '09:05 BST');
    assert.equal(formatBstTime(-60), '23:00 BST');
    assert.ok(haversineApproxKm([90.3673, 23.8693], [90.4173, 23.7277]) > 14);

    const cong = getCongestionProfile(18 * 60 + 30);
    assert.equal(cong.status, 'GRIDLOCK');

    const fridayMorningTelemetry = computeTelemetrySnapshot(10 * 60, 5);
    assert.equal(fridayMorningTelemetry.mrtInService, false);
    assert.equal(fridayMorningTelemetry.mrtBanner, 'MRT-6: STARTS 15:00 FRI');
    assert.ok(fridayMorningTelemetry.bdRailCount >= 1);
    assert.ok(fridayMorningTelemetry.highwayFlowCount >= 150);
  });
});

describe('Wave 3 National Highway Backbone (N1–N8) & Peak Bridge/Toll Chokepoints', () => {
  it('widens BANGLADESH_MAX_BOUNDS so Teknaf and Tetulia fit with generous margin', () => {
    const [[minLng, minLat], [maxLng, maxLat]] = BANGLADESH_MAX_BOUNDS;
    // Teknaf ~ [92.34, 20.73], Tetulia/Banglabandha ~ [88.40, 26.63]
    assert.ok(minLat <= 19.6 && maxLat >= 27.3);
    assert.ok(minLng <= 86.8 && maxLng >= 93.8);
  });

  it('defines all 8 National Highways (N1–N8 + N405 branch) with dense curved polylines and bidirectional streams', () => {
    const codes = BANGLADESH_NATIONAL_HIGHWAYS.map((h) => h.code);
    assert.deepEqual(codes, ['N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7', 'N8']);

    for (const hwy of BANGLADESH_NATIONAL_HIGHWAYS) {
      assert.ok(
        hwy.path.length >= 12,
        `Highway ${hwy.code} must have dense curved town waypoints (got ${hwy.path.length})`
      );
      assert.ok(hwy.osrmAnchors.length >= 6);
      assert.equal(hwy.shieldCoord.length, 2);
    }

    const n4 = BANGLADESH_NATIONAL_HIGHWAYS.find((h) => h.code === 'N4')!;
    assert.ok((n4.branchPath?.length ?? 0) >= 6, 'N4 must include N405 Madhupur-Jamalpur branch');

    const streams = buildNationalHighwayStreams(BANGLADESH_NATIONAL_HIGHWAYS);
    assert.ok(streams.length >= 80, `Expected rich bidirectional streams (got ${streams.length})`);
    assert.ok(streams.some((s) => s.direction === 1));
    assert.ok(streams.some((s) => s.direction === -1));
    assert.ok(streams.some((s) => s.vehicleClass === 'bus'));
    assert.ok(streams.some((s) => s.vehicleClass === 'freight'));
  });

  it('activates pulsing bridge/toll chokepoints during 07:30-10:30 & 16:30-20:30 BST and detects them on intercity routes', () => {
    assert.equal(NATIONAL_HIGHWAY_CHOKEPOINTS.length, 5);
    const nightCps = evaluateHighwayChokepoints(3 * 60);
    assert.equal(nightCps.length, 0);

    const morningCps = evaluateHighwayChokepoints(9 * 60);
    const eveningCps = evaluateHighwayChokepoints(18 * 60 + 30);
    assert.equal(morningCps.length, 5);
    assert.equal(eveningCps.length, 5);
    assert.ok(eveningCps.every((c) => c.intensity >= 0.7));

    const rushFlow = estimateActiveHighwayFlowCount(18 * 60 + 30);
    const nightFlow = estimateActiveHighwayFlowCount(3 * 60);
    assert.ok(rushFlow > nightFlow);

    // Intercity Dhaka -> Barishal route crossing Padma Bridge (N8) should flag Padma Bridge Toll Plaza during rush hour
    const n8 = BANGLADESH_NATIONAL_HIGHWAYS.find((h) => h.code === 'N8')!;
    const measured = measurePolyline(n8.path);
    const intercityRoute: SimulatedTripRoute = {
      id: 'intercity-n8',
      label: 'Dhaka → Barishal',
      from: { label: 'Dhaka', coords: n8.path[0] },
      to: { label: 'Barishal', coords: n8.path[n8.path.length - 1] },
      path: n8.path,
      cumulativeKm: measured.cumulativeKm,
      distanceKm: 191,
      freeFlowMinutes: 185,
      source: 'osrm-live',
    };
    const bns = detectRouteBottlenecks(intercityRoute, 18 * 60 + 30);
    assert.ok(
      bns.some((b) => b.name.includes('Padma Bridge')),
      'Intercity route along N8 should detect Padma Bridge Toll Plaza chokepoint during evening peak'
    );
  });
});

describe('Dhaka Metro Master Plan (MRT-1/2/4/5N/5S/6) & Hotzone Traffic Contrast', () => {
  it('defines MRT-1 (Airport + Purbachal), MRT-5N, MRT-5S, MRT-2, MRT-4, MRT-6 Kamalapur extension, and all 5 Interchange Hubs', () => {
    const ids = new Set(DHAKA_METRO_MASTER_LINES.map((l) => l.id));
    for (const reqId of [
      'mrt-1-airport',
      'mrt-1-purbachal',
      'mrt-5n',
      'mrt-5s',
      'mrt-2',
      'mrt-4',
    ] as const) {
      assert.ok(ids.has(reqId), `Missing Dhaka Master Plan line ${reqId}`);
    }

    assert.ok(MRT_LINE_6_KAMALAPUR_EXTENSION_PATH.length >= 4);
    assert.ok(PRECOMPUTED_MASTER_DASHED_SEGMENTS.length >= 80);

    const hubNames = new Set(METRO_INTERCHANGE_HUBS.map((h) => h.name));
    for (const hub of ['Mirpur 10', 'Karwan Bazar', 'Notun Bazar', 'Kamalapur', 'Gabtoli']) {
      assert.ok(hubNames.has(hub), `Missing Metro Interchange Hub ${hub}`);
    }
  });

  it('evaluates 2033 Full MRT Vision elongated ray trains with fading tails across all planned lines', () => {
    const visionTrains = evaluateVision2033MrtTrains(18 * 60 + 30, 2);
    assert.ok(
      visionTrains.length >= 30,
      `Expected >= 30 simultaneous 2033 Vision trains during rush hour, got ${visionTrains.length}`
    );

    const activeLineIds = new Set(visionTrains.map((t) => t.lineId));
    assert.equal(activeLineIds.size, DHAKA_METRO_MASTER_LINES.length);

    for (const t of visionTrains.slice(0, 12)) {
      assert.ok(t.bodyPath.length >= 4, 'Train body must be an elongated path ribbon');
    }
    const cruisingTrains = visionTrains.filter((t) => t.status === 'CRUISING');
    assert.ok(cruisingTrains.length >= 15);
    const withFullTails = cruisingTrains.filter((t) => t.tailSegments.length >= 3);
    assert.ok(
      withFullTails.length >= Math.floor(cruisingTrains.length * 0.8),
      'Cruising 2033 Vision trains must emit multi-segment fading tails'
    );

    // Late night 03:00 BST metro shutdown -> 0 trains
    assert.equal(evaluateVision2033MrtTrains(3 * 60, 2).length, 0);
  });

  it('drops tertiary residential side streets and concentrates crimson glow strictly in Dhaka Gaussian hotzones', () => {
    assert.equal(normalizeRoadClass('tertiary'), null);
    assert.equal(normalizeRoadClass('tertiary_link'), null);
    assert.equal(normalizeRoadClass('primary'), 'primary');
    assert.equal(normalizeRoadClass('secondary'), 'secondary');

    // Farmgate hotzone center vs quiet distant outer suburb at 18:30 BST rush hour
    const farmgate: [number, number] = [90.3894, 23.7598];
    const outerQuiet: [number, number] = [90.475, 23.865];

    const hotW = getHotzoneGaussianWeight(farmgate, 18 * 60 + 30);
    const quietW = getHotzoneGaussianWeight(outerQuiet, 18 * 60 + 30);
    assert.ok(hotW.weight > 0.85, `Expected Farmgate hotzone weight > 0.85, got ${hotW.weight}`);
    assert.ok(quietW.weight < 0.08, `Expected outer suburb weight < 0.08, got ${quietW.weight}`);

    const hotCong = getLocalCongestionAtCoord(farmgate, 18 * 60 + 30, 'primary');
    const quietCong = getLocalCongestionAtCoord(outerQuiet, 18 * 60 + 30, 'primary');
    assert.ok(hotCong > 0.85);
    assert.ok(quietCong < 0.5);

    const hotColors = getAerialTrafficColors(hotCong, 'obsidian', hotW.weight);
    const quietColors = getAerialTrafficColors(quietCong, 'obsidian', quietW.weight);
    assert.ok(
      quietColors.roadGlowAlpha <= hotColors.roadGlowAlpha * 0.35,
      `Off-hotzone static road opacity (${quietColors.roadGlowAlpha}) must be dialed down >= 65% vs hotzone (${hotColors.roadGlowAlpha})`
    );

    assert.ok(getActiveDhakaHotzoneGlows(18 * 60 + 30).length >= 8);
    assert.equal(getActiveDhakaHotzoneGlows(3 * 60).length, 0);
  });
});

describe('Director-Grade Visual Overhaul — Hero Camera, Architectural Callouts & 22s Cinema Reel', () => {
  it('frames hero opening camera over Karwan Bazar–Farmgate–Hatirjheel–Gulshan at dramatic 66° pitch', () => {
    assert.equal(DHAKA_GOD_EYE_CAMERA.zoom, 13.5);
    assert.equal(DHAKA_GOD_EYE_CAMERA.pitch, 66);
    assert.equal(DHAKA_GOD_EYE_CAMERA.bearing, -18);
    assert.ok(
      DHAKA_GOD_EYE_CAMERA.center[0] > 90.38 &&
        DHAKA_GOD_EYE_CAMERA.center[0] < 90.41 &&
        DHAKA_GOD_EYE_CAMERA.center[1] > 23.75 &&
        DHAKA_GOD_EYE_CAMERA.center[1] < 23.77
    );
  });

  it('defines all 9 Dhaka architectural callouts + Jatiya Sangsad landmark and 8 country-scale hubs', () => {
    const dhakaLabels = new Set(DHAKA_ARCHITECTURAL_CALLOUTS.map((c) => c.label));
    for (const label of [
      'GULSHAN',
      'BANANI',
      'FARMGATE',
      'KARWAN BAZAR',
      'MIRPUR 10',
      'DHANMONDI',
      'MOTIJHEEL',
      'HATIRJHEEL',
      'UTTARA',
      'JATIYA SANGSAD',
    ]) {
      assert.ok(dhakaLabels.has(label), `Missing Dhaka architectural callout: ${label}`);
    }
    assert.equal(
      DHAKA_ARCHITECTURAL_CALLOUTS.find((c) => c.label === 'JATIYA SANGSAD')?.isLandmark,
      true
    );

    const countryLabels = new Set(COUNTRY_HUB_CALLOUTS.map((h) => h.label));
    for (const label of [
      'DHAKA',
      'CHATTOGRAM',
      'SYLHET',
      'RAJSHAHI',
      'KHULNA',
      "COX'S BAZAR",
      'PADMA BRIDGE',
      'JAMUNA BRIDGE',
    ]) {
      assert.ok(countryLabels.has(label), `Missing country hub callout: ${label}`);
    }
    assert.equal(COUNTRY_HUB_CALLOUTS.length, 8);
  });

  it('evaluates the 22-second 4-shot Cinema Reel choreography including evening rush & 2033 MRT ignition', () => {
    assert.equal(CINEMA_REEL_DURATION_SEC, 22);
    assert.equal(CINEMA_REEL_SHOTS.length, 4);

    const s1 = evaluateCinemaReelState(1.2);
    assert.equal(s1.shotIndex, 0);
    assert.equal(s1.finished, false);
    assert.equal(s1.shot.targetEra, '2026');
    assert.ok(s1.camera.pitch >= 67);

    const s2 = evaluateCinemaReelState(7.5);
    assert.equal(s2.shotIndex, 1);
    assert.equal(s2.shot.targetMinutes, 18 * 60 + 30);

    const s3 = evaluateCinemaReelState(13.0);
    assert.equal(s3.shotIndex, 2);
    assert.equal(s3.shot.targetEra, '2033');

    const s4 = evaluateCinemaReelState(21.5);
    assert.equal(s4.shotIndex, 3);
    assert.ok(s4.camera.zoom < 6.4, `Expected full-Bangladesh pull-out zoom < 6.4, got ${s4.camera.zoom}`);
    assert.ok(s4.camera.pitch <= 28);

    const done = evaluateCinemaReelState(22.2);
    assert.equal(done.finished, true);
    assert.equal(done.progress, 1);
  });

  it('keeps static road glow restrained (<= 68 alpha) and headlights luminous warm-white #FFF8E7 in dark mode', () => {
    const rushHot = getAerialTrafficColors(0.95, 'obsidian', 0.95);
    const calmOuter = getAerialTrafficColors(0.2, 'obsidian', 0.0);
    assert.ok(rushHot.roadGlowAlpha <= 68, `Expected hairline roadGlowAlpha <= 68, got ${rushHot.roadGlowAlpha}`);
    assert.deepEqual(calmOuter.headlight, [255, 248, 231]);
  });
});


