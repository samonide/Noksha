import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Crosshair,
  Loader2,
  MapPin,
  Navigation,
  Radio,
  TrainFront,
} from 'lucide-react';
import { getRailCorridorHex } from '../data/bangladeshRailways';
import { searchBangladeshPlaces } from '../engine/nominatim';
import {
  searchRailTrainsAndStations,
  type RailQuickSearchMatch,
} from '../engine/railwaySchedule';
import type {
  LiveIntercityTrainRibbon,
  LngLat,
  NominatimSearchResult,
  PinPickMode,
  TripWaypoint,
  VisualMode,
} from '../types/simulation';

interface RouteSearchBarProps {
  origin: TripWaypoint | null;
  destination: TripWaypoint | null;
  pinPickMode: PinPickMode;
  loading: boolean;
  mode: VisualMode;
  activeRailTrains: LiveIntercityTrainRibbon[];
  onChangeOrigin: (wp: TripWaypoint | null) => void;
  onChangeDestination: (wp: TripWaypoint | null) => void;
  onSetPinPickMode: (mode: PinPickMode) => void;
  onLaunchRoute: (from: TripWaypoint, to: TripWaypoint) => void;
  onSelectLiveTrain: (trainId: string, coords: LngLat, isRunning: boolean) => void;
  onSelectRailStation: (stationId: string) => void;
}

const NOMINATIM_DEBOUNCE_MS = 500;

export function RouteSearchBar({
  origin,
  destination,
  pinPickMode,
  loading,
  mode,
  activeRailTrains,
  onChangeOrigin,
  onChangeDestination,
  onSetPinPickMode,
  onLaunchRoute,
  onSelectLiveTrain,
  onSelectRailStation,
}: RouteSearchBarProps) {
  const [fromText, setFromText] = useState(origin?.label ?? '');
  const [toText, setToText] = useState(destination?.label ?? '');
  const [activeField, setActiveField] = useState<'origin' | 'destination' | null>(null);
  const [suggestions, setSuggestions] = useState<NominatimSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const debounceRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Sync text inputs when parent updates origin/destination (e.g. via Pick-on-Map or Clear Route)
  useEffect(() => {
    setFromText(origin?.label ?? '');
  }, [origin]);

  useEffect(() => {
    setToText(destination?.label ?? '');
  }, [destination]);

  // Close autocomplete dropdown on outside click or Escape
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setActiveField(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveField(null);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const activeQuery =
    activeField === 'origin'
      ? fromText
      : activeField === 'destination'
        ? toText
        : '';

  // Instant zero-network match across all scheduled BD Railway trains and stations
  const railMatches = useMemo(() => {
    if (!activeField || activeQuery.trim().length < 2) return [];
    return searchRailTrainsAndStations(activeQuery, activeRailTrains, 4);
  }, [activeField, activeQuery, activeRailTrains]);

  // Strictly debounced (>= 450ms -> 500ms) abortable & cached keyless Nominatim Bangladesh search
  const triggerNominatimSearch = (
    query: string,
    field: 'origin' | 'destination'
  ) => {
    setActiveField(field);
    setSearchError(null);

    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    abortRef.current?.abort();

    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setSearching(false);
      return;
    }

    setSearching(true);
    debounceRef.current = window.setTimeout(async () => {
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const results = await searchBangladeshPlaces(trimmed, controller.signal);
        if (!controller.signal.aborted) {
          setSuggestions(results);
          setSearching(false);
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        setSuggestions([]);
        setSearching(false);
        setSearchError('Place search offline — use Pick on Map pins');
      }
    }, NOMINATIM_DEBOUNCE_MS);
  };

  useEffect(() => {
    return () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
      abortRef.current?.abort();
    };
  }, []);

  const handleSelectSuggestion = (item: NominatimSearchResult) => {
    const wp: TripWaypoint = { label: item.label, coords: item.coords };
    if (activeField === 'origin') {
      onChangeOrigin(wp);
      setFromText(wp.label);
      setActiveField(null);
      setSuggestions([]);
      if (destination) {
        onLaunchRoute(wp, destination);
      }
    } else if (activeField === 'destination') {
      onChangeDestination(wp);
      setToText(wp.label);
      setActiveField(null);
      setSuggestions([]);
      if (origin) {
        onLaunchRoute(origin, wp);
      }
    }
  };

  const handleSelectRailMatch = (match: RailQuickSearchMatch) => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    abortRef.current?.abort();
    setActiveField(null);
    setSuggestions([]);
    setSearching(false);
    setFromText(origin?.label ?? '');
    setToText(destination?.label ?? '');

    if (match.kind === 'train' && match.trainId) {
      onSelectLiveTrain(match.trainId, match.coords, Boolean(match.isRunning));
    } else if (match.kind === 'station' && match.stationId) {
      onSelectRailStation(match.stationId);
    }
  };

  const handleSwap = () => {
    const nextFrom = destination;
    const nextTo = origin;
    onChangeOrigin(nextFrom);
    onChangeDestination(nextTo);
    setFromText(nextFrom?.label ?? '');
    setToText(nextTo?.label ?? '');
    if (nextFrom && nextTo) {
      onLaunchRoute(nextFrom, nextTo);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActiveField(null);

    let resolvedFrom = origin;
    let resolvedTo = destination;

    if (!resolvedFrom && fromText.trim().length >= 2) {
      try {
        const res = await searchBangladeshPlaces(fromText.trim());
        if (res[0]) {
          resolvedFrom = { label: res[0].label, coords: res[0].coords };
          onChangeOrigin(resolvedFrom);
          setFromText(resolvedFrom.label);
        }
      } catch {
        // handled below
      }
    }

    if (!resolvedTo && toText.trim().length >= 2) {
      try {
        const res = await searchBangladeshPlaces(toText.trim());
        if (res[0]) {
          resolvedTo = { label: res[0].label, coords: res[0].coords };
          onChangeDestination(resolvedTo);
          setToText(resolvedTo.label);
        }
      } catch {
        // handled below
      }
    }

    if (resolvedFrom && resolvedTo) {
      onLaunchRoute(resolvedFrom, resolvedTo);
    }
  };

  const canSubmit =
    !loading &&
    ((Boolean(origin) || fromText.trim().length >= 2) &&
      (Boolean(destination) || toText.trim().length >= 2));

  const showDropdown =
    Boolean(activeField) &&
    (railMatches.length > 0 || searching || suggestions.length > 0 || Boolean(searchError));

  return (
    <div ref={wrapperRef} className="pointer-events-auto relative">
      <form
        onSubmit={handleSubmit}
        data-testid="universal-route-bar"
        aria-label="Universal From-To route and Bangladesh Railways search bar"
        className="cad-glass flex h-11 items-center gap-1 rounded-full pl-2.5 pr-1.5"
      >
        {/* Origin A Input + Pick-on-Map */}
        <div className="flex items-center gap-1">
          <span
            className="h-2 w-2 shrink-0 rounded-full bg-emerald-400"
            aria-hidden="true"
          />
          <input
            type="text"
            data-testid="route-from-input"
            value={fromText}
            onFocus={() => {
              setActiveField('origin');
              if (fromText.trim().length >= 2 && suggestions.length === 0) {
                triggerNominatimSearch(fromText, 'origin');
              }
            }}
            onChange={(e) => {
              const v = e.target.value;
              setFromText(v);
              if (origin && v !== origin.label) {
                onChangeOrigin(null);
              }
              triggerNominatimSearch(v, 'origin');
            }}
            placeholder="From / Train / Hub"
            aria-label="Origin location or train search"
            className="w-[92px] bg-transparent text-[12px] font-medium text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none sm:w-[104px] xl:w-[114px] 2xl:w-[136px]"
          />
          <button
            type="button"
            data-testid="pick-origin-map-btn"
            onClick={() => {
              setActiveField(null);
              onSetPinPickMode(pinPickMode === 'origin' ? 'none' : 'origin');
            }}
            title="Pick Origin A directly on map"
            aria-label="Pick origin A on map"
            aria-pressed={pinPickMode === 'origin'}
            className="cad-pressable flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors"
            style={
              pinPickMode === 'origin'
                ? {
                    backgroundColor: 'rgba(16, 185, 129, 0.2)',
                    color: '#10B981',
                    boxShadow: 'inset 0 0 0 1px rgba(16, 185, 129, 0.5)',
                  }
                : { color: 'var(--ink-secondary)' }
            }
          >
            <Crosshair className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Swap A <-> B */}
        <button
          type="button"
          onClick={handleSwap}
          title="Swap origin and destination"
          aria-label="Swap origin and destination"
          className="cad-pressable cad-hoverable flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
        >
          <ArrowLeftRight className="h-3 w-3" />
        </button>

        {/* Destination B Input + Pick-on-Map */}
        <div className="flex items-center gap-1">
          <span
            className="h-2 w-2 shrink-0 rounded-full bg-rose-400"
            aria-hidden="true"
          />
          <input
            type="text"
            data-testid="route-to-input"
            value={toText}
            onFocus={() => {
              setActiveField('destination');
              if (toText.trim().length >= 2 && suggestions.length === 0) {
                triggerNominatimSearch(toText, 'destination');
              }
            }}
            onChange={(e) => {
              const v = e.target.value;
              setToText(v);
              if (destination && v !== destination.label) {
                onChangeDestination(null);
              }
              triggerNominatimSearch(v, 'destination');
            }}
            placeholder="To (Any BD City)"
            aria-label="Destination location"
            className="w-[88px] bg-transparent text-[12px] font-medium text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none sm:w-[100px] xl:w-[106px] 2xl:w-[132px]"
          />
          <button
            type="button"
            data-testid="pick-destination-map-btn"
            onClick={() => {
              setActiveField(null);
              onSetPinPickMode(
                pinPickMode === 'destination' ? 'none' : 'destination'
              );
            }}
            title="Pick Destination B directly on map"
            aria-label="Pick destination B on map"
            aria-pressed={pinPickMode === 'destination'}
            className="cad-pressable flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors"
            style={
              pinPickMode === 'destination'
                ? {
                    backgroundColor: 'rgba(244, 63, 94, 0.2)',
                    color: '#F43F5E',
                    boxShadow: 'inset 0 0 0 1px rgba(244, 63, 94, 0.5)',
                  }
                : { color: 'var(--ink-secondary)' }
            }
          >
            <Crosshair className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Route Action Trigger */}
        <button
          type="submit"
          data-testid="launch-route-btn"
          disabled={!canSubmit}
          aria-label="Simulate live 3D car trip"
          className="cad-pressable flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[11.5px] font-semibold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
          style={{
            background: 'linear-gradient(135deg, #0284C7, #0EA5E9)',
          }}
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Navigation className="h-3 w-3" />
          )}
          <span className="hidden sm:inline">{loading ? 'Routing…' : 'Drive'}</span>
        </button>
      </form>

      {/* Instant Bangladesh Railways + Nominatim Places Autocomplete Dropdown */}
      {showDropdown && (
        <div
          data-testid="nominatim-dropdown"
          role="listbox"
          aria-label={`Search suggestions for ${activeField}`}
          className="cad-glass-elevated cad-popover-enter absolute top-[50px] left-0 z-30 w-full min-w-[310px] max-w-[450px] overflow-hidden rounded-2xl p-1.5"
        >
          {/* Instant Zero-Network Bangladesh Railway Trains & Stations */}
          {railMatches.length > 0 && (
            <div className="mb-1">
              <div className="px-2.5 pt-1 pb-1 text-[9.5px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                Bangladesh Railways
              </div>
              {railMatches.map((match) => {
                const accentHex = getRailCorridorHex(match.colorKey, mode);
                return (
                  <button
                    key={match.id}
                    type="button"
                    role="option"
                    data-testid={
                      match.kind === 'train'
                        ? `rail-search-train-${match.trainId}`
                        : `rail-search-station-${match.stationId}`
                    }
                    onClick={() => handleSelectRailMatch(match)}
                    className="cad-hoverable flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left"
                  >
                    <div className="flex min-w-0 items-start gap-2">
                      <TrainFront
                        className="mt-0.5 h-3.5 w-3.5 shrink-0"
                        style={{ color: accentHex }}
                      />
                      <div className="min-w-0">
                        <div className="truncate text-[12px] font-semibold text-[var(--ink-primary)]">
                          {match.title}
                        </div>
                        <div className="truncate text-[10.5px] text-[var(--ink-muted)]">
                          {match.subtitle}
                        </div>
                      </div>
                    </div>
                    <span
                      className="font-telemetry flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-semibold uppercase"
                      style={{
                        backgroundColor: 'var(--glass-hover)',
                        color: match.isRunning ? accentHex : 'var(--ink-secondary)',
                        border: '1px solid var(--glass-divider)',
                      }}
                    >
                      {match.isRunning && <Radio className="h-2.5 w-2.5" />}
                      {match.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {railMatches.length > 0 && (searching || suggestions.length > 0) && (
            <div
              className="mx-2 my-1 h-px"
              style={{ backgroundColor: 'var(--glass-divider)' }}
              aria-hidden="true"
            />
          )}

          {searching && (
            <div className="flex items-center gap-2 px-3 py-2 text-[11.5px] text-[var(--ink-secondary)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent-cyan)]" />
              <span>Searching Bangladesh places…</span>
            </div>
          )}

          {!searching && searchError && railMatches.length === 0 && (
            <div className="px-3 py-2 text-[11.5px] text-amber-400">
              {searchError}
            </div>
          )}

          {!searching && suggestions.length > 0 && (
            <div>
              {railMatches.length > 0 && (
                <div className="px-2.5 pt-1 pb-1 text-[9.5px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
                  Places in Bangladesh
                </div>
              )}
              {suggestions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  onClick={() => handleSelectSuggestion(item)}
                  className="cad-hoverable flex w-full cursor-pointer items-start gap-2.5 rounded-xl px-2.5 py-2 text-left"
                >
                  <MapPin
                    className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                      activeField === 'origin' ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-[12px] font-semibold text-[var(--ink-primary)]">
                      {item.label}
                    </div>
                    <div className="truncate text-[10.5px] text-[var(--ink-muted)]">
                      {item.subtitle}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
