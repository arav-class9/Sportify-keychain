import { ArrowRight, Bluetooth, Code2, Cpu, Music, Palette, ShieldCheck } from 'lucide-react';
import { BLE_CONFIG, HARDWARE_CONFIG } from '../../constants/hardware';
import {
  AppView,
  BleDeviceState,
  DisplayDesignConfig,
  FirmwareVersion,
  MusicMetadata,
  ValidationReport,
} from '../../types/keychain';
import { TftPreviewCanvas } from '../TftPreviewCanvas';

interface HomeViewProps {
  design: DisplayDesignConfig;
  metadata: MusicMetadata;
  bleState: BleDeviceState;
  validation: ValidationReport;
  backupVersion: FirmwareVersion | null;
  batteryPercent: number;
  showPixelGrid: boolean;
  onNavigate: (view: AppView) => void;
  onConnect: () => void;
  onDisconnect: () => void;
}

export function HomeView({
  design,
  metadata,
  bleState,
  validation,
  backupVersion,
  batteryPercent,
  showPixelGrid,
  onNavigate,
  onConnect,
  onDisconnect,
}: HomeViewProps) {
  const isConnected = bleState.status === 'connected';
  const hasMetadata = Boolean(metadata.title.trim() || metadata.artist.trim());

  const statusLabel: Record<BleDeviceState['status'], string> = {
    disconnected: 'Disconnected',
    scanning: 'Scanning',
    connecting: 'Connecting',
    discovering: 'Verifying UUIDs',
    connected: 'Connected',
    reconnecting: 'Reconnecting',
    error: 'Connection Error',
  };

  return (
    <div className="space-y-8">
      {/* Main 2-column balanced focal split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-stretch">
        <section className="xl:col-span-7 flex flex-col justify-between border border-white/10 rounded-xl bg-[#0B0B0D] p-7">
          <div className="space-y-5">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span>{HARDWARE_CONFIG.board}</span>
              <span aria-hidden="true">·</span>
              <span>{HARDWARE_CONFIG.displayController}</span>
              <span aria-hidden="true">·</span>
              <span>{HARDWARE_CONFIG.displayDriver}</span>
            </div>

            <div className="space-y-3">
              <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white">
                Spotify Keychain Connect V4.0
              </h1>
              <p className="text-sm sm:text-base text-zinc-400 max-w-xl leading-relaxed">
                Pair directly with <span className="text-zinc-200 font-mono text-[13px]">{BLE_CONFIG.deviceName}</span> over
                BLE GATT, design the 240×320 ST7789 layout in real time, and export complete Arduino IDE firmware
                plus the companion Android Kotlin project.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              {isConnected ? (
                <button
                  onClick={onDisconnect}
                  className="px-5 py-2.5 text-sm font-medium rounded-lg border border-white/20 text-white hover:bg-white/5 transition-colors whitespace-nowrap shrink-0"
                >
                  Disconnect Device
                </button>
              ) : (
                <button
                  onClick={onConnect}
                  disabled={bleState.status === 'scanning' || bleState.status === 'connecting' || bleState.status === 'discovering'}
                  className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[#1ED760] text-black hover:bg-[#16c957] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2"
                >
                  <Bluetooth className="w-4 h-4" />
                  {bleState.status === 'scanning' ? 'Scanning...' : 'Connect Keychain'}
                </button>
              )}
              <button
                onClick={() => onNavigate('design')}
                className="px-5 py-2.5 text-sm font-medium rounded-lg border border-white/15 text-zinc-200 hover:text-white hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2"
              >
                <Palette className="w-4 h-4" />
                Open Design Studio
              </button>
              <button
                onClick={() => onNavigate('firmware')}
                className="px-5 py-2.5 text-sm font-medium rounded-lg border border-white/15 text-zinc-200 hover:text-white hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2"
              >
                <Code2 className="w-4 h-4" />
                Firmware Generator
              </button>
            </div>

            {bleState.lastError && (
              <div className="p-3.5 rounded-lg border border-red-500/30 bg-red-500/10 text-xs space-y-1">
                <p className="font-medium text-red-300">{bleState.lastError.title}</p>
                <p className="text-red-100/85">{bleState.lastError.message}</p>
                <p className="text-zinc-300">{bleState.lastError.recovery}</p>
                {bleState.permissionsPolicyBlocked && (
                  <a
                    href={typeof window !== 'undefined' ? window.location.href : '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mt-1.5 font-medium text-[#1ED760] hover:underline"
                  >
                    Open App in New Tab →
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="mt-8 pt-6 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-5">
            <div>
              <p className="text-xs text-zinc-500">BLE Link</p>
              <p className={`mt-1 text-sm font-medium ${isConnected ? 'text-[#1ED760]' : bleState.status === 'error' ? 'text-red-400' : 'text-zinc-200'}`}>
                {statusLabel[bleState.status]}
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500">Active Theme</p>
              <p className="mt-1 text-sm font-medium text-zinc-200 truncate">{design.themeName}</p>
            </div>
            <div>
              <p className="text-xs text-zinc-500">Static Checks</p>
              <p className="mt-1 text-sm font-medium text-zinc-200 tabular-nums">
                {validation.passedCount} pass · {validation.failedCount} fail
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500">Media Stream</p>
              <p className="mt-1 text-sm font-medium text-zinc-200">
                {hasMetadata ? (metadata.playing ? 'Preview Playing' : 'Preview Paused') : 'No Session'}
              </p>
            </div>
          </div>
        </section>

        <section className="xl:col-span-5 border border-white/10 rounded-xl bg-[#0B0B0D] p-7 flex flex-col items-center justify-center">
          <TftPreviewCanvas
            design={design}
            metadata={metadata}
            isConnected={isConnected}
            batteryPercent={batteryPercent}
            showPixelGrid={showPixelGrid}
            scale={1.08}
          />
          <p className="mt-4 text-xs text-zinc-500 text-center">
            Exact RGB565 preview generated from the same layout parameters as your ESP32 `.ino` sketch.
          </p>
        </section>
      </div>

      {/* Hardware Lock & Quick Navigation Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="border border-white/10 rounded-xl bg-[#0B0B0D] p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-medium text-white">
            <Cpu className="w-4 h-4 text-[#1ED760]" />
            <span>Locked ESP32-C3 Pinout</span>
          </div>
          <div className="grid grid-cols-2 gap-y-2.5 text-xs font-mono tabular-nums">
            <span className="text-zinc-500">SCLK</span>
            <span className="text-zinc-200 text-right">GPIO {HARDWARE_CONFIG.pins.SCLK}</span>
            <span className="text-zinc-500">MOSI</span>
            <span className="text-zinc-200 text-right">GPIO {HARDWARE_CONFIG.pins.MOSI}</span>
            <span className="text-zinc-500">CS</span>
            <span className="text-zinc-200 text-right">GPIO {HARDWARE_CONFIG.pins.CS}</span>
            <span className="text-zinc-500">DC</span>
            <span className="text-zinc-200 text-right">GPIO {HARDWARE_CONFIG.pins.DC}</span>
            <span className="text-zinc-500">RST</span>
            <span className="text-zinc-200 text-right">GPIO {HARDWARE_CONFIG.pins.RST}</span>
            <span className="text-zinc-500">MISO</span>
            <span className="text-zinc-200 text-right">{HARDWARE_CONFIG.pins.MISO}</span>
          </div>
          <p className="text-[11px] font-mono text-zinc-500 pt-2 border-t border-white/10 break-all">
            {HARDWARE_CONFIG.spiInitCall}
          </p>
        </div>

        <div className="border border-white/10 rounded-xl bg-[#0B0B0D] p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium text-white">
              <ShieldCheck className="w-4 h-4 text-[#1ED760]" />
              <span>Working Firmware Backup</span>
            </div>
            <p className="text-sm text-zinc-400 leading-relaxed">
              {backupVersion
                ? `Protected backup "${backupVersion.label}" (${backupVersion.version}) created ${backupVersion.createdAt}. Restore it anytime from Firmware Generator.`
                : 'No backup pinned yet. Pin a verified firmware build inside Firmware Generator to keep a rollback copy safe.'}
            </p>
          </div>
          <button
            onClick={() => onNavigate('firmware')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1ED760] hover:underline w-fit"
          >
            <span>Manage firmware versions</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="border border-white/10 rounded-xl bg-[#0B0B0D] p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium text-white">
              <Music className="w-4 h-4 text-[#1ED760]" />
              <span>Android Media Bridge</span>
            </div>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Browsers cannot read Android&apos;s background MediaSessionManager. Download the full Kotlin &amp; Jetpack
              Compose project from Firmware Generator for automatic live Spotify tracking.
            </p>
          </div>
          <button
            onClick={() => onNavigate('music')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1ED760] hover:underline w-fit"
          >
            <span>Open Music &amp; JSON sender</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
