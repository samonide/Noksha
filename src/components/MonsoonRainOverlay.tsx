import { useEffect, useRef } from 'react';
import type { VisualMode } from '../types/simulation';
import { isSoftwareWebGL } from '../utils/webgl';

interface MonsoonRainOverlayProps {
  active: boolean;
  mode: VisualMode;
  canvasRef?: React.RefObject<HTMLCanvasElement | null>;
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
  opacity: number;
  width: number;
}

/**
 * GPU-friendly diagonal Bengal monsoon rain streak canvas overlay + moody cool atmospheric tint.
 */
export function MonsoonRainOverlay({
  active,
  mode,
  canvasRef: externalRef,
}: MonsoonRainOverlayProps) {
  const internalRef = useRef<HTMLCanvasElement | null>(null);
  const canvasRef = externalRef ?? internalRef;

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const softwareGl = isSoftwareWebGL();

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const isDaylight = mode === 'daylight';
    const dropCount = softwareGl ? (isDaylight ? 160 : 120) : isDaylight ? 250 : 210;
    const drops: RainDrop[] = Array.from({ length: dropCount }, () => ({
      x: Math.random() * (width + 320) - 160,
      y: Math.random() * height,
      len: (isDaylight ? 22 : 18) + Math.random() * 26,
      speed: 15 + Math.random() * 14,
      opacity: isDaylight
        ? 0.34 + Math.random() * 0.28
        : 0.2 + Math.random() * 0.24,
      width: (isDaylight ? 1.15 : 0.85) + Math.random() * 0.85,
    }));

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let timeoutId = 0;
    let cancelled = false;

    const strokeBase = isDaylight
      ? 'rgba(30, 64, 115,'
      : 'rgba(148, 210, 245,';

    const drawFrame = () => {
      if (cancelled) return;
      ctx.clearRect(0, 0, width, height);

      const windX = -0.28; // Crisp diagonal Bengal monsoon gust

      for (let i = 0; i < drops.length; i++) {
        const d = drops[i];
        ctx.beginPath();
        ctx.strokeStyle = `${strokeBase}${d.opacity.toFixed(2)})`;
        ctx.lineWidth = d.width;
        ctx.lineCap = 'round';
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + d.len * windX, d.y + d.len);
        ctx.stroke();

        if (!reducedMotion) {
          d.x += d.speed * windX;
          d.y += d.speed;
          if (d.y > height + 40) {
            d.y = -40 - Math.random() * 60;
            d.x = Math.random() * (width + 340);
          }
        }
      }

      if (reducedMotion) return;

      if (softwareGl) {
        timeoutId = window.setTimeout(() => {
          rafId = requestAnimationFrame(drawFrame);
        }, 70);
      } else {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timeoutId);
      window.removeEventListener('resize', handleResize);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [active, mode, canvasRef]);

  if (!active) return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-[5]"
      aria-hidden="true"
      data-testid="monsoon-rain-overlay"
    >
      {/* Cool overcast monsoon atmospheric tint */}
      <div
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          background:
            mode === 'daylight'
              ? 'radial-gradient(circle at 50% 25%, rgba(51, 84, 122, 0.08), rgba(20, 46, 78, 0.16))'
              : 'radial-gradient(circle at 50% 20%, rgba(14, 116, 144, 0.10), rgba(6, 14, 28, 0.24))',
        }}
      />
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
