import type { CongestionStatus, VisualMode } from '../types/simulation';

export interface Snapshot4KOptions {
  mapContainer: HTMLElement;
  rainCanvas?: HTMLCanvasElement | null;
  bstTime: string;
  dayShort: string;
  presetLabel: string;
  mode: VisualMode;
  congestionStatus: CongestionStatus;
  telemetrySummary: string;
  activeLayersSummary: string;
  coordinatesLabel: string;
}

/**
 * Composites the live MapLibre 3D WebGL canvas + deck.gl WebGL overlay canvas + optional rain layer
 * into a crisp 3840×2160 (4K UHD) architectural titled PNG frame and triggers download.
 */
export async function capture4KArchitecturalSnapshot(
  options: Snapshot4KOptions
): Promise<{ width: number; height: number; filename: string }> {
  const {
    mapContainer,
    rainCanvas,
    bstTime,
    dayShort,
    presetLabel,
    mode,
    congestionStatus,
    telemetrySummary,
    activeLayersSummary,
    coordinatesLabel,
  } = options;

  // Target 4K UHD resolution (3840x2160)
  const outWidth = 3840;
  const outHeight = 2160;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outWidth;
  outCanvas.height = outHeight;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D compositing context for 4K snapshot.');
  }

  const isDaylight = mode === 'daylight';
  ctx.fillStyle = isDaylight ? '#F1F5F9' : mode === 'blueprint' ? '#0F172A' : '#080A0F';
  ctx.fillRect(0, 0, outWidth, outHeight);

  // Gather all live canvases inside the map container (MapLibre base WebGL + deck.gl overlay WebGL)
  const canvases = Array.from(mapContainer.querySelectorAll('canvas'));

  for (const srcCanvas of canvases) {
    if (srcCanvas.width === 0 || srcCanvas.height === 0) continue;

    // Cover-fit source canvas cleanly into 16:9 4K frame
    const srcAspect = srcCanvas.width / srcCanvas.height;
    const dstAspect = outWidth / outHeight;

    let drawW = outWidth;
    let drawH = outHeight;
    let drawX = 0;
    let drawY = 0;

    if (srcAspect > dstAspect) {
      drawH = outHeight;
      drawW = outHeight * srcAspect;
      drawX = (outWidth - drawW) / 2;
    } else {
      drawW = outWidth;
      drawH = outWidth / srcAspect;
      drawY = (outHeight - drawH) / 2;
    }

    try {
      ctx.drawImage(srcCanvas, drawX, drawY, drawW, drawH);
    } catch {
      // Ignore any detached canvas
    }
  }

  // Composite monsoon rain canvas if active
  if (rainCanvas && rainCanvas.width > 0 && rainCanvas.height > 0) {
    try {
      ctx.drawImage(rainCanvas, 0, 0, outWidth, outHeight);
    } catch {
      // Ignore rain canvas errors
    }
  }

  // Subtle architectural edge vignette for contrast behind frame title
  const topGrad = ctx.createLinearGradient(0, 0, 0, 340);
  if (isDaylight) {
    topGrad.addColorStop(0, 'rgba(248, 250, 252, 0.72)');
    topGrad.addColorStop(1, 'rgba(248, 250, 252, 0)');
  } else {
    topGrad.addColorStop(0, 'rgba(8, 10, 15, 0.76)');
    topGrad.addColorStop(1, 'rgba(8, 10, 15, 0)');
  }
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, outWidth, 340);

  const botGrad = ctx.createLinearGradient(0, outHeight - 300, 0, outHeight);
  if (isDaylight) {
    botGrad.addColorStop(0, 'rgba(248, 250, 252, 0)');
    botGrad.addColorStop(1, 'rgba(248, 250, 252, 0.78)');
  } else {
    botGrad.addColorStop(0, 'rgba(8, 10, 15, 0)');
    botGrad.addColorStop(1, 'rgba(8, 10, 15, 0.82)');
  }
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, outHeight - 300, outWidth, 300);

  // Crisp architectural outer hairline frame (inset 56px)
  const inset = 56;
  const borderCol = isDaylight ? 'rgba(15, 23, 42, 0.22)' : 'rgba(241, 245, 249, 0.20)';
  const accentCol = isDaylight ? '#0284C7' : '#38BDF8';
  const primaryInk = isDaylight ? '#0F172A' : '#F1F5F9';
  const secondaryInk = isDaylight ? '#475569' : '#94A3B8';

  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 2;
  ctx.strokeRect(inset, inset, outWidth - inset * 2, outHeight - inset * 2);

  // Corner CAD registration ticks
  const tickLen = 28;
  ctx.strokeStyle = accentCol;
  ctx.lineWidth = 4;
  const corners = [
    [inset, inset, 1, 1],
    [outWidth - inset, inset, -1, 1],
    [inset, outHeight - inset, 1, -1],
    [outWidth - inset, outHeight - inset, -1, -1],
  ] as const;
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * tickLen);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * tickLen, cy);
    ctx.stroke();
  }

  // Top-left title lockup
  ctx.textBaseline = 'top';
  ctx.fillStyle = primaryInk;
  ctx.font = '600 50px "JetBrains Mono", Inter, -apple-system, sans-serif';
  ctx.fillText('NOKSHA · BANGLADESH', inset + 48, inset + 42);

  ctx.fillStyle = secondaryInk;
  ctx.font = '500 26px Inter, -apple-system, sans-serif';
  ctx.fillText(
    `${presetLabel}  ·  ${activeLayersSummary}`,
    inset + 48,
    inset + 108
  );

  // Top-right live day + BST clock & congestion stamp
  ctx.textAlign = 'right';
  ctx.fillStyle = primaryInk;
  ctx.font = '600 44px "JetBrains Mono", monospace';
  ctx.fillText(`${dayShort}  ·  ${bstTime}`, outWidth - inset - 48, inset + 44);

  const statusColor =
    congestionStatus === 'GRIDLOCK'
      ? isDaylight
        ? '#DC2626'
        : '#EF4444'
      : congestionStatus === 'HEAVY'
      ? isDaylight
        ? '#D97706'
        : '#F59E0B'
      : isDaylight
      ? '#0284C7'
      : '#22D3EE';

  ctx.fillStyle = statusColor;
  ctx.font = '600 25px "JetBrains Mono", monospace';
  ctx.fillText(`DHAKA FLOW · ${congestionStatus}`, outWidth - inset - 48, inset + 106);

  // Bottom architectural metadata strip
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = secondaryInk;
  ctx.font = '500 24px "JetBrains Mono", monospace';
  ctx.fillText(telemetrySummary, inset + 48, outHeight - inset - 40);

  ctx.textAlign = 'right';
  ctx.fillText(
    `${coordinatesLabel}  ·  NOKSHA NATIONAL TRANSPORT TWIN`,
    outWidth - inset - 48,
    outHeight - inset - 40
  );

  const safeTime = `${dayShort}-${bstTime}`.replace(/[^0-9A-Za-z]+/g, '-');
  const filename = `Noksha-Bangladesh-${safeTime}-4K.png`;

  const blob = await new Promise<Blob | null>((resolve) =>
    outCanvas.toBlob((b) => resolve(b), 'image/png', 1.0)
  );

  if (blob) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  return { width: outWidth, height: outHeight, filename };
}
