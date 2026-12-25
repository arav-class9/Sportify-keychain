import { useEffect, useRef } from 'react';
import { BLE_CONFIG, HARDWARE_CONFIG } from '../constants/hardware';
import { DisplayDesignConfig, MusicMetadata } from '../types/keychain';
import { quantizeHexToRgb565 } from '../utils/rgb565';

interface TftPreviewCanvasProps {
  design: DisplayDesignConfig;
  metadata: MusicMetadata;
  isConnected: boolean;
  batteryPercent?: number;
  showPixelGrid?: boolean;
  scale?: number;
}

function formatClockTime(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatMmSs(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function fitMonoText(text: string, fontSize: number, maxWidthPx: number): string {
  const charW = 6 * fontSize;
  const maxChars = Math.max(4, Math.floor(maxWidthPx / charW));
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 3)}...`;
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function TftPreviewCanvas({
  design,
  metadata,
  isConnected,
  batteryPercent = 88,
  showPixelGrid = false,
  scale = 1.05,
}: TftPreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const W = HARDWARE_CONFIG.width;
    const H = HARDWARE_CONFIG.height;

    const cBg = quantizeHexToRgb565(design.backgroundColor);
    const cSurface = quantizeHexToRgb565(design.surfaceColor);
    const cText = quantizeHexToRgb565(design.textColor);
    const cSec = quantizeHexToRgb565(design.secondaryTextColor);
    const cAccent = quantizeHexToRgb565(design.accentColor);
    const cFill = quantizeHexToRgb565(design.progressBarColor);
    const cTrack = quantizeHexToRgb565(design.progressTrackColor);
    const cRed = quantizeHexToRgb565('#FF3B30');

    const padX = Math.max(8, Math.min(36, Math.round(design.paddingX)));
    const spacing = Math.max(6, Math.min(28, Math.round(design.layoutSpacing)));
    const titleY = Math.max(96, Math.min(240, Math.round(design.titleY)));
    const artistY = Math.max(titleY + 18, Math.min(265, Math.round(design.artistY)));
    const progressY = Math.max(200, Math.min(280, Math.round(design.progressBarY)));
    const progressH = Math.max(2, Math.min(14, Math.round(design.progressBarHeight)));
    const animY = Math.max(52, Math.min(130, Math.round(design.animationY)));

    let rafId = 0;

    const renderFrame = (tick: number) => {
      // Background fill
      ctx.fillStyle = cBg;
      ctx.fillRect(0, 0, W, H);

      // Chrome border / corner accents matching esp32Firmware.ts drawChromeFrame()
      if (design.showBorderFrame) {
        ctx.strokeStyle = cAccent;
        ctx.lineWidth = 1;
        drawRoundRect(ctx, 4.5, 4.5, W - 9, H - 9, 12);
        ctx.stroke();
      }
      if (design.cornerAccent) {
        const len = 14;
        ctx.strokeStyle = cAccent;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        // Top-left
        ctx.moveTo(8, 8 + len); ctx.lineTo(8, 8); ctx.lineTo(8 + len, 8);
        // Top-right
        ctx.moveTo(W - 8 - len, 8); ctx.lineTo(W - 8, 8); ctx.lineTo(W - 8, 8 + len);
        // Bottom-left
        ctx.moveTo(8, H - 8 - len); ctx.lineTo(8, H - 8); ctx.lineTo(8 + len, H - 8);
        // Bottom-right
        ctx.moveTo(W - 8 - len, H - 8); ctx.lineTo(W - 8, H - 8); ctx.lineTo(W - 8, H - 8 - len);
        ctx.stroke();
      }

      // Status bar (mirrors drawStatusBar)
      if (design.showBluetooth) {
        ctx.strokeStyle = isConnected ? cAccent : cSec;
        ctx.lineWidth = 1.2;
        const bx = padX + 4;
        const by = 14;
        ctx.beginPath();
        ctx.moveTo(bx + 3, by);
        ctx.lineTo(bx + 3, by + 12);
        ctx.moveTo(bx + 3, by);
        ctx.lineTo(bx + 7, by + 3);
        ctx.lineTo(bx, by + 8);
        ctx.moveTo(bx + 3, by + 12);
        ctx.lineTo(bx + 7, by + 9);
        ctx.lineTo(bx, by + 4);
        ctx.stroke();
      }

      if (design.showClock) {
        ctx.fillStyle = cSec;
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(formatClockTime(), W / 2, 16);
      }

      if (design.showBattery) {
        const x = W - padX - 24;
        const y = 15;
        ctx.strokeStyle = cSec;
        ctx.lineWidth = 1;
        drawRoundRect(ctx, x + 0.5, y + 0.5, 21, 10, 2);
        ctx.stroke();
        ctx.fillStyle = cSec;
        ctx.fillRect(x + 22, y + 3, 2, 5);
        const fillW = Math.round((18 * batteryPercent) / 100);
        ctx.fillStyle = batteryPercent > 20 ? cAccent : cRed;
        ctx.fillRect(x + 2, y + 2, fillW, 7);
      }

      ctx.fillStyle = cTrack;
      ctx.fillRect(padX, 34, W - padX * 2, 1);

      // Visualizer card (mirrors drawAnimationFrame)
      const boxX = padX;
      const boxY = animY - 38;
      const boxW = W - padX * 2;
      const boxH = 76;
      ctx.fillStyle = cSurface;
      drawRoundRect(ctx, boxX, boxY, boxW, boxH, 10);
      ctx.fill();

      const hasData = Boolean(metadata.title.trim() || metadata.artist.trim());

      if (design.animationStyle === 'none') {
        ctx.strokeStyle = cSec;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(W / 2, animY, 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = cAccent;
        ctx.beginPath();
        ctx.arc(W / 2, animY, 6, 0, Math.PI * 2);
        ctx.stroke();
      } else if (!metadata.playing || !hasData) {
        ctx.fillStyle = cTrack;
        ctx.fillRect(W / 2 - 42, animY, 84, 1.5);
        ctx.fillStyle = cAccent;
        ctx.beginPath();
        ctx.arc(W / 2, animY, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (design.animationStyle === 'bars') {
        const numBars = 12;
        const barW = 8;
        const gap = 5;
        const startX = Math.floor((W - (numBars * barW + (numBars - 1) * gap)) / 2);
        for (let i = 0; i < numBars; i++) {
          const phase = tick * 0.25 + i * 0.65;
          const h = 10 + Math.floor(Math.abs(Math.sin(phase)) * 42);
          const x = startX + i * (barW + gap);
          const y = animY + 26 - h;
          ctx.fillStyle = i % 3 === 0 ? cText : cAccent;
          drawRoundRect(ctx, x, y, barW, h, 3);
          ctx.fill();
        }
      } else if (design.animationStyle === 'pulse-ring') {
        const rOuter = 18 + Math.abs(Math.sin(tick * 0.2)) * 12;
        ctx.strokeStyle = cAccent;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(W / 2, animY, rOuter, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = cSec;
        ctx.beginPath();
        ctx.arc(W / 2, animY, 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = cAccent;
        ctx.beginPath();
        ctx.arc(W / 2, animY, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (design.animationStyle === 'marquee') {
        for (let x = 0; x < boxW - 24; x += 6) {
          const v = Math.sin(x * 0.09 + tick * 0.28);
          const y = animY + v * 18;
          ctx.fillStyle = cAccent;
          ctx.beginPath();
          ctx.arc(boxX + 12 + x, y, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        for (let i = 0; i < 10; i++) {
          const angle = tick * 0.14 + i * 0.628;
          const px = W / 2 + Math.cos(angle) * (24 + (i % 3) * 14);
          const py = animY + Math.sin(angle) * 20;
          ctx.fillStyle = i % 2 === 0 ? cAccent : cText;
          ctx.beginPath();
          ctx.arc(px, py, (i % 3) + 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Track metadata (mirrors drawTrackMetadata)
      const usableW = W - padX * 2;
      const titleText = hasData
        ? metadata.title || 'Untitled'
        : isConnected
          ? 'Waiting for music'
          : 'Ready to pair';
      const artistText = hasData
        ? metadata.artist || 'Unknown artist'
        : isConnected
          ? 'Open Spotify on Android'
          : BLE_CONFIG.deviceName;

      const titlePx = design.titleFontSize === 3 ? 18 : 13;
      const titleClipped = fitMonoText(titleText, design.titleFontSize, usableW);
      ctx.fillStyle = cText;
      ctx.font = `700 ${titlePx}px "JetBrains Mono", monospace`;
      ctx.textBaseline = 'top';
      if (design.titleAlign === 'center') {
        ctx.textAlign = 'center';
        ctx.fillText(titleClipped, W / 2, titleY);
      } else {
        ctx.textAlign = 'left';
        ctx.fillText(titleClipped, padX, titleY);
      }

      const artistPx = design.artistFontSize === 2 ? 12 : 9.5;
      const artistClipped = fitMonoText(artistText, design.artistFontSize, usableW);
      ctx.fillStyle = cSec;
      ctx.font = `500 ${artistPx}px "JetBrains Mono", monospace`;
      if (design.artistAlign === 'center') {
        ctx.textAlign = 'center';
        ctx.fillText(artistClipped, W / 2, artistY);
      } else {
        ctx.textAlign = 'left';
        ctx.fillText(artistClipped, padX, artistY);
      }

      if (hasData && design.showAlbum && metadata.album.trim()) {
        const albumY = artistY + 8 * design.artistFontSize + Math.floor(spacing / 2) + 4;
        if (albumY < progressY - 12) {
          const albumClipped = fitMonoText(metadata.album, 1, usableW);
          ctx.fillStyle = cSec;
          ctx.globalAlpha = 0.78;
          ctx.font = '400 8.5px "JetBrains Mono", monospace';
          ctx.fillText(albumClipped, design.artistAlign === 'center' ? W / 2 : padX, albumY);
          ctx.globalAlpha = 1;
        }
      }

      // Progress bar (mirrors drawProgressBar)
      const barW = W - padX * 2;
      const ratio = metadata.duration > 0 ? Math.min(1, Math.max(0, metadata.position / metadata.duration)) : 0;
      const fillW = Math.round(barW * ratio);

      if (design.progressBarStyle === 'rounded') {
        ctx.fillStyle = cTrack;
        drawRoundRect(ctx, padX, progressY, barW, progressH, progressH / 2);
        ctx.fill();
        if (fillW > 0) {
          ctx.fillStyle = cFill;
          drawRoundRect(ctx, padX, progressY, Math.max(fillW, progressH), progressH, progressH / 2);
          ctx.fill();
        }
      } else if (design.progressBarStyle === 'bar') {
        ctx.fillStyle = cTrack;
        ctx.fillRect(padX, progressY, barW, progressH);
        if (fillW > 0) {
          ctx.fillStyle = cFill;
          ctx.fillRect(padX, progressY, fillW, progressH);
        }
      } else if (design.progressBarStyle === 'segmented') {
        const segments = 16;
        const segGap = 3;
        const segW = Math.floor((barW - (segments - 1) * segGap) / segments);
        const filledSegs = Math.floor(segments * ratio);
        for (let i = 0; i < segments; i++) {
          ctx.fillStyle = i < filledSegs ? cFill : cTrack;
          ctx.fillRect(padX + i * (segW + segGap), progressY, segW, progressH);
        }
      } else if (design.progressBarStyle === 'wave') {
        ctx.fillStyle = cTrack;
        drawRoundRect(ctx, padX, progressY + progressH / 2 - 1, barW, 2, 1);
        ctx.fill();
        ctx.fillStyle = cFill;
        for (let x = 0; x < fillW; x += 4) {
          const wy = progressY + progressH / 2 + Math.sin(x * 0.2 + tick * 0.3) * (progressH / 2);
          ctx.beginPath();
          ctx.arc(padX + x, wy, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (design.progressBarStyle === 'minimal') {
        const midY = progressY + progressH / 2;
        ctx.fillStyle = cTrack;
        ctx.fillRect(padX, midY, barW, 1.5);
        if (fillW > 0) {
          ctx.fillStyle = cFill;
          ctx.fillRect(padX, midY, fillW, 1.5);
        }
        ctx.fillStyle = cText;
        ctx.beginPath();
        ctx.arc(padX + fillW, midY + 0.5, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = cAccent;
        ctx.lineWidth = 1;
        drawRoundRect(ctx, padX - 1, progressY - 1, barW + 2, progressH + 2, progressH / 2 + 1);
        ctx.stroke();
        ctx.fillStyle = cTrack;
        drawRoundRect(ctx, padX, progressY, barW, progressH, progressH / 2);
        ctx.fill();
        if (fillW > 0) {
          ctx.fillStyle = cFill;
          drawRoundRect(ctx, padX, progressY, Math.max(fillW, progressH), progressH, progressH / 2);
          ctx.fill();
        }
      }

      if (design.showTimeLabels) {
        const ty = progressY + progressH + 8;
        ctx.fillStyle = cSec;
        ctx.font = '500 8.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(formatMmSs(metadata.position), padX, ty);
        ctx.textAlign = 'right';
        ctx.fillText(formatMmSs(metadata.duration), padX + barW, ty);
      }

      // Playback controls (mirrors drawPlaybackControls)
      if (design.showPlaybackIcons) {
        const cy = 290;
        const cx = W / 2;

        // Previous
        ctx.fillStyle = cSec;
        ctx.beginPath();
        ctx.moveTo(cx - 44, cy);
        ctx.lineTo(cx - 32, cy - 8);
        ctx.lineTo(cx - 32, cy + 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(cx - 47, cy - 8, 3, 16);

        // Center circle
        ctx.fillStyle = cAccent;
        ctx.beginPath();
        ctx.arc(cx, cy, 16, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = cBg;
        if (metadata.playing && hasData) {
          ctx.fillRect(cx - 5, cy - 6, 4, 12);
          ctx.fillRect(cx + 2, cy - 6, 4, 12);
        } else {
          ctx.beginPath();
          ctx.moveTo(cx - 4, cy - 7);
          ctx.lineTo(cx - 4, cy + 7);
          ctx.lineTo(cx + 7, cy);
          ctx.closePath();
          ctx.fill();
        }

        // Next
        ctx.fillStyle = cSec;
        ctx.beginPath();
        ctx.moveTo(cx + 44, cy);
        ctx.lineTo(cx + 32, cy - 8);
        ctx.lineTo(cx + 32, cy + 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(cx + 44, cy - 8, 3, 16);
      }

      // Brightness dimming simulation
      if (design.brightnessPercent < 100) {
        const alpha = (100 - design.brightnessPercent) / 100 * 0.72;
        ctx.fillStyle = `rgba(0, 0, 0, ${alpha.toFixed(2)})`;
        ctx.fillRect(0, 0, W, H);
      }

      // Optional ST7789 pixel pitch grid overlay
      if (showPixelGrid) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
        for (let x = 0; x < W; x += 20) ctx.fillRect(x, 0, 1, H);
        for (let y = 0; y < H; y += 20) ctx.fillRect(0, y, W, 1);
      }
    };

    const animate = () => {
      frameRef.current += 0.35;
      renderFrame(frameRef.current);
      if (metadata.playing && design.animationStyle !== 'none' && !prefersReducedMotion) {
        rafId = window.requestAnimationFrame(animate);
      }
    };

    renderFrame(frameRef.current);
    if (metadata.playing && design.animationStyle !== 'none' && !prefersReducedMotion) {
      rafId = window.requestAnimationFrame(animate);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [design, metadata, isConnected, batteryPercent, showPixelGrid]);

  const widthPx = Math.round(HARDWARE_CONFIG.width * scale);
  const heightPx = Math.round(HARDWARE_CONFIG.height * scale);

  return (
    <div className="flex flex-col items-center select-none">
      {/* Physical keychain lanyard ring loop */}
      <div className="w-10 h-5 border-2 border-b-0 border-zinc-700 rounded-t-full mb-[-2px] bg-black" />
      {/* Matte dark anodized ST7789 Mini enclosure bezel */}
      <div className="relative p-3 rounded-[22px] bg-[#141418] border border-white/15 shadow-2xl shadow-black/80">
        <div className="overflow-hidden rounded-[8px] border border-white/10 bg-black">
          <canvas
            ref={canvasRef}
            width={HARDWARE_CONFIG.width}
            height={HARDWARE_CONFIG.height}
            style={{ width: `${widthPx}px`, height: `${heightPx}px` }}
            className="block"
            aria-label="Live 240 by 320 ST7789 TFT display preview"
          />
        </div>
        <div className="mt-2.5 flex items-center justify-between text-[11px] font-mono text-zinc-500 tabular-nums px-0.5">
          <span>ST7789 · 240×320</span>
          <span>RGB565</span>
        </div>
      </div>
    </div>
  );
}
