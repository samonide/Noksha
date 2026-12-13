import { useMemo } from 'react';
import { Clock, MapPin, Radio, X } from 'lucide-react';
import { getRailCorridorHex } from '../data/bangladeshRailways';
import { getNextDeparturesForStation } from '../engine/railwaySchedule';
import type { RailwayStation, VisualMode } from '../types/simulation';

interface StationInfoPopoverProps {
  station: RailwayStation;
  simMinutes: number;
  dayOfWeek: number;
  mode: VisualMode;
  onTrackTrain: (trainId: string) => void;
  onRouteFromStation: (station: RailwayStation) => void;
  onClose: () => void;
}

export function StationInfoPopover({
  station,
  simMinutes,
  dayOfWeek,
  mode,
  onTrackTrain,
  onRouteFromStation,
  onClose,
}: StationInfoPopoverProps) {
  const accentHex = getRailCorridorHex(station.colorKey, mode);

  const departures = useMemo(
    () => getNextDeparturesForStation(station.id, simMinutes, dayOfWeek, 4),
    [station.id, simMinutes, dayOfWeek]
  );

  return (
    <aside
      data-testid="station-info-card"
      aria-label={`Bangladesh Railway station departures for ${station.name}`}
      className="cad-glass-elevated cad-popover-enter pointer-events-auto fixed top-[68px] right-4 z-20 w-[312px] max-w-[calc(100vw-32px)] rounded-2xl p-3.5 sm:right-[72px]"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className="font-telemetry rounded px-1.5 py-0.5 text-[10px] font-semibold"
              style={{
                backgroundColor: 'var(--glass-hover)',
                color: accentHex,
                border: '1px solid var(--glass-divider)',
              }}
            >
              {station.code}
            </span>
            <span className="truncate text-[10.5px] font-medium text-[var(--ink-secondary)]">
              {station.zone} · {station.corridorLabel}
            </span>
          </div>
          <h2 className="mt-1 truncate text-[14px] font-semibold tracking-[-0.015em] text-[var(--ink-primary)]">
            {station.name} Station
          </h2>
        </div>

        <button
          type="button"
          data-testid="close-station-info-btn"
          onClick={onClose}
          aria-label="Close station info"
          className="cad-pressable cad-hoverable flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--glass-border)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Scheduled BST Departures */}
      <div className="mt-2.5">
        <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold tracking-wider uppercase text-[var(--ink-muted)]">
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" />
            Next BST Intercity Departures
          </span>
          <span className="font-telemetry">BD Rail</span>
        </div>

        {departures.length > 0 ? (
          <div className="space-y-1">
            {departures.map((dep) => {
              const depHex = getRailCorridorHex(dep.colorKey, mode);
              return (
                <div
                  key={`${dep.trainId}-${dep.scheduledBst}`}
                  className="flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5"
                  style={{
                    backgroundColor: 'var(--glass-hover)',
                    borderColor: 'var(--glass-divider)',
                  }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: depHex }}
                      />
                      <span className="truncate text-[11.5px] font-semibold text-[var(--ink-primary)]">
                        {dep.trainName}
                      </span>
                      <span className="font-telemetry shrink-0 text-[10px] text-[var(--ink-muted)]">
                        {dep.trainNumber}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate pl-3.5 text-[10.5px] text-[var(--ink-secondary)]">
                      To {dep.destinationName}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                    <span className="font-telemetry text-[11px] font-semibold text-[var(--ink-primary)]">
                      {dep.scheduledBst.replace(' BST', '')}
                    </span>
                    {dep.isCurrentlyRunning ? (
                      <button
                        type="button"
                        onClick={() => onTrackTrain(dep.trainId)}
                        className="cad-pressable flex cursor-pointer items-center gap-1 rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold uppercase"
                        style={{
                          backgroundColor: 'var(--glass-active)',
                          color: depHex,
                        }}
                      >
                        <Radio className="h-2.5 w-2.5" />
                        <span>Track</span>
                      </button>
                    ) : (
                      <span className="font-telemetry text-[9.5px] text-[var(--ink-muted)]">
                        {dep.minutesAway < 60
                          ? `in ${dep.minutesAway}m`
                          : `in ${Math.floor(dep.minutesAway / 60)}h ${dep.minutesAway % 60}m`}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div
            className="rounded-xl px-2.5 py-2 text-[11px] text-[var(--ink-secondary)]"
            style={{ backgroundColor: 'var(--glass-hover)' }}
          >
            No scheduled intercity departures on this branch.
          </div>
        )}
      </div>

      {/* Footer Quick Action */}
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span className="font-telemetry text-[10px] text-[var(--ink-muted)]">
          {station.coords[1].toFixed(3)}°N · {station.coords[0].toFixed(3)}°E
        </span>
        <button
          type="button"
          onClick={() => onRouteFromStation(station)}
          className="cad-pressable cad-hoverable flex h-7 cursor-pointer items-center gap-1 rounded-full border border-[var(--glass-border)] px-2.5 text-[11px] font-medium text-[var(--ink-primary)]"
        >
          <MapPin className="h-3 w-3 text-emerald-400" />
          <span>Drive From Here</span>
        </button>
      </div>
    </aside>
  );
}
