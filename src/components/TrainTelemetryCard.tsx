import {
  ArrowRight,
  Clock,
  Compass,
  Gauge,
  Navigation2,
  TrainFront,
  Unlock,
  X,
} from 'lucide-react';
import { getRailCorridorHex } from '../data/bangladeshRailways';
import type {
  LiveIntercityTrainRibbon,
  VisualMode,
} from '../types/simulation';

interface TrainTelemetryCardProps {
  train: LiveIntercityTrainRibbon;
  mode: VisualMode;
  onUnlockCamera: () => void;
  onClose: () => void;
}

export function TrainTelemetryCard({
  train,
  mode,
  onUnlockCamera,
  onClose,
}: TrainTelemetryCardProps) {
  const accentHex = getRailCorridorHex(train.colorKey, mode);
  const progressPct = Math.round(Math.max(0, Math.min(1, train.progress)) * 100);

  return (
    <aside
      data-testid="train-telemetry-card"
      aria-label={`Live telemetry for ${train.name} ${train.number}`}
      className="cad-glass-elevated cad-popover-enter pointer-events-auto fixed top-[68px] right-4 z-20 w-[312px] max-w-[calc(100vw-32px)] rounded-2xl p-3.5 sm:right-[72px]"
    >
      {/* Header: Corridor Color Badge + Train Name & Number + Close */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{
                backgroundColor: accentHex,
                boxShadow: `0 0 8px ${accentHex}`,
              }}
              aria-hidden="true"
            />
            <span
              className="font-telemetry truncate text-[10px] font-semibold tracking-wider uppercase"
              style={{ color: accentHex }}
            >
              {train.corridorLabel}
            </span>
          </div>
          <h2 className="mt-0.5 flex items-center gap-1.5 text-[14px] font-semibold tracking-[-0.015em] text-[var(--ink-primary)]">
            <TrainFront
              className="h-3.5 w-3.5 shrink-0"
              style={{ color: accentHex }}
            />
            <span className="truncate">{train.name}</span>
            <span
              className="font-telemetry shrink-0 rounded px-1.5 py-0.5 text-[10.5px] font-semibold"
              style={{
                backgroundColor: 'var(--glass-hover)',
                color: accentHex,
                border: '1px solid var(--glass-divider)',
              }}
            >
              {train.number}
            </span>
          </h2>
        </div>

        <button
          type="button"
          data-testid="close-train-telemetry-btn"
          onClick={onClose}
          aria-label="Close train telemetry"
          className="cad-pressable cad-hoverable flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--glass-border)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Origin -> Destination Route & Live Progress Bar */}
      <div
        className="mt-2.5 rounded-xl border p-2.5"
        style={{
          backgroundColor: 'var(--glass-hover)',
          borderColor: 'var(--glass-divider)',
        }}
      >
        <div className="flex items-center justify-between gap-1.5 text-[12px] font-semibold text-[var(--ink-primary)]">
          <span className="truncate">{train.originName}</span>
          <ArrowRight className="h-3 w-3 shrink-0 text-[var(--ink-muted)]" />
          <span className="truncate text-right">{train.destinationName}</span>
        </div>

        <div className="mt-2 flex items-center justify-between text-[10.5px] text-[var(--ink-secondary)]">
          <span className="font-telemetry flex items-center gap-1">
            <Clock className="h-3 w-3 opacity-70" />
            Dep {train.departureBst.replace(' BST', '')}
          </span>
          <span className="font-telemetry text-[10px] text-[var(--ink-muted)]">
            {train.offDaysLabel}
          </span>
          <span className="font-telemetry">
            Arr {train.arrivalBst.replace(' BST', '')}
          </span>
        </div>

        {/* Route Progress Track */}
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-500/20">
          <div
            className="h-full rounded-full transition-[width] duration-300"
            style={{
              width: `${progressPct}%`,
              backgroundColor: accentHex,
            }}
          />
        </div>
      </div>

      {/* Live Segment, Next Station & Estimated Speed */}
      <div className="mt-2.5 grid grid-cols-3 gap-1.5">
        <div
          className="col-span-2 rounded-xl border px-2.5 py-2"
          style={{
            backgroundColor: 'var(--glass-hover)',
            borderColor: 'var(--glass-divider)',
          }}
        >
          <div className="flex items-center gap-1 text-[10px] font-medium text-[var(--ink-muted)]">
            <Navigation2 className="h-2.5 w-2.5" style={{ color: accentHex }} />
            <span>Current Segment</span>
          </div>
          <div className="mt-0.5 truncate text-[11.5px] font-semibold text-[var(--ink-primary)]">
            {train.currentSegment}
          </div>
          <div className="mt-0.5 truncate text-[10.5px] text-[var(--ink-secondary)]">
            Next: <strong className="font-medium text-[var(--ink-primary)]">{train.nextStation}</strong>
          </div>
        </div>

        <div
          className="flex flex-col justify-between rounded-xl border px-2.5 py-2"
          style={{
            backgroundColor: 'var(--glass-hover)',
            borderColor: 'var(--glass-divider)',
          }}
        >
          <div className="flex items-center gap-1 text-[10px] font-medium text-[var(--ink-muted)]">
            <Gauge className="h-2.5 w-2.5" />
            <span>Speed</span>
          </div>
          <div
            data-testid="train-live-speed"
            className="font-telemetry text-[15px] font-semibold leading-tight text-[var(--ink-primary)]"
          >
            {Math.round(train.speedKmh)}
            <span className="ml-0.5 text-[9.5px] font-normal text-[var(--ink-secondary)]">
              km/h
            </span>
          </div>
          <span
            className="font-telemetry text-[9.5px] font-semibold tracking-wide uppercase"
            style={{
              color:
                train.status === 'DWELLING'
                  ? '#FBBF24'
                  : train.status === 'APPROACHING'
                    ? '#38BDF8'
                    : accentHex,
            }}
          >
            {train.status}
          </span>
        </div>
      </div>

      {/* Camera Lock / Unlock Controls */}
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--ink-secondary)]">
          <Compass className="h-3.5 w-3.5" style={{ color: accentHex }} />
          <span>3D Chase-Cam Locked</span>
        </span>
        <button
          type="button"
          data-testid="unlock-train-cam-btn"
          onClick={onUnlockCamera}
          className="cad-pressable cad-hoverable flex h-7 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium text-[var(--ink-primary)]"
          style={{
            backgroundColor: 'var(--glass-active)',
            borderColor: 'var(--glass-active-border)',
          }}
        >
          <Unlock className="h-3 w-3" />
          <span>Unlock Cam</span>
        </button>
      </div>
    </aside>
  );
}
