import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, Clapperboard, Eye, MapPin, Square, X } from 'lucide-react';
import {
  BangladeshMap3D,
  type BangladeshMapHandle,
  type CinemaReelHudUpdate,
} from './components/BangladeshMap3D';
import { MetroEraToggle } from './components/MetroEraToggle';
import { MonsoonRainOverlay } from './components/MonsoonRainOverlay';
import { RightMicroRail } from './components/RightMicroRail';
import { RouteSearchBar } from './components/RouteSearchBar';
import { StationInfoPopover } from './components/StationInfoPopover';
import { TimeScrubber } from './components/TimeScrubber';
import { TrainTelemetryCard } from './components/TrainTelemetryCard';
import { TripTelemetryCard } from './components/TripTelemetryCard';
import { RAILWAY_STATION_BY_ID } from './data/bangladeshRailways';
import { evaluateVision2033MrtTrains } from './data/dhakaMetroNetwork';
import { getCurrentBstClock } from './engine/mrtSchedule';
import { evaluateLiveBangladeshRailways } from './engine/railwaySchedule';
import {
  computeTelemetrySnapshot,
  formatBstTime,
} from './engine/simulation';
import {
  evaluateLiveTripTelemetry,
  fetchOsrmTripRoute,
} from './engine/tripRouter';
import type {
  LayerVisibility,
  LiveIntercityTrainRibbon,
  LngLat,
  MetroEraMode,
  MrtServiceSnapshot,
  PinPickMode,
  RailwayStation,
  SimSpeed,
  SimulatedTripRoute,
  TripLiveTelemetry,
  TripPreviewMode,
  TripWaypoint,
  VisualMode,
} from './types/simulation';
import { capture4KArchitecturalSnapshot } from './utils/snapshot4k';

const SPEED_CYCLE: SimSpeed[] = [1, 10, 60, 300];

export default function App() {
  const initialBst = useMemo(() => getCurrentBstClock(), []);

  const mapHandleRef = useRef<BangladeshMapHandle | null>(null);
  const rainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const simMinutesRef = useRef<number>(initialBst.minutesOfDay);
  const dayOfWeekRef = useRef<number>(initialBst.dayOfWeek);
  const tripRequestSeqRef = useRef<number>(0);
  const cinemaReelStartedAtRef = useRef<number>(0);

  const [mode, setMode] = useState<VisualMode>('obsidian');
  const [metroEra, setMetroEra] = useState<MetroEraMode>('2026');
  const [isPlaying, setIsPlaying] = useState(true);
  const [isLiveSynced, setIsLiveSynced] = useState(true);
  const [simSpeed, setSimSpeed] = useState<SimSpeed>(1);
  const [simMinutes, setSimMinutes] = useState<number>(initialBst.minutesOfDay);
  const [dayOfWeek, setDayOfWeek] = useState<number>(initialBst.dayOfWeek);
  const [scrubVersion, setScrubVersion] = useState(0);

  const [monsoonRain, setMonsoonRain] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const [cinemaReelActive, setCinemaReelActive] = useState(false);
  const [cinemaReelHud, setCinemaReelHud] = useState<{
    shotIndex: number;
    totalShots: number;
    caption: string;
    progress: number;
  }>({
    shotIndex: 0,
    totalShots: 4,
    caption: 'FARMGATE · MRT-6 ELEVATED',
    progress: 0,
  });
  const [capturing4K, setCapturing4K] = useState(false);
  const [captureDone, setCaptureDone] = useState(false);

  // Universal "Any Place -> Any Place" Trip Simulator state (ZERO presets!)
  const [origin, setOrigin] = useState<TripWaypoint | null>(null);
  const [destination, setDestination] = useState<TripWaypoint | null>(null);
  const [pinPickMode, setPinPickMode] = useState<PinPickMode>('none');
  const [tripLoading, setTripLoading] = useState(false);
  const [activeTrip, setActiveTrip] = useState<SimulatedTripRoute | null>(null);
  const [tripTelemetry, setTripTelemetry] = useState<TripLiveTelemetry | null>(null);
  const [tripPreviewMode, setTripPreviewMode] = useState<TripPreviewMode>('car3d');
  const [extractedRoadCount, setExtractedRoadCount] = useState<number>(0);

  // Wave 2: Bangladesh Railway Live Train Chase-Cam & Station Popover state
  const [followedTrainId, setFollowedTrainId] = useState<string | null>(null);
  const [followedTrain, setFollowedTrain] =
    useState<LiveIntercityTrainRibbon | null>(null);
  const [activeRailTrains, setActiveRailTrains] = useState<
    LiveIntercityTrainRibbon[]
  >(() =>
    evaluateLiveBangladeshRailways(
      initialBst.minutesOfDay,
      initialBst.dayOfWeek
    )
  );
  const [selectedStation, setSelectedStation] = useState<RailwayStation | null>(
    null
  );

  const [layers, setLayers] = useState<LayerVisibility>({
    roadTraffic: true,
    highways: true,
    dhakaMrt: true,
    bdRailways: true,
    buildings3D: true,
  });

  // Sync light/dark glass polarity on root element cleanly
  useEffect(() => {
    const root = document.documentElement;
    if (mode === 'daylight') {
      root.classList.remove('dark');
      root.classList.add('theme-daylight');
      document.body.style.backgroundColor = '#E5E9EF';
    } else {
      root.classList.add('dark');
      root.classList.remove('theme-daylight');
      document.body.style.backgroundColor =
        mode === 'blueprint' ? '#0D1522' : '#050608';
    }
  }, [mode]);

  // Global keyboard shortcuts: 1/2/3 visual modes, H zen mode, ESC
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (isTyping) return;

      if (e.key === '1') {
        setMode('obsidian');
      } else if (e.key === '2') {
        setMode('blueprint');
      } else if (e.key === '3') {
        setMode('daylight');
      } else if (e.key.toLowerCase() === 'h') {
        setHudHidden((prev) => !prev);
      } else if (e.key === 'Escape') {
        if (cinemaReelActive) {
          setCinemaReelActive(false);
          setHudHidden(false);
        } else if (pinPickMode !== 'none') {
          setPinPickMode('none');
        } else if (followedTrainId) {
          setFollowedTrainId(null);
          setFollowedTrain(null);
        } else if (selectedStation) {
          setSelectedStation(null);
        } else if (activeTrip && tripPreviewMode !== 'freecam') {
          setTripPreviewMode('freecam');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    cinemaReelActive,
    pinPickMode,
    followedTrainId,
    selectedStation,
    activeTrip,
    tripPreviewMode,
  ]);

  const telemetry = useMemo(
    () => computeTelemetrySnapshot(simMinutes, dayOfWeek),
    [simMinutes, dayOfWeek]
  );

  const visionMrtCount = useMemo(
    () =>
      metroEra === '2033'
        ? evaluateVision2033MrtTrains(simMinutes, dayOfWeek).length
        : 0,
    [metroEra, simMinutes, dayOfWeek]
  );

  const handleSyncHud = useCallback(
    (payload: {
      simMinutes: number;
      dayOfWeek: number;
      mrtService: MrtServiceSnapshot;
      visionMrtCount: number;
      activeRailTrains: LiveIntercityTrainRibbon[];
      followedTrain: LiveIntercityTrainRibbon | null;
      tripTelemetry: TripLiveTelemetry | null;
      centerLabel: string;
      extractedRoadCount: number;
    }) => {
      setSimMinutes(payload.simMinutes);
      setDayOfWeek(payload.dayOfWeek);
      setActiveRailTrains(payload.activeRailTrains);
      setFollowedTrain(payload.followedTrain);
      setTripTelemetry(payload.tripTelemetry);
      if (payload.extractedRoadCount !== undefined) {
        setExtractedRoadCount(payload.extractedRoadCount);
      }
    },
    []
  );

  const handleScrubMinutes = useCallback((nextMinutes: number) => {
    setIsLiveSynced(false);
    simMinutesRef.current = nextMinutes;
    setSimMinutes(nextMinutes);
    setScrubVersion((v) => v + 1);
  }, []);

  const handleCycleSpeed = useCallback(() => {
    setSimSpeed((prev) => {
      const idx = SPEED_CYCLE.indexOf(prev);
      const next = SPEED_CYCLE[(idx + 1) % SPEED_CYCLE.length];
      if (next !== 1) {
        setIsLiveSynced(false);
      }
      return next;
    });
  }, []);

  const handleSnapToLiveBst = useCallback(() => {
    const live = getCurrentBstClock();
    simMinutesRef.current = live.minutesOfDay;
    dayOfWeekRef.current = live.dayOfWeek;
    setSimMinutes(live.minutesOfDay);
    setDayOfWeek(live.dayOfWeek);
    setSimSpeed(1);
    setIsPlaying(true);
    setIsLiveSynced(true);
    setScrubVersion((v) => v + 1);
  }, []);

  const handleCycleDayOfWeek = useCallback(() => {
    setIsLiveSynced(false);
    const nextDay = (dayOfWeekRef.current + 1) % 7;
    dayOfWeekRef.current = nextDay;
    setDayOfWeek(nextDay);
    setScrubVersion((v) => v + 1);
  }, []);

  const handleToggleLayer = useCallback((key: keyof LayerVisibility) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleStartCinemaReel = useCallback(() => {
    setPinPickMode('none');
    setSelectedStation(null);
    setFollowedTrainId(null);
    setFollowedTrain(null);
    if (activeTrip) {
      setTripPreviewMode('freecam');
    }
    setLayers({
      roadTraffic: true,
      highways: true,
      dhakaMrt: true,
      bdRailways: true,
      buildings3D: true,
    });
    setIsPlaying(true);
    cinemaReelStartedAtRef.current = performance.now();
    setCinemaReelHud({
      shotIndex: 0,
      totalShots: 4,
      caption: 'FARMGATE · MRT-6 ELEVATED',
      progress: 0,
    });
    setHudHidden(true);
    setCinemaReelActive(true);
  }, [activeTrip]);

  const handleStopCinemaReel = useCallback(() => {
    setCinemaReelActive(false);
    setHudHidden(false);
  }, []);

  const handleCinemaReelUpdate = useCallback((update: CinemaReelHudUpdate) => {
    setCinemaReelHud({
      shotIndex: update.shotIndex,
      totalShots: update.totalShots,
      caption: update.caption,
      progress: update.progress,
    });
    if (typeof update.targetMinutes === 'number') {
      setIsLiveSynced(false);
      simMinutesRef.current = update.targetMinutes;
      setSimMinutes(update.targetMinutes);
      setScrubVersion((v) => v + 1);
    }
    if (update.targetEra) {
      setMetroEra(update.targetEra);
    }
    if (update.finished) {
      setCinemaReelActive(false);
      setHudHidden(false);
    }
  }, []);

  const launchTripRoute = useCallback(
    async (from: TripWaypoint, to: TripWaypoint) => {
      const reqSeq = ++tripRequestSeqRef.current;
      setTripLoading(true);
      setPinPickMode('none');
      setFollowedTrainId(null);
      setFollowedTrain(null);
      setSelectedStation(null);
      try {
        const route = await fetchOsrmTripRoute({
          from,
          to,
          label: `${from.label} → ${to.label}`,
        });
        if (tripRequestSeqRef.current !== reqSeq) return;
        setActiveTrip(route);
        // Automatically launch into sculpted 3D Car Chase-Cam preview
        setTripPreviewMode('car3d');
        setTripTelemetry(
          evaluateLiveTripTelemetry(route, simMinutesRef.current, 0.12)
        );
        setLayers((prev) => ({
          ...prev,
          roadTraffic: true,
        }));
      } finally {
        if (tripRequestSeqRef.current === reqSeq) {
          setTripLoading(false);
        }
      }
    },
    []
  );

  const handleClearTrip = useCallback(() => {
    setActiveTrip(null);
    setTripTelemetry(null);
    setOrigin(null);
    setDestination(null);
    setPinPickMode('none');
    setTripPreviewMode('car3d');
    mapHandleRef.current?.flyToDhaka();
  }, []);

  const handleSelectRailTrain = useCallback((train: LiveIntercityTrainRibbon) => {
    setPinPickMode('none');
    setSelectedStation(null);
    if (activeTrip) {
      setTripPreviewMode('freecam');
    }
    setLayers((prev) => ({ ...prev, bdRailways: true }));
    setFollowedTrainId(train.id);
    setFollowedTrain(train);
  }, [activeTrip]);

  const handleClearFollowTrain = useCallback(() => {
    setFollowedTrainId(null);
    setFollowedTrain(null);
  }, []);

  const handleSelectStation = useCallback((station: RailwayStation) => {
    setPinPickMode('none');
    setFollowedTrainId(null);
    setFollowedTrain(null);
    setSelectedStation(station);
    mapHandleRef.current?.flyToLocation(station.coords, {
      zoom: 12.2,
      pitch: 52,
      duration: 950,
    });
  }, []);

  const handleSelectSearchTrain = useCallback(
    (trainId: string, coords: LngLat, isRunning: boolean) => {
      setPinPickMode('none');
      setSelectedStation(null);
      setLayers((prev) => ({ ...prev, bdRailways: true }));
      if (activeTrip) {
        setTripPreviewMode('freecam');
      }
      if (isRunning) {
        const live = activeRailTrains.find((t) => t.id === trainId);
        setFollowedTrainId(trainId);
        if (live) {
          setFollowedTrain(live);
        }
        mapHandleRef.current?.flyToLocation(coords, {
          zoom: 11.4,
          pitch: 58,
          duration: 1000,
        });
      } else {
        setFollowedTrainId(null);
        setFollowedTrain(null);
        mapHandleRef.current?.flyToLocation(coords, {
          zoom: 11.8,
          pitch: 50,
          duration: 950,
        });
      }
    },
    [activeRailTrains, activeTrip]
  );

  const handleSelectSearchStation = useCallback(
    (stationId: string) => {
      const station = RAILWAY_STATION_BY_ID.get(stationId);
      if (!station) return;
      setLayers((prev) => ({ ...prev, bdRailways: true }));
      handleSelectStation(station);
    },
    [handleSelectStation]
  );

  const handleTrackTrainFromStation = useCallback(
    (trainId: string) => {
      const live = activeRailTrains.find((t) => t.id === trainId);
      if (!live) return;
      handleSelectRailTrain(live);
      mapHandleRef.current?.flyToLocation([live.position[0], live.position[1]], {
        zoom: 11.4,
        pitch: 58,
        duration: 950,
      });
    },
    [activeRailTrains, handleSelectRailTrain]
  );

  const handleRouteFromStation = useCallback((station: RailwayStation) => {
    setSelectedStation(null);
    setOrigin({ label: `${station.name} Station`, coords: station.coords });
    setPinPickMode('destination');
  }, []);

  const handlePickMapCoord = useCallback(
    (coords: LngLat) => {
      const coordLabel = `${coords[1].toFixed(3)}°N, ${coords[0].toFixed(3)}°E`;
      const wp: TripWaypoint = { label: coordLabel, coords };
      if (pinPickMode === 'origin') {
        setOrigin(wp);
        setPinPickMode('none');
        if (destination) {
          void launchTripRoute(wp, destination);
        }
      } else if (pinPickMode === 'destination') {
        setDestination(wp);
        setPinPickMode('none');
        if (origin) {
          void launchTripRoute(origin, wp);
        }
      }
    },
    [pinPickMode, origin, destination, launchTripRoute]
  );

  const handleCapture4K = useCallback(async () => {
    if (capturing4K) return;
    const container = mapHandleRef.current?.getContainer();
    if (!container) return;

    setCapturing4K(true);
    try {
      mapHandleRef.current?.forceRenderFrame();
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      );

      const dayNames = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;
      const dayShort = dayNames[((dayOfWeekRef.current % 7) + 7) % 7];
      const totalMrtCount = telemetry.mrtCount + visionMrtCount;
      const mrtSummary =
        metroEra === '2033'
          ? `${totalMrtCount} MRT (2033 6L)`
          : telemetry.mrtInService
            ? `${telemetry.mrtCount} MRT-6`
            : telemetry.mrtBanner;
      const summary = `${telemetry.vehicleCount}+ Veh  ·  ${telemetry.highwayFlowCount}+ Hwy  ·  ${telemetry.bdRailCount} BD Rail  ·  ${mrtSummary}  ·  ~${Math.round(telemetry.congestion.avgSpeedKmh)} km/h`;
      const activeLayersList = [
        layers.roadTraffic ? 'Dhaka Traffic' : null,
        layers.highways ? 'Highways N1–N8' : null,
        layers.bdRailways ? 'BD Railways' : null,
        layers.dhakaMrt
          ? metroEra === '2033'
            ? 'Dhaka 2033 Full MRT'
            : 'MRT-6 + Master Plan'
          : null,
        layers.buildings3D ? '3D Skyline' : null,
      ].filter(Boolean);
      const activeLayersSummary =
        activeLayersList.length > 0 ? activeLayersList.join(' · ') : 'Base Map';

      await capture4KArchitecturalSnapshot({
        mapContainer: container,
        rainCanvas: monsoonRain ? rainCanvasRef.current : null,
        bstTime: formatBstTime(simMinutesRef.current),
        dayShort,
        presetLabel: followedTrain
          ? `${followedTrain.name} (${followedTrain.number})`
          : activeTrip
            ? activeTrip.label
            : metroEra === '2033'
              ? 'Dhaka 2033 Full MRT Vision'
              : 'National Transport Network',
        mode,
        congestionStatus: telemetry.congestion.status,
        telemetrySummary: summary,
        activeLayersSummary,
        coordinatesLabel:
          mapHandleRef.current?.getCenterLabel() ?? '23.7685°N  90.3915°E',
      });

      setCaptureDone(true);
      window.setTimeout(() => setCaptureDone(false), 2200);
    } finally {
      setCapturing4K(false);
    }
  }, [
    capturing4K,
    telemetry,
    visionMrtCount,
    metroEra,
    layers,
    monsoonRain,
    followedTrain,
    activeTrip,
    mode,
  ]);

  return (
    <main
      className="relative h-screen w-screen overflow-hidden select-none"
      data-theme-mode={mode}
      data-metro-era={metroEra}
      data-hud-hidden={hudHidden ? 'true' : 'false'}
      data-cinema-reel={cinemaReelActive ? 'true' : 'false'}
      data-extracted-roads={extractedRoadCount}
      data-live-bst={isLiveSynced ? 'true' : 'false'}
      data-bd-rail-count={telemetry.bdRailCount}
    >
      {/* 100vw × 100vh Full-Bleed 3D WebGL Map + Live Dhaka Roads, Full MRT Master Plan, National Highways & BD Railways */}
      <BangladeshMap3D
        ref={mapHandleRef}
        mode={mode}
        metroEra={metroEra}
        layers={layers}
        monsoonRain={monsoonRain}
        isPlaying={isPlaying}
        isLiveSynced={isLiveSynced}
        simSpeed={simSpeed}
        cinemaReelActive={cinemaReelActive}
        cinemaReelStartedAtRef={cinemaReelStartedAtRef}
        simMinutesRef={simMinutesRef}
        dayOfWeekRef={dayOfWeekRef}
        scrubVersion={scrubVersion}
        activeTrip={activeTrip}
        tripPreviewMode={tripPreviewMode}
        followedTrainId={followedTrainId}
        pinPickMode={pinPickMode}
        draftOrigin={origin?.coords ?? null}
        draftDestination={destination?.coords ?? null}
        onTripPreviewModeChange={setTripPreviewMode}
        onSelectRailTrain={handleSelectRailTrain}
        onClearFollowTrain={handleClearFollowTrain}
        onSelectStation={handleSelectStation}
        onPickMapCoord={handlePickMapCoord}
        onCinemaReelUpdate={handleCinemaReelUpdate}
        onCancelCinemaReel={handleStopCinemaReel}
        onSyncHud={handleSyncHud}
      />

      {/* Atmospheric Monsoon Rain Canvas Overlay */}
      <MonsoonRainOverlay
        active={monsoonRain}
        mode={mode}
        canvasRef={rainCanvasRef}
      />

      {/* Floating Spatial HUD Islands */}
      {!hudHidden && (
        <>
          {/* TOP-LEFT ISLANDS: Compact Brand Pill + Universal From -> To & Rail Search Bar (ZERO Presets) */}
          <header className="pointer-events-none fixed top-4 left-4 z-20 flex max-w-[calc(100vw-32px)] flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (activeTrip) setTripPreviewMode('freecam');
                setFollowedTrainId(null);
                setFollowedTrain(null);
                setSelectedStation(null);
                mapHandleRef.current?.flyToDhaka();
              }}
              title="Re-center Dhaka God's-Eye View"
              className="cad-glass cad-pressable pointer-events-auto flex h-11 cursor-pointer items-center gap-2 rounded-full px-3.5"
            >
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="shrink-0"
              >
                <path
                  d="M3 13.5H7.2L10.1 6.5L13.8 17.5L16.5 11.5H21"
                  stroke="var(--accent-cyan)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="21" cy="11.5" r="2" fill="var(--accent-emerald)" />
              </svg>
              <h1 className="whitespace-nowrap text-[14.5px] font-semibold tracking-[-0.02em] text-[var(--ink-primary)]">
                Noksha
              </h1>

              <span
                className="hidden h-3.5 w-px 2xl:inline-block"
                style={{ backgroundColor: 'var(--glass-divider)' }}
                aria-hidden="true"
              />

              <span className="hidden items-center gap-1.5 whitespace-nowrap 2xl:flex">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isLiveSynced
                      ? 'live-pulse-dot bg-emerald-400'
                      : 'bg-sky-400'
                  }`}
                  aria-hidden="true"
                />
                <span className="font-telemetry text-[10.5px] font-medium tracking-wide text-[var(--ink-secondary)]">
                  {isLiveSynced ? 'LIVE · BST' : 'SIM · BST'}
                </span>
              </span>
            </button>

            <RouteSearchBar
              origin={origin}
              destination={destination}
              pinPickMode={pinPickMode}
              loading={tripLoading}
              mode={mode}
              activeRailTrains={activeRailTrains}
              onChangeOrigin={setOrigin}
              onChangeDestination={setDestination}
              onSetPinPickMode={setPinPickMode}
              onLaunchRoute={launchTripRoute}
              onSelectLiveTrain={handleSelectSearchTrain}
              onSelectRailStation={handleSelectSearchStation}
            />
          </header>

          {/* Click-on-Map Pin Pick Banner */}
          {pinPickMode !== 'none' && (
            <div
              role="status"
              data-testid="pin-pick-banner"
              className="cad-glass-elevated cad-popover-enter fixed top-[68px] left-1/2 z-30 flex -translate-x-1/2 items-center gap-2.5 rounded-full px-4 py-2 text-[12px] font-medium text-[var(--ink-primary)]"
            >
              <MapPin
                className={`h-3.5 w-3.5 ${
                  pinPickMode === 'origin' ? 'text-emerald-400' : 'text-rose-400'
                }`}
              />
              <span>
                Click any road to drop{' '}
                <strong>
                  {pinPickMode === 'origin' ? 'Origin A' : 'Destination B'}
                </strong>{' '}
                pin
              </span>
              <button
                type="button"
                onClick={() => setPinPickMode('none')}
                className="cad-pressable ml-1 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                aria-label="Cancel map pin selection"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* TOP-RIGHT ISLANDS: 2026 Live / 2033 Full MRT Segmented Pill + Live Telemetry Chip + Capture 4K */}
          <div
            data-testid="top-right-telemetry-pill"
            className="pointer-events-none fixed top-4 right-4 z-20 hidden items-center gap-2 lg:flex"
          >
            <MetroEraToggle
              value={metroEra}
              mode={mode}
              onChange={setMetroEra}
            />

            <div className="cad-glass pointer-events-auto flex h-11 items-center gap-2 rounded-full pl-3 pr-1.5">
              <div
                data-testid="live-telemetry-summary"
                className="font-telemetry hidden items-center gap-1.5 whitespace-nowrap text-[11px] text-[var(--ink-secondary)] xl:flex"
              >
                <span>
                  <strong className="font-medium text-[var(--ink-primary)]">
                    {telemetry.vehicleCount}+
                  </strong>{' '}
                  Veh
                </span>
                <span aria-hidden="true" className="opacity-45">
                  ·
                </span>
                <span data-testid="hwy-flow-count">
                  <strong
                    className={`font-medium ${
                      mode === 'daylight' ? 'text-amber-700' : 'text-amber-400'
                    }`}
                  >
                    {telemetry.highwayFlowCount}+
                  </strong>{' '}
                  Hwy
                </span>
                <span aria-hidden="true" className="opacity-45">
                  ·
                </span>
                <span data-testid="bd-rail-count">
                  <strong
                    className={`font-medium ${
                      mode === 'daylight' ? 'text-emerald-700' : 'text-emerald-400'
                    }`}
                  >
                    {telemetry.bdRailCount}
                  </strong>{' '}
                  Rail
                </span>
                <span aria-hidden="true" className="opacity-45">
                  ·
                </span>
                {metroEra === '2033' ? (
                  <span data-testid="mrt-service-status">
                    <strong
                      className={`font-medium ${
                        mode === 'daylight' ? 'text-emerald-700' : 'text-emerald-400'
                      }`}
                    >
                      {telemetry.mrtCount + visionMrtCount}
                    </strong>{' '}
                    MRT
                  </span>
                ) : telemetry.mrtInService ? (
                  <span data-testid="mrt-service-status">
                    <strong className="font-medium text-[var(--accent-cyan)]">
                      {telemetry.mrtCount}
                    </strong>{' '}
                    MRT-6
                  </span>
                ) : (
                  <span
                    data-testid="mrt-service-status"
                    className={`font-semibold ${
                      mode === 'daylight' ? 'text-amber-700' : 'text-amber-400'
                    }`}
                  >
                    {telemetry.mrtBanner}
                  </span>
                )}
              </div>

              <span
                className="hidden h-4 w-px xl:inline-block"
                style={{ backgroundColor: 'var(--glass-divider)' }}
                aria-hidden="true"
              />

              <button
                type="button"
                onClick={handleCapture4K}
                disabled={capturing4K}
                aria-label="Capture 4K snapshot of Noksha simulation"
                className="cad-pressable cad-hoverable flex h-8 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-medium ui-label text-[var(--ink-primary)] disabled:opacity-60"
                style={{
                  backgroundColor: captureDone
                    ? 'rgba(16, 185, 129, 0.16)'
                    : 'var(--glass-active)',
                  border: `1px solid ${
                    captureDone
                      ? 'rgba(16, 185, 129, 0.4)'
                      : 'var(--glass-active-border)'
                  }`,
                }}
              >
                {captureDone ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Saved 4K</span>
                  </>
                ) : (
                  <>
                    <Camera className="h-3.5 w-3.5 text-[var(--accent-cyan)]" />
                    <span>{capturing4K ? 'Rendering…' : 'Capture 4K'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* RIGHT-EDGE SLIM 42px VERTICAL MICRO-RAIL */}
          <RightMicroRail
            mode={mode}
            monsoonRain={monsoonRain}
            layers={layers}
            cinemaReelActive={cinemaReelActive}
            onChangeMode={setMode}
            onToggleRain={() => setMonsoonRain((prev) => !prev)}
            onToggleLayer={handleToggleLayer}
            onStartCinemaReel={handleStartCinemaReel}
            onHideHud={() => setHudHidden(true)}
          />

          {/* MUTUALLY EXCLUSIVE TOP-RIGHT FLOATING CARD (Train Telemetry | Station Departures | Trip Telemetry) */}
          {followedTrain ? (
            <TrainTelemetryCard
              train={followedTrain}
              mode={mode}
              onUnlockCamera={handleClearFollowTrain}
              onClose={handleClearFollowTrain}
            />
          ) : selectedStation ? (
            <StationInfoPopover
              station={selectedStation}
              simMinutes={simMinutes}
              dayOfWeek={dayOfWeek}
              mode={mode}
              onTrackTrain={handleTrackTrainFromStation}
              onRouteFromStation={handleRouteFromStation}
              onClose={() => setSelectedStation(null)}
            />
          ) : tripTelemetry ? (
            <TripTelemetryCard
              telemetry={tripTelemetry}
              simMinutes={simMinutes}
              mode={mode}
              previewMode={tripPreviewMode}
              onChangePreviewMode={setTripPreviewMode}
              onJumpToBstMinutes={handleScrubMinutes}
              onClearTrip={handleClearTrip}
            />
          ) : null}

          {/* BOTTOM-CENTER CAPSULE: Live BST Clock, Speed, Live Snap-Back & 24h Dhaka Sparkline (Zero Presets / Zero Collisions) */}
          <div className="pointer-events-none fixed inset-x-4 bottom-4 z-20 flex justify-center pr-10 sm:pr-0">
            <TimeScrubber
              simMinutes={simMinutes}
              dayOfWeek={dayOfWeek}
              isPlaying={isPlaying}
              isLiveSynced={isLiveSynced}
              simSpeed={simSpeed}
              congestion={telemetry.congestion}
              mode={mode}
              onTogglePlay={() => setIsPlaying((p) => !p)}
              onCycleSpeed={handleCycleSpeed}
              onSnapToLiveBst={handleSnapToLiveBst}
              onCycleDayOfWeek={handleCycleDayOfWeek}
              onScrubMinutes={handleScrubMinutes}
            />
          </div>
        </>
      )}

      {/* Cinema Reel Floating Frosted-Glass Stop Pill (auto-Zen during 22s 4-shot tour) */}
      {cinemaReelActive && (
        <div
          data-testid="cinema-reel-bar"
          className="cad-glass-elevated fixed top-4 left-1/2 z-30 flex -translate-x-1/2 flex-col overflow-hidden rounded-full px-3.5 py-2"
        >
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--accent-cyan)] font-telemetry">
              <Clapperboard className="h-3.5 w-3.5" />
              <span>
                SHOT {cinemaReelHud.shotIndex + 1}/{cinemaReelHud.totalShots}
              </span>
            </span>
            <span
              className="h-3 w-px"
              style={{ backgroundColor: 'var(--glass-divider)' }}
              aria-hidden="true"
            />
            <span
              data-testid="cinema-reel-caption"
              className="font-telemetry whitespace-nowrap text-[10.5px] font-medium uppercase tracking-[0.12em] text-[var(--ink-primary)]"
            >
              {cinemaReelHud.caption}
            </span>
            <button
              type="button"
              data-testid="stop-cinema-reel-btn"
              onClick={handleStopCinemaReel}
              aria-label="Stop Cinema Reel and restore HUD"
              className="cad-pressable cad-hoverable ml-1 flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-semibold text-[var(--ink-primary)]"
              style={{
                backgroundColor: 'var(--glass-active)',
                border: '1px solid var(--glass-active-border)',
              }}
            >
              <Square className="h-2.5 w-2.5 fill-current text-rose-400" />
              <span>Stop Reel</span>
            </button>
          </div>
          <div
            className="mt-1.5 h-[2px] w-full overflow-hidden rounded-full"
            style={{ backgroundColor: 'var(--glass-divider)' }}
          >
            <div
              className="h-full rounded-full bg-sky-400 transition-[width] duration-150"
              style={{ width: `${Math.round(cinemaReelHud.progress * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Subtle Zen Mode Restore Hint */}
      {hudHidden && !cinemaReelActive && (
        <button
          type="button"
          onClick={() => setHudHidden(false)}
          aria-label="Restore HUD (Shortcut H)"
          className="cad-glass cad-pressable cad-hoverable fixed right-4 bottom-4 z-30 flex cursor-pointer items-center gap-2 rounded-full px-3.5 py-2 text-[12px] font-medium ui-label text-[var(--ink-secondary)] opacity-75 hover:opacity-100"
        >
          <Eye className="h-3.5 w-3.5" />
          <span>Show HUD</span>
          <kbd className="font-telemetry rounded border border-[var(--glass-border)] px-1.5 py-0.5 text-[10px] leading-none text-[var(--ink-primary)]">
            H
          </kbd>
        </button>
      )}
    </main>
  );
}
