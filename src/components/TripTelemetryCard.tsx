import {
  AlertTriangle,
  Car,
  Compass,
  Cylinder,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { formatDurationMinutes } from '../engine/tripRouter';
import type {
  TripLiveTelemetry,
  TripPreviewMode,
  VisualMode,
} from '../types/simulation';

interface TripTelemetryCardProps {
  telemetry: TripLiveTelemetry;
  simMinutes: number;
  mode: VisualMode;
  previewMode: TripPreviewMode;
  onChangePreviewMode: (nextMode: TripPreviewMode) => void;
  onJumpToBstMinutes: (minutes: number) => void;
  onClearTrip: () => void;
}

const RUSH_HOUR_MIN = 9 * 60; // 09:00 BST
const NIGHT_FREE_MIN = 3 * 60; // 03:00 BST

export function TripTelemetryCard({
  telemetry,
  simMinutes,
  mode,
  previewMode,
  onChangePreviewMode,
  onJumpToBstMinutes,
  onClearTrip,
}: TripTelemetryCardProps) {
  const isDaylight = mode === 'daylight';
  const currentHour = Math.floor((((simMinutes % 1440) + 1440) % 1440) / 60);
  const isNightWindow = currentHour >= 0 && currentHour <= 5;
  const isRushWindow =
    (currentHour >= 8 && currentHour <= 10) ||
    (currentHour >= 17 && currentHour <= 20);

  return (
    <aside
      data-testid="trip-telemetry-card"
      aria-label={`Live trip telemetry for ${telemetry.fromLabel} to ${telemetry.toLabel}`}
      className="cad-glass-elevated cad-popover-enter pointer-events-auto fixed top-[68px] right-4 z-20 w-[312px] max-w-[calc(100vw-32px)] rounded-2xl p-3.5 sm:right-[72px]"
    >
      {/* Route Header + Compact Clear Route */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Car className="h-3.5 w-3.5 shrink-0 text-[var(--accent-cyan)]" />
            <span className="font-telemetry text-[10px] font-semibold tracking-wider uppercase text-[var(--accent-cyan)]">
              3D Live Trip Telemetry
            </span>
          </div>
          <h2 className="mt-0.5 truncate text-[13px] font-semibold tracking-[-0.01em] text-[var(--ink-primary)]">
            {telemetry.fromLabel} → {telemetry.toLabel}
          </h2>
        </div>

        <button
          type="button"
          data-testid="clear-trip-btn"
          onClick={onClearTrip}
          aria-label="Clear route"
          className="cad-pressable cad-hoverable flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-[var(--glass-border)] px-2 text-[10.5px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        >
          <X className="h-3 w-3" />
          <span>Clear</span>
        </button>
      </div>

      {/* 3-Way Preview Toggle: 3D Car (default) <-> Cylinder Beacon <-> Free Cam */}
      <div
        role="group"
        aria-label="3D trip preview mode"
        className="mt-2.5 grid grid-cols-3 gap-1 rounded-xl border p-1"
        style={{
          backgroundColor: 'var(--glass-hover)',
          borderColor: 'var(--glass-divider)',
        }}
      >
        {(
          [
            { id: 'car3d', label: '3D Car', Icon: Car },
            { id: 'cylinder', label: 'Cylinder', Icon: Cylinder },
            { id: 'freecam', label: 'Free Cam', Icon: Compass },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = previewMode === id;
          return (
            <button
              key={id}
              type="button"
              data-testid={`preview-mode-${id}`}
              aria-pressed={active}
              onClick={() => onChangePreviewMode(id)}
              className="cad-pressable flex h-7 cursor-pointer items-center justify-center gap-1 rounded-lg text-[11px] font-medium transition-colors"
              style={
                active
                  ? {
                      backgroundColor: 'var(--glass-active)',
                      color: 'var(--accent-cyan)',
                      boxShadow: 'inset 0 0 0 1px var(--glass-active-border)',
                    }
                  : { color: 'var(--ink-secondary)' }
              }
            >
              <Icon className="h-3 w-3 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Primary Tabular Metrics */}
      <div
        className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-xl border p-2.5"
        style={{
          backgroundColor: 'var(--glass-hover)',
          borderColor: 'var(--glass-divider)',
        }}
      >
        <div>
          <div className="text-[10px] font-medium text-[var(--ink-muted)]">
            Dynamic ETA
          </div>
          <div
            data-testid="trip-expected-eta"
            className="font-telemetry mt-0.5 text-[14px] font-semibold text-[var(--ink-primary)]"
          >
            {formatDurationMinutes(telemetry.expectedEtaMin)}
          </div>
        </div>
        <div>
          <div className="text-[10px] font-medium text-[var(--ink-muted)]">
            Distance
          </div>
          <div
            data-testid="trip-distance-km"
            className="font-telemetry mt-0.5 text-[14px] font-semibold text-[var(--ink-primary)]"
          >
            {telemetry.distanceKm.toFixed(1)}{' '}
            <span className="text-[10px] font-normal text-[var(--ink-secondary)]">
              km
            </span>
          </div>
        </div>
        <div>
          <div className="text-[10px] font-medium text-[var(--ink-muted)]">
            Live Speed
          </div>
          <div
            data-testid="trip-live-speed"
            className="font-telemetry mt-0.5 text-[14px] font-semibold text-[var(--ink-primary)]"
          >
            {Math.round(telemetry.liveSpeedKmh)}{' '}
            <span className="text-[10px] font-normal text-[var(--ink-secondary)]">
              km/h
            </span>
          </div>
        </div>
      </div>

      {/* Quick 03:00 vs 09:00 Contrast Chip */}
      <div className="mt-2.5">
        <div className="mb-1 flex items-center justify-between text-[10px] font-medium text-[var(--ink-muted)]">
          <span>03:00 vs 09:00 Contrast</span>
          <span className="font-telemetry">Click to jump BST</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-testid="compare-night-btn"
            onClick={() => onJumpToBstMinutes(NIGHT_FREE_MIN)}
            className="cad-pressable flex cursor-pointer items-center justify-between rounded-xl border px-2.5 py-1.5 text-left"
            style={
              isNightWindow
                ? {
                    backgroundColor: 'var(--glass-active)',
                    borderColor: 'var(--glass-active-border)',
                  }
                : { borderColor: 'var(--glass-divider)' }
            }
          >
            <span className="flex items-center gap-1 text-[11px] font-medium text-[var(--ink-secondary)]">
              <Moon className="h-3 w-3 text-[var(--accent-cyan)]" />
              03:00
            </span>
            <span className="font-telemetry text-[11.5px] font-semibold text-[var(--accent-cyan)]">
              {formatDurationMinutes(telemetry.nightEtaMin)}
            </span>
          </button>

          <button
            type="button"
            data-testid="compare-rush-btn"
            onClick={() => onJumpToBstMinutes(RUSH_HOUR_MIN)}
            className="cad-pressable flex cursor-pointer items-center justify-between rounded-xl border px-2.5 py-1.5 text-left"
            style={
              isRushWindow
                ? {
                    backgroundColor: isDaylight
                      ? 'rgba(220, 38, 38, 0.1)'
                      : 'rgba(239, 68, 68, 0.16)',
                    borderColor: isDaylight
                      ? 'rgba(220, 38, 38, 0.35)'
                      : 'rgba(239, 68, 68, 0.45)',
                  }
                : { borderColor: 'var(--glass-divider)' }
            }
          >
            <span className="flex items-center gap-1 text-[11px] font-medium text-[var(--ink-secondary)]">
              <Sun className="h-3 w-3 text-amber-400" />
              09:00
            </span>
            <span className="font-telemetry text-[11.5px] font-semibold text-red-400">
              {formatDurationMinutes(telemetry.rushHourEtaMin)}
            </span>
          </button>
        </div>
      </div>

      {/* Active Dhaka Bottlenecks */}
      <div className="mt-2.5">
        {telemetry.bottlenecks.length > 0 ? (
          <div className="space-y-1">
            <div className="flex items-center gap-1 text-[10px] font-semibold tracking-wider uppercase text-amber-400">
              <AlertTriangle className="h-3 w-3" />
              Active Dhaka Bottlenecks
            </div>
            {telemetry.bottlenecks.map((bn) => (
              <div
                key={bn.id}
                className="flex items-center justify-between rounded-lg px-2 py-1 text-[11px]"
                style={{ backgroundColor: 'var(--glass-hover)' }}
              >
                <span className="truncate font-medium text-[var(--ink-primary)]">
                  {bn.name}
                </span>
                <span
                  className={`font-telemetry shrink-0 text-[10.5px] font-semibold ${
                    bn.severity === 'HIGH' ? 'text-red-400' : 'text-amber-400'
                  }`}
                >
                  +{bn.delayMin}m
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div
            className="rounded-lg px-2.5 py-1.5 text-[11px] text-[var(--ink-secondary)]"
            style={{ backgroundColor: 'var(--glass-hover)' }}
          >
            Free-flowing roads — no major Dhaka bottlenecks active.
          </div>
        )}
      </div>
    </aside>
  );
}
