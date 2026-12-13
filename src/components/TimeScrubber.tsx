import { useMemo, useRef } from 'react';
import { Pause, Play, Radio } from 'lucide-react';
import { buildCongestionSparklinePath } from '../data/dhakaTrafficSchedule';
import { getBstDayShort } from '../engine/mrtSchedule';
import { formatBstTime, MINUTES_PER_DAY } from '../engine/simulation';
import type { CongestionProfile, SimSpeed, VisualMode } from '../types/simulation';

interface TimeScrubberProps {
  simMinutes: number;
  dayOfWeek: number;
  isPlaying: boolean;
  isLiveSynced: boolean;
  simSpeed: SimSpeed;
  congestion: CongestionProfile;
  mode: VisualMode;
  onTogglePlay: () => void;
  onCycleSpeed: () => void;
  onSnapToLiveBst: () => void;
  onCycleDayOfWeek: () => void;
  onScrubMinutes: (nextMinutes: number) => void;
}

const SPEED_CYCLE: SimSpeed[] = [1, 10, 60, 300];
const SPARK_W = 168;
const SPARK_H = 26;

export function TimeScrubber({
  simMinutes,
  dayOfWeek,
  isPlaying,
  isLiveSynced,
  simSpeed,
  congestion,
  mode,
  onTogglePlay,
  onCycleSpeed,
  onSnapToLiveBst,
  onCycleDayOfWeek,
  onScrubMinutes,
}: TimeScrubberProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const progress = Math.max(0, Math.min(1, simMinutes / MINUTES_PER_DAY));
  const bstFormatted = formatBstTime(simMinutes);
  const dayShort = getBstDayShort(dayOfWeek);
  const isFriday = ((dayOfWeek % 7) + 7) % 7 === 5;
  const isDaylight = mode === 'daylight';

  const sparkPaths = useMemo(
    () => buildCongestionSparklinePath(SPARK_W, SPARK_H, 3),
    []
  );

  const updateFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    onScrubMinutes(ratio * (MINUTES_PER_DAY - 1));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 60 : 15;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onScrubMinutes((simMinutes + step) % MINUTES_PER_DAY);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onScrubMinutes((simMinutes - step + MINUTES_PER_DAY) % MINUTES_PER_DAY);
    }
  };

  const statusTone =
    congestion.status === 'GRIDLOCK'
      ? isDaylight
        ? 'text-red-700 bg-red-600/10 border-red-600/25'
        : 'text-red-400 bg-red-500/12 border-red-500/30'
      : congestion.status === 'HEAVY'
      ? isDaylight
        ? 'text-amber-700 bg-amber-600/10 border-amber-600/25'
        : 'text-amber-400 bg-amber-500/12 border-amber-500/30'
      : isDaylight
      ? 'text-sky-700 bg-sky-600/10 border-sky-600/25'
      : 'text-cyan-300 bg-cyan-500/12 border-cyan-500/30';

  const statusDot =
    congestion.status === 'GRIDLOCK'
      ? 'bg-red-500'
      : congestion.status === 'HEAVY'
      ? 'bg-amber-500'
      : 'bg-cyan-400';

  const nextSpeed =
    SPEED_CYCLE[(SPEED_CYCLE.indexOf(simSpeed) + 1) % SPEED_CYCLE.length];

  const playheadX = Number((progress * SPARK_W).toFixed(1));
  const speedLabel = simSpeed === 1 && isLiveSynced ? '1× LIVE' : `${simSpeed}×`;

  return (
    <div
      className="cad-glass pointer-events-auto flex h-12 max-w-[calc(100vw-32px)] items-center gap-1.5 rounded-full px-2 sm:gap-2 sm:px-3"
      role="region"
      aria-label="Live Bangladesh Standard Time clock and 24-hour Dhaka traffic congestion sparkline"
    >
      {/* Play / Pause */}
      <button
        type="button"
        data-testid="play-pause-btn"
        onClick={onTogglePlay}
        aria-label={isPlaying ? 'Pause simulation' : 'Play simulation'}
        title={isPlaying ? 'Pause simulation' : 'Play simulation'}
        className="cad-pressable cad-hoverable flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--ink-primary)]"
      >
        {isPlaying ? (
          <Pause className="h-3.5 w-3.5" strokeWidth={2.2} />
        ) : (
          <Play className="h-3.5 w-3.5 translate-x-[0.5px]" strokeWidth={2.2} />
        )}
      </button>

      {/* Speed Cycle Toggle (1x LIVE, 10x, 60x, 300x) */}
      <button
        type="button"
        data-testid="sim-speed-btn"
        onClick={onCycleSpeed}
        aria-label={`Simulation speed ${speedLabel}, click to switch to ${nextSpeed}x`}
        title={`Switch simulation speed (${speedLabel} → ${nextSpeed}×)`}
        className="cad-pressable cad-hoverable font-telemetry flex h-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--glass-border)] px-2 text-[11px] font-medium whitespace-nowrap text-[var(--ink-primary)]"
      >
        {speedLabel}
      </button>

      {/* Live BST Snap-Back Button */}
      <button
        type="button"
        data-testid="live-bst-btn"
        onClick={onSnapToLiveBst}
        aria-pressed={isLiveSynced}
        title="Snap back to real-time Bangladesh Standard Time (UTC+6)"
        className="cad-pressable flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2 text-[10.5px] font-semibold tracking-wide whitespace-nowrap transition-colors"
        style={
          isLiveSynced
            ? {
                backgroundColor: isDaylight
                  ? 'rgba(5, 150, 105, 0.12)'
                  : 'rgba(16, 185, 129, 0.16)',
                borderColor: isDaylight
                  ? 'rgba(5, 150, 105, 0.35)'
                  : 'rgba(16, 185, 129, 0.45)',
                color: isDaylight ? '#047857' : '#34D399',
              }
            : {
                borderColor: 'var(--glass-border)',
                color: 'var(--ink-secondary)',
              }
        }
      >
        <Radio className="h-3 w-3 shrink-0" />
        <span>Live BST</span>
      </button>

      {/* Precision 24h Scrubber with Embedded 24-Hour Dhaka Congestion Sparkline */}
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        data-testid="congestion-sparkline-scrubber"
        aria-label="Time of day in Bangladesh Standard Time"
        aria-valuemin={0}
        aria-valuemax={1439}
        aria-valuenow={Math.round(simMinutes)}
        aria-valuetext={`${dayShort} ${bstFormatted}, ${congestion.periodLabel}, average Dhaka speed ${congestion.avgSpeedKmh} km/h`}
        title={`${congestion.periodLabel} · Avg Dhaka speed ~${Math.round(congestion.avgSpeedKmh)} km/h`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        className="cad-focus relative flex h-9 w-24 shrink-0 cursor-ew-resize touch-none items-center select-none sm:w-36 md:w-44"
      >
        <svg
          viewBox={`0 0 ${SPARK_W} ${SPARK_H}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none h-[26px] w-full overflow-visible"
        >
          <defs>
            <linearGradient id="deshpulse-spark-stroke" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={isDaylight ? '#0284C7' : '#38BDF8'} />
              <stop offset="30%" stopColor={isDaylight ? '#D97706' : '#F59E0B'} />
              <stop offset="38%" stopColor={isDaylight ? '#DC2626' : '#EF4444'} />
              <stop offset="56%" stopColor={isDaylight ? '#D97706' : '#F59E0B'} />
              <stop offset="76%" stopColor={isDaylight ? '#DC2626' : '#EF4444'} />
              <stop offset="92%" stopColor={isDaylight ? '#0284C7' : '#38BDF8'} />
              <stop offset="100%" stopColor={isDaylight ? '#0284C7' : '#38BDF8'} />
            </linearGradient>
            <linearGradient id="deshpulse-spark-fill" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={isDaylight ? '#DC2626' : '#F59E0B'}
                stopOpacity={isDaylight ? '0.26' : '0.32'}
              />
              <stop
                offset="100%"
                stopColor={isDaylight ? '#0284C7' : '#38BDF8'}
                stopOpacity="0.03"
              />
            </linearGradient>
          </defs>

          <line
            x1="0"
            y1={SPARK_H - 1}
            x2={SPARK_W}
            y2={SPARK_H - 1}
            stroke={isDaylight ? 'rgba(15,23,42,0.16)' : 'rgba(255,255,255,0.16)'}
            strokeWidth="1"
          />
          <path d={sparkPaths.areaPath} fill="url(#deshpulse-spark-fill)" />
          <path
            d={sparkPaths.linePath}
            fill="none"
            stroke="url(#deshpulse-spark-stroke)"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line
            x1={playheadX}
            y1={1}
            x2={playheadX}
            y2={SPARK_H}
            stroke={isDaylight ? '#0F172A' : '#FFFFFF'}
            strokeWidth="1.4"
            strokeOpacity="0.88"
          />
        </svg>

        <div
          className="pointer-events-none absolute bottom-[3px] h-2.5 w-2.5 -translate-x-1/2 rounded-full border-[1.5px] border-white shadow-sm"
          style={{
            left: `${progress * 100}%`,
            backgroundColor: 'var(--accent-cyan)',
          }}
        />
      </div>

      {/* Day-of-Week Chip + Tabular BST Clock */}
      <button
        type="button"
        data-testid="bst-day-btn"
        onClick={onCycleDayOfWeek}
        title="Click to cycle BST day of week (check Friday DMTCL 15:00 MRT-6 schedule)"
        className="cad-pressable font-telemetry flex h-6 shrink-0 cursor-pointer items-center rounded-md border px-1.5 text-[10px] font-semibold tracking-wider"
        style={
          isFriday
            ? {
                backgroundColor: isDaylight
                  ? 'rgba(217, 119, 6, 0.12)'
                  : 'rgba(245, 158, 11, 0.15)',
                borderColor: isDaylight
                  ? 'rgba(217, 119, 6, 0.35)'
                  : 'rgba(245, 158, 11, 0.4)',
                color: isDaylight ? '#B45309' : '#FBBF24',
              }
            : {
                borderColor: 'var(--glass-border)',
                color: 'var(--ink-secondary)',
              }
        }
      >
        {dayShort}
      </button>

      <div className="flex flex-col leading-none">
        <span
          data-testid="bst-clock"
          className="font-telemetry whitespace-nowrap text-[11.5px] font-medium text-[var(--ink-primary)]"
        >
          {bstFormatted}
        </span>
        <span
          data-testid="dhaka-avg-speed"
          className="font-telemetry mt-0.5 hidden whitespace-nowrap text-[9.5px] text-[var(--ink-muted)] sm:inline"
        >
          Dhaka ~{Math.round(congestion.avgSpeedKmh)} km/h
        </span>
      </div>

      {/* Congestion Status Badge */}
      <span
        data-testid="congestion-badge"
        className={`font-telemetry inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wider whitespace-nowrap ${statusTone}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${statusDot}`} aria-hidden="true" />
        {congestion.status}
      </span>
    </div>
  );
}
