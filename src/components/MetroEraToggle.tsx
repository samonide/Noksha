import type { MetroEraMode, VisualMode } from '../types/simulation';

interface MetroEraToggleProps {
  value: MetroEraMode;
  mode: VisualMode;
  onChange: (next: MetroEraMode) => void;
}

/**
 * Compact frosted-glass segmented toggle switching Dhaka Metro Master Plan between
 * `2026 Live` (live DMTCL MRT-6 + translucent dashed planned lines) and
 * `2033 Full MRT` (all 6 solid luminous metro corridors + simultaneous color-coded ray trains).
 */
export function MetroEraToggle({ value, mode, onChange }: MetroEraToggleProps) {
  const isVision = value === '2033';
  const isDay = mode === 'daylight';

  return (
    <div
      role="radiogroup"
      aria-label="Dhaka Metro Master Plan era"
      data-testid="metro-era-toggle"
      className="cad-glass pointer-events-auto relative flex h-11 shrink-0 items-center rounded-full p-1"
    >
      <div className="relative grid h-full grid-cols-2 items-center">
        {/* GPU-composited sliding active indicator (transform + opacity, 180ms ease-out) */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-1/2 rounded-full motion-reduce:transition-none"
          style={{
            transform: isVision ? 'translate3d(100%, 0, 0)' : 'translate3d(0%, 0, 0)',
            opacity: 1,
            transition:
              'transform 180ms cubic-bezier(0.23, 1, 0.32, 1), opacity 180ms cubic-bezier(0.23, 1, 0.32, 1)',
            backgroundColor: isVision
              ? isDay
                ? 'rgba(16, 185, 129, 0.16)'
                : 'rgba(16, 185, 129, 0.22)'
              : 'var(--glass-active)',
            boxShadow: isVision
              ? isDay
                ? 'inset 0 0 0 1px rgba(5, 150, 105, 0.42)'
                : 'inset 0 0 0 1px rgba(16, 185, 129, 0.5)'
              : 'inset 0 0 0 1px var(--glass-active-border)',
          }}
        />

        <button
          type="button"
          role="radio"
          aria-checked={!isVision}
          data-testid="metro-era-2026"
          onClick={() => onChange('2026')}
          className="relative z-[1] flex h-full cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[11px] font-medium ui-label transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-sky-400"
          style={{
            color: !isVision ? 'var(--ink-primary)' : 'var(--ink-secondary)',
          }}
        >
          <span
            className="font-telemetry font-semibold"
            style={{
              color: !isVision
                ? isDay
                  ? '#0284C7'
                  : '#38BDF8'
                : 'inherit',
            }}
          >
            2026
          </span>
          <span>Live</span>
        </button>

        <button
          type="button"
          role="radio"
          aria-checked={isVision}
          data-testid="metro-era-2033"
          onClick={() => onChange('2033')}
          className="relative z-[1] flex h-full cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[11px] font-medium ui-label transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-emerald-400"
          style={{
            color: isVision ? 'var(--ink-primary)' : 'var(--ink-secondary)',
          }}
        >
          <span
            className="font-telemetry font-semibold"
            style={{
              color: isVision
                ? isDay
                  ? '#059669'
                  : '#34D399'
                : 'inherit',
            }}
          >
            2033
          </span>
          <span>Full MRT</span>
        </button>
      </div>
    </div>
  );
}
