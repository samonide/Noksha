import { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Car,
  Clapperboard,
  CloudRain,
  Compass,
  EyeOff,
  Layers,
  Moon,
  Route,
  Sun,
  TrainFront,
  TrainTrack,
} from 'lucide-react';
import type { LayerVisibility, VisualMode } from '../types/simulation';

interface RightMicroRailProps {
  mode: VisualMode;
  monsoonRain: boolean;
  layers: LayerVisibility;
  cinemaReelActive: boolean;
  onChangeMode: (mode: VisualMode) => void;
  onToggleRain: () => void;
  onToggleLayer: (key: keyof LayerVisibility) => void;
  onStartCinemaReel: () => void;
  onHideHud: () => void;
}

const MODE_ITEMS: {
  id: VisualMode;
  label: string;
  shortcut: string;
  Icon: typeof Moon;
}[] = [
  { id: 'obsidian', label: 'Obsidian Night', shortcut: '1', Icon: Moon },
  { id: 'blueprint', label: 'Tactical Blueprint', shortcut: '2', Icon: Compass },
  { id: 'daylight', label: 'Daylight Alabaster', shortcut: '3', Icon: Sun },
];

const LAYER_ITEMS: {
  key: keyof LayerVisibility;
  label: string;
  accent: string;
  Icon: typeof Car;
}[] = [
  { key: 'roadTraffic', label: 'Dhaka Traffic', accent: '#EF4444', Icon: Car },
  { key: 'highways', label: 'Highways (N1–N8)', accent: '#F59E0B', Icon: Route },
  { key: 'bdRailways', label: 'BD Railways', accent: '#34D399', Icon: TrainFront },
  { key: 'dhakaMrt', label: 'Dhaka Metro (MRT)', accent: '#38BDF8', Icon: TrainTrack },
  { key: 'buildings3D', label: '3D Buildings', accent: '#0EA5E9', Icon: Building2 },
];

export function RightMicroRail({
  mode,
  monsoonRain,
  layers,
  cinemaReelActive,
  onChangeMode,
  onToggleRain,
  onToggleLayer,
  onStartCinemaReel,
  onHideHud,
}: RightMicroRailProps) {
  const [layersOpen, setLayersOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!layersOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setLayersOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLayersOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [layersOpen]);

  const activeLayerCount = Object.values(layers).filter(Boolean).length;

  return (
    <div
      ref={containerRef}
      className="pointer-events-auto fixed top-1/2 right-4 z-20 -translate-y-1/2"
    >
      {/* Network Layer Toggles Popover */}
      {layersOpen && (
        <div
          role="dialog"
          aria-label="Network transport and building layers"
          className="cad-glass-elevated cad-popover absolute right-[52px] bottom-[-40px] w-56 origin-bottom-right rounded-2xl p-2.5"
        >
          <div className="mb-1.5 flex items-center justify-between px-2 py-1">
            <span className="ui-label text-[12px] font-semibold text-[var(--ink-primary)]">
              Network Layers
            </span>
            <span className="font-telemetry text-[10px] text-[var(--ink-secondary)]">
              {activeLayerCount}/{LAYER_ITEMS.length} ON
            </span>
          </div>

          <div className="flex flex-col gap-0.5">
            {LAYER_ITEMS.map(({ key, label, accent, Icon }) => {
              const active = layers[key];
              return (
                <button
                  key={key}
                  type="button"
                  role="switch"
                  aria-checked={active}
                  aria-label={`Toggle ${label}`}
                  onClick={() => onToggleLayer(key)}
                  className="cad-pressable cad-hoverable flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-left"
                >
                  <span className="flex items-center gap-2.5 text-[12px] font-medium ui-label text-[var(--ink-primary)]">
                    <Icon
                      className="h-3.5 w-3.5 shrink-0"
                      style={{ color: active ? accent : 'var(--ink-muted)' }}
                    />
                    {label}
                  </span>
                  <span
                    className="relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors duration-150"
                    style={{
                      backgroundColor: active
                        ? accent
                        : 'rgba(148, 163, 184, 0.28)',
                    }}
                  >
                    <span
                      className="inline-block h-3 w-3 rounded-full bg-white shadow-sm transition-transform duration-150"
                      style={{
                        transform: active ? 'translateX(14px)' : 'translateX(2px)',
                      }}
                    />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Slim 42px Vertical Micro-Rail */}
      <nav
        aria-label="Visual modes and map controls"
        className="cad-glass flex w-[42px] flex-col items-center gap-1 rounded-full py-1.5"
      >
        {MODE_ITEMS.map(({ id, label, shortcut, Icon }) => {
          const active = mode === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeMode(id)}
              aria-label={`${label} mode (Shortcut ${shortcut})`}
              aria-pressed={active}
              title={`${label} (${shortcut})`}
              className="cad-pressable cad-hoverable flex h-8 w-8 cursor-pointer items-center justify-center rounded-full"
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
              <Icon className="h-4 w-4" strokeWidth={1.9} />
            </button>
          );
        })}

        <div
          className="my-0.5 h-px w-5"
          style={{ backgroundColor: 'var(--glass-divider)' }}
          aria-hidden="true"
        />

        {/* Atmospheric Monsoon Rain Toggle */}
        <button
          type="button"
          onClick={onToggleRain}
          aria-label="Toggle Monsoon Rain atmosphere"
          aria-pressed={monsoonRain}
          title="Monsoon Rain Atmosphere"
          className="cad-pressable cad-hoverable flex h-8 w-8 cursor-pointer items-center justify-center rounded-full"
          style={
            monsoonRain
              ? {
                  backgroundColor: 'var(--glass-active)',
                  color: 'var(--accent-cyan)',
                  boxShadow: 'inset 0 0 0 1px var(--glass-active-border)',
                }
              : { color: 'var(--ink-secondary)' }
          }
        >
          <CloudRain className="h-4 w-4" strokeWidth={1.9} />
        </button>

        {/* Layer Toggles Popover Trigger */}
        <button
          type="button"
          onClick={() => setLayersOpen((prev) => !prev)}
          aria-label="Toggle map layers menu"
          aria-expanded={layersOpen}
          title="Network Layers"
          className="cad-pressable cad-hoverable flex h-8 w-8 cursor-pointer items-center justify-center rounded-full"
          style={
            layersOpen
              ? {
                  backgroundColor: 'var(--glass-active)',
                  color: 'var(--accent-cyan)',
                  boxShadow: 'inset 0 0 0 1px var(--glass-active-border)',
                }
              : { color: 'var(--ink-secondary)' }
          }
        >
          <Layers className="h-4 w-4" strokeWidth={1.9} />
        </button>

        <div
          className="my-0.5 h-px w-5"
          style={{ backgroundColor: 'var(--glass-divider)' }}
          aria-hidden="true"
        />

        {/* 1-Click Cinema Reel 22s Choreographed Auto-Tour */}
        <button
          type="button"
          data-testid="cinema-reel-btn"
          onClick={onStartCinemaReel}
          aria-label="Start 22-second Cinema Reel auto-tour"
          aria-pressed={cinemaReelActive}
          title="Cinema Reel — 22s Auto-Tour"
          className="cad-pressable cad-hoverable flex h-8 w-8 cursor-pointer items-center justify-center rounded-full"
          style={
            cinemaReelActive
              ? {
                  backgroundColor: 'var(--glass-active)',
                  color: 'var(--accent-cyan)',
                  boxShadow: 'inset 0 0 0 1px var(--glass-active-border)',
                }
              : { color: 'var(--ink-secondary)' }
          }
        >
          <Clapperboard className="h-4 w-4" strokeWidth={1.9} />
        </button>

        {/* Zen / Hide HUD Toggle (H) */}
        <button
          type="button"
          onClick={onHideHud}
          aria-label="Hide HUD (Zen Mode, Shortcut H)"
          title="Zen Mode — Hide HUD (H)"
          className="cad-pressable cad-hoverable flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[var(--ink-secondary)]"
        >
          <EyeOff className="h-4 w-4" strokeWidth={1.9} />
        </button>
      </nav>
    </div>
  );
}
