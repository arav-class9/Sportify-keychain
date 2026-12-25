import { Code2, Save } from 'lucide-react';
import { THEME_LIST } from '../../constants/hardware';
import {
  AnimationStyle,
  DisplayDesignConfig,
  MusicMetadata,
  ProgressBarStyle,
  ThemeId,
} from '../../types/keychain';
import { hexToRgb565Literal } from '../../utils/rgb565';
import { TftPreviewCanvas } from '../TftPreviewCanvas';

interface DesignStudioViewProps {
  design: DisplayDesignConfig;
  metadata: MusicMetadata;
  isConnected: boolean;
  batteryPercent: number;
  showPixelGrid: boolean;
  onSelectTheme: (themeId: ThemeId) => void;
  onUpdateDesign: (patch: Partial<DisplayDesignConfig>) => void;
  onSaveVersion: () => void;
  onOpenFirmware: () => void;
  onTogglePixelGrid: (value: boolean) => void;
}

const PROGRESS_STYLES: { id: ProgressBarStyle; label: string }[] = [
  { id: 'rounded', label: 'Rounded' },
  { id: 'bar', label: 'Solid Bar' },
  { id: 'segmented', label: 'Segmented' },
  { id: 'wave', label: 'Wave Dots' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'glow', label: 'Glow Frame' },
];

const ANIMATION_STYLES: { id: AnimationStyle; label: string }[] = [
  { id: 'bars', label: 'Spectrum Bars' },
  { id: 'pulse-ring', label: 'Pulse Ring' },
  { id: 'marquee', label: 'Wave Ribbon' },
  { id: 'particles', label: 'Orbit Particles' },
  { id: 'none', label: 'Static Disc' },
];

export function DesignStudioView({
  design,
  metadata,
  isConnected,
  batteryPercent,
  showPixelGrid,
  onSelectTheme,
  onUpdateDesign,
  onSaveVersion,
  onOpenFirmware,
  onTogglePixelGrid,
}: DesignStudioViewProps) {
  const colorFields: { key: keyof DisplayDesignConfig; label: string }[] = [
    { key: 'backgroundColor', label: 'Background' },
    { key: 'surfaceColor', label: 'Visualizer Card' },
    { key: 'textColor', label: 'Primary Text' },
    { key: 'secondaryTextColor', label: 'Secondary Text' },
    { key: 'accentColor', label: 'Accent' },
    { key: 'progressBarColor', label: 'Progress Fill' },
    { key: 'progressTrackColor', label: 'Progress Track' },
  ];

  const indicatorToggles: { key: keyof DisplayDesignConfig; label: string }[] = [
    { key: 'showAlbum', label: 'Album Name' },
    { key: 'showBattery', label: 'Battery Icon' },
    { key: 'showBluetooth', label: 'Bluetooth Icon' },
    { key: 'showClock', label: 'Clock (HH:MM)' },
    { key: 'showPlaybackIcons', label: 'Playback Icons' },
    { key: 'showTimeLabels', label: 'Time Labels' },
    { key: 'showBorderFrame', label: 'Outer Border' },
    { key: 'cornerAccent', label: 'Corner Brackets' },
  ];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left Editor Column */}
      <div className="xl:col-span-7 space-y-6">
        {/* Theme Presets */}
        <section className="border border-white/10 rounded-xl bg-[#0B0B0D] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Theme Presets</h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Every selection immediately regenerates the matching ESP32-C3 .ino sketch.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={onSaveVersion}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-white/15 text-zinc-200 hover:bg-white/5 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                Save Snapshot
              </button>
              <button
                onClick={onOpenFirmware}
                className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1ED760] text-black hover:bg-[#16c957] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Code2 className="w-3.5 h-3.5" />
                View Firmware
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {THEME_LIST.map((preset) => {
              const active = design.themeId === preset.themeId;
              return (
                <button
                  key={preset.themeId}
                  onClick={() => onSelectTheme(preset.themeId)}
                  className={`text-left p-3 rounded-lg border transition-colors ${
                    active
                      ? 'border-[#1ED760] bg-[#1ED760]/10 text-white'
                      : 'border-white/10 bg-black text-zinc-300 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-2">
                    <span
                      className="w-3.5 h-3.5 rounded-sm border border-white/15"
                      style={{ backgroundColor: preset.backgroundColor }}
                    />
                    <span
                      className="w-3.5 h-3.5 rounded-sm border border-white/15"
                      style={{ backgroundColor: preset.accentColor }}
                    />
                    <span
                      className="w-3.5 h-3.5 rounded-sm border border-white/15"
                      style={{ backgroundColor: preset.progressBarColor }}
                    />
                  </div>
                  <p className="text-xs font-medium truncate">{preset.themeName}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Color Palette (RGB565 Synced) */}
        <section className="border border-white/10 rounded-xl bg-[#0B0B0D] p-6 space-y-4">
          <h2 className="text-sm font-semibold text-white">Colors (RGB565 Hardware Palette)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {colorFields.map(({ key, label }) => {
              const value = String(design[key]);
              return (
                <label
                  key={key}
                  className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-black border border-white/10 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-zinc-200">{label}</p>
                    <p className="text-[11px] font-mono text-zinc-500 tabular-nums">
                      {value.toUpperCase()} · {hexToRgb565Literal(value)}
                    </p>
                  </div>
                  <input
                    type="color"
                    value={value}
                    onChange={(e) =>
                      onUpdateDesign({
                        themeId: 'custom',
                        themeName: 'Custom Theme',
                        [key]: e.target.value,
                      })
                    }
                    className="w-8 h-8 rounded bg-transparent border-0 cursor-pointer shrink-0"
                  />
                </label>
              );
            })}
          </div>
        </section>

        {/* Typography & Positions */}
        <section className="border border-white/10 rounded-xl bg-[#0B0B0D] p-6 space-y-5">
          <h2 className="text-sm font-semibold text-white">Positions, Typography &amp; Spacing</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <label className="space-y-1.5">
              <div className="flex justify-between text-xs text-zinc-400">
                <span>Song title Y position</span>
                <span className="font-mono tabular-nums text-zinc-200">{design.titleY}px</span>
              </div>
              <input
                type="range"
                min={110}
                max={200}
                value={design.titleY}
                onChange={(e) => {
                  const ty = Number(e.target.value);
                  onUpdateDesign({
                    themeId: 'custom',
                    themeName: 'Custom Theme',
                    titleY: ty,
                    artistY: Math.max(design.artistY, ty + 24),
                  });
                }}
                className="w-full accent-[#1ED760]"
              />
            </label>

            <label className="space-y-1.5">
              <div className="flex justify-between text-xs text-zinc-400">
                <span>Artist Y position</span>
                <span className="font-mono tabular-nums text-zinc-200">{design.artistY}px</span>
              </div>
              <input
                type="range"
                min={136}
                max={226}
                value={design.artistY}
                onChange={(e) =>
                  onUpdateDesign({
                    themeId: 'custom',
                    themeName: 'Custom Theme',
                    artistY: Number(e.target.value),
                  })
                }
                className="w-full accent-[#1ED760]"
              />
            </label>

            <label className="space-y-1.5">
              <div className="flex justify-between text-xs text-zinc-400">
                <span>Horizontal padding</span>
                <span className="font-mono tabular-nums text-zinc-200">{design.paddingX}px</span>
              </div>
              <input
                type="range"
                min={10}
                max={32}
                value={design.paddingX}
                onChange={(e) =>
                  onUpdateDesign({
                    themeId: 'custom',
                    themeName: 'Custom Theme',
                    paddingX: Number(e.target.value),
                  })
                }
                className="w-full accent-[#1ED760]"
              />
            </label>

            <label className="space-y-1.5">
              <div className="flex justify-between text-xs text-zinc-400">
                <span>Layout spacing</span>
                <span className="font-mono tabular-nums text-zinc-200">{design.layoutSpacing}px</span>
              </div>
              <input
                type="range"
                min={6}
                max={24}
                value={design.layoutSpacing}
                onChange={(e) =>
                  onUpdateDesign({
                    themeId: 'custom',
                    themeName: 'Custom Theme',
                    layoutSpacing: Number(e.target.value),
                  })
                }
                className="w-full accent-[#1ED760]"
              />
            </label>

            <div className="space-y-1.5">
              <span className="text-xs text-zinc-400 block">Title font size (Adafruit_GFX)</span>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-black rounded-lg border border-white/10">
                {([2, 3] as const).map((sz) => (
                  <button
                    key={sz}
                    onClick={() =>
                      onUpdateDesign({ themeId: 'custom', themeName: 'Custom Theme', titleFontSize: sz })
                    }
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                      design.titleFontSize === sz ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Size {sz}×
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs text-zinc-400 block">Artist font size</span>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-black rounded-lg border border-white/10">
                {([1, 2] as const).map((sz) => (
                  <button
                    key={sz}
                    onClick={() =>
                      onUpdateDesign({ themeId: 'custom', themeName: 'Custom Theme', artistFontSize: sz })
                    }
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                      design.artistFontSize === sz ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Size {sz}×
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs text-zinc-400 block">Title alignment</span>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-black rounded-lg border border-white/10">
                {(['left', 'center'] as const).map((align) => (
                  <button
                    key={align}
                    onClick={() =>
                      onUpdateDesign({ themeId: 'custom', themeName: 'Custom Theme', titleAlign: align })
                    }
                    className={`py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                      design.titleAlign === align ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {align}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs text-zinc-400 block">Artist alignment</span>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-black rounded-lg border border-white/10">
                {(['left', 'center'] as const).map((align) => (
                  <button
                    key={align}
                    onClick={() =>
                      onUpdateDesign({ themeId: 'custom', themeName: 'Custom Theme', artistAlign: align })
                    }
                    className={`py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                      design.artistAlign === align ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {align}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Progress Bar & Visualizer */}
        <section className="border border-white/10 rounded-xl bg-[#0B0B0D] p-6 space-y-5">
          <h2 className="text-sm font-semibold text-white">Progress Bar &amp; Music Animation</h2>

          <div className="space-y-2">
            <span className="text-xs text-zinc-400 block">Progress bar style</span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PROGRESS_STYLES.map((st) => (
                <button
                  key={st.id}
                  onClick={() =>
                    onUpdateDesign({
                      themeId: 'custom',
                      themeName: 'Custom Theme',
                      progressBarStyle: st.id,
                    })
                  }
                  className={`py-2 px-3 text-xs font-medium rounded-lg border transition-colors ${
                    design.progressBarStyle === st.id
                      ? 'border-[#1ED760] bg-[#1ED760]/10 text-white'
                      : 'border-white/10 bg-black text-zinc-400 hover:text-white'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <label className="space-y-1.5">
              <div className="flex justify-between text-xs text-zinc-400">
                <span>Progress bar Y</span>
                <span className="font-mono tabular-nums text-zinc-200">{design.progressBarY}px</span>
              </div>
              <input
                type="range"
                min={218}
                max={254}
                value={design.progressBarY}
                onChange={(e) =>
                  onUpdateDesign({
                    themeId: 'custom',
                    themeName: 'Custom Theme',
                    progressBarY: Number(e.target.value),
                  })
                }
                className="w-full accent-[#1ED760]"
              />
            </label>

            <label className="space-y-1.5">
              <div className="flex justify-between text-xs text-zinc-400">
                <span>Progress bar height</span>
                <span className="font-mono tabular-nums text-zinc-200">{design.progressBarHeight}px</span>
              </div>
              <input
                type="range"
                min={2}
                max={14}
                value={design.progressBarHeight}
                onChange={(e) =>
                  onUpdateDesign({
                    themeId: 'custom',
                    themeName: 'Custom Theme',
                    progressBarHeight: Number(e.target.value),
                  })
                }
                className="w-full accent-[#1ED760]"
              />
            </label>
          </div>

          <div className="space-y-2">
            <span className="text-xs text-zinc-400 block">Visualizer animation</span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ANIMATION_STYLES.map((anim) => (
                <button
                  key={anim.id}
                  onClick={() =>
                    onUpdateDesign({
                      themeId: 'custom',
                      themeName: 'Custom Theme',
                      animationStyle: anim.id,
                    })
                  }
                  className={`py-2 px-3 text-xs font-medium rounded-lg border transition-colors ${
                    design.animationStyle === anim.id
                      ? 'border-[#1ED760] bg-[#1ED760]/10 text-white'
                      : 'border-white/10 bg-black text-zinc-400 hover:text-white'
                  }`}
                >
                  {anim.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Indicators & Chrome */}
        <section className="border border-white/10 rounded-xl bg-[#0B0B0D] p-6 space-y-4">
          <h2 className="text-sm font-semibold text-white">Display Indicators &amp; Frame</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {indicatorToggles.map(({ key, label }) => {
              const checked = Boolean(design[key]);
              return (
                <button
                  key={key}
                  onClick={() =>
                    onUpdateDesign({
                      themeId: 'custom',
                      themeName: 'Custom Theme',
                      [key]: !checked,
                    })
                  }
                  className={`py-2.5 px-3 text-xs font-medium rounded-lg border text-left transition-colors ${
                    checked
                      ? 'border-[#1ED760]/60 bg-[#1ED760]/10 text-white'
                      : 'border-white/10 bg-black text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Right Sticky Real-Time 240x320 TFT Preview */}
      <aside className="xl:col-span-5 xl:sticky xl:top-20 border border-white/10 rounded-xl bg-[#0B0B0D] p-6 flex flex-col items-center space-y-5">
        <div className="w-full flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-white">Real-Time ST7789 Preview</p>
            <p className="text-xs text-zinc-500">Theme: {design.themeName}</p>
          </div>
          <label className="flex items-center gap-2 text-xs text-zinc-400 cursor-pointer">
            <input
              type="checkbox"
              checked={showPixelGrid}
              onChange={(e) => onTogglePixelGrid(e.target.checked)}
              className="accent-[#1ED760]"
            />
            Grid
          </label>
        </div>

        <TftPreviewCanvas
          design={design}
          metadata={metadata}
          isConnected={isConnected}
          batteryPercent={batteryPercent}
          showPixelGrid={showPixelGrid}
          scale={1.15}
        />

        <div className="w-full pt-4 border-t border-white/10 space-y-2 text-xs text-zinc-400">
          <div className="flex justify-between font-mono tabular-nums">
            <span>Resolution</span>
            <span className="text-zinc-200">240 × 320 px</span>
          </div>
          <div className="flex justify-between font-mono tabular-nums">
            <span>SPI Pins</span>
            <span className="text-zinc-200">5, -1, 6, 7 · DC 3 · RST 4</span>
          </div>
          <div className="flex justify-between font-mono tabular-nums">
            <span>Driver</span>
            <span className="text-zinc-200">Adafruit_ST7789</span>
          </div>
        </div>
      </aside>
    </div>
  );
}
