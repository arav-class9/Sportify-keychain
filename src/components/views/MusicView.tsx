import { useState } from 'react';
import { AlertCircle, CheckCircle2, Pause, Play, RotateCcw, Send, Smartphone } from 'lucide-react';
import { BLE_CONFIG } from '../../constants/hardware';
import { bleService } from '../../services/bleService';
import { BleDeviceState, DisplayDesignConfig, MusicMetadata } from '../../types/keychain';
import { TftPreviewCanvas } from '../TftPreviewCanvas';

interface MusicViewProps {
  design: DisplayDesignConfig;
  metadata: MusicMetadata;
  bleState: BleDeviceState;
  batteryPercent: number;
  showPixelGrid: boolean;
  onUpdateMetadata: (next: MusicMetadata) => void;
  onGoToFirmware: () => void;
}

export function MusicView({
  design,
  metadata,
  bleState,
  batteryPercent,
  showPixelGrid,
  onUpdateMetadata,
  onGoToFirmware,
}: MusicViewProps) {
  const [sendFeedback, setSendFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [isSending, setIsSending] = useState(false);

  const isConnected = bleState.status === 'connected';
  const hasMetadata = Boolean(metadata.title.trim() || metadata.artist.trim());

  const jsonPayload = JSON.stringify(
    {
      title: metadata.title,
      artist: metadata.artist,
      album: metadata.album,
      position: Math.max(0, Math.round(metadata.position)),
      duration: Math.max(0, Math.round(metadata.duration)),
      playing: Boolean(metadata.playing),
    },
    null,
    2
  );

  const compactJson = JSON.stringify({
    title: metadata.title,
    artist: metadata.artist,
    album: metadata.album,
    position: Math.max(0, Math.round(metadata.position)),
    duration: Math.max(0, Math.round(metadata.duration)),
    playing: Boolean(metadata.playing),
  });

  const payloadCheck = bleService.validateJsonPayload(compactJson);

  const handleSendToKeychain = async () => {
    setIsSending(true);
    setSendFeedback(null);
    const ok = await bleService.sendMetadata(metadata);
    setIsSending(false);
    setSendFeedback(
      ok
        ? { ok: true, text: `Sent ${payloadCheck.bytes} bytes over GATT to ${BLE_CONFIG.deviceName}.` }
        : { ok: false, text: bleService.getState().lastError?.message ?? 'Transmission failed.' }
    );
  };

  const handleClearMetadata = () => {
    onUpdateMetadata({ title: '', artist: '', album: '', position: 0, duration: 0, playing: false });
    setSendFeedback(null);
  };

  const formatMmSs = (sec: number) => {
    const clamped = Math.max(0, Math.floor(sec));
    return `${Math.floor(clamped / 60)}:${String(clamped % 60).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 space-y-6">
          {/* Honest Android MediaSessionManager Notice */}
          <section className="border border-white/10 rounded-xl bg-[#0B0B0D] p-6 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-medium text-white">
                  <Smartphone className="w-4 h-4 text-[#1ED760]" />
                  <span>Live Media Session Status</span>
                </div>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  No live Android MediaSession is attached in this web browser. Chrome and WebView cannot access
                  Spotify&apos;s system media session directly — only the native Android APK (included under{' '}
                  <button onClick={onGoToFirmware} className="text-[#1ED760] hover:underline">
                    Android Source Code
                  </button>
                  ) uses <span className="font-mono text-zinc-200 text-xs">MediaSessionManager</span> and{' '}
                  <span className="font-mono text-zinc-200 text-xs">NotificationListenerService</span>.
                </p>
              </div>
            </div>
            <div className="pt-2 border-t border-white/10 text-xs text-zinc-500">
              No track data is fabricated when idle. Use the manual preview fields below to test how your 240×320
              display renders metadata or to send a manual UTF-8 JSON packet over a live Web Bluetooth connection.
            </div>
          </section>

          {/* Manual Preview / GATT Test Metadata Editor */}
          <section className="border border-white/10 rounded-xl bg-[#0B0B0D] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-white">Manual Metadata &amp; Preview Input</h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Updates the ST7789 preview immediately. Only sent over BLE when you click Send JSON.
                </p>
              </div>
              <button
                onClick={handleClearMetadata}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-white/15 text-zinc-300 hover:bg-white/5 inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear Session
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1.5 block">
                <span className="text-xs text-zinc-400">Song title</span>
                <input
                  type="text"
                  value={metadata.title}
                  onChange={(e) => onUpdateMetadata({ ...metadata, title: e.target.value })}
                  placeholder="Enter track title to preview..."
                  className="w-full px-3 py-2 text-sm rounded-lg bg-black border border-white/15 text-white placeholder:text-zinc-600 focus:border-[#1ED760] focus:outline-none"
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs text-zinc-400">Artist</span>
                <input
                  type="text"
                  value={metadata.artist}
                  onChange={(e) => onUpdateMetadata({ ...metadata, artist: e.target.value })}
                  placeholder="Enter artist name..."
                  className="w-full px-3 py-2 text-sm rounded-lg bg-black border border-white/15 text-white placeholder:text-zinc-600 focus:border-[#1ED760] focus:outline-none"
                />
              </label>

              <label className="space-y-1.5 block sm:col-span-2">
                <span className="text-xs text-zinc-400">Album</span>
                <input
                  type="text"
                  value={metadata.album}
                  onChange={(e) => onUpdateMetadata({ ...metadata, album: e.target.value })}
                  placeholder="Optional album name..."
                  className="w-full px-3 py-2 text-sm rounded-lg bg-black border border-white/15 text-white placeholder:text-zinc-600 focus:border-[#1ED760] focus:outline-none"
                />
              </label>

              <label className="space-y-1.5 block">
                <div className="flex justify-between text-xs text-zinc-400">
                  <span>Position (seconds)</span>
                  <span className="font-mono tabular-nums text-zinc-300">{formatMmSs(metadata.position)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={Math.max(10, metadata.duration || 240)}
                  value={metadata.position}
                  onChange={(e) => onUpdateMetadata({ ...metadata, position: Number(e.target.value) })}
                  className="w-full accent-[#1ED760]"
                />
              </label>

              <label className="space-y-1.5 block">
                <span className="text-xs text-zinc-400">Duration (seconds)</span>
                <input
                  type="number"
                  min={0}
                  max={7200}
                  value={metadata.duration}
                  onChange={(e) => {
                    const dur = Math.max(0, Number(e.target.value) || 0);
                    onUpdateMetadata({
                      ...metadata,
                      duration: dur,
                      position: dur > 0 ? Math.min(metadata.position, dur) : metadata.position,
                    });
                  }}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg bg-black border border-white/15 text-white focus:border-[#1ED760] focus:outline-none"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
              <button
                onClick={() => onUpdateMetadata({ ...metadata, playing: !metadata.playing })}
                className={`px-4 py-2 text-sm font-medium rounded-lg inline-flex items-center gap-2 transition-colors ${
                  metadata.playing
                    ? 'bg-white/10 text-white border border-white/15'
                    : 'bg-black text-zinc-300 border border-white/15 hover:bg-white/5'
                }`}
              >
                {metadata.playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {metadata.playing ? 'Preview State: Playing' : 'Preview State: Paused'}
              </button>

              <button
                onClick={handleSendToKeychain}
                disabled={!isConnected || !hasMetadata || !payloadCheck.ok || isSending}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-[#1ED760] text-black hover:bg-[#16c957] disabled:opacity-45 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-2"
              >
                <Send className="w-4 h-4" />
                {isSending ? 'Sending...' : 'Send JSON to Keychain'}
              </button>
            </div>

            {!isConnected && (
              <p className="text-xs text-zinc-500">
                Connect to <span className="font-mono text-zinc-300">{BLE_CONFIG.deviceName}</span> in the Devices tab
                to transmit this JSON payload over real BLE GATT.
              </p>
            )}

            {sendFeedback && (
              <div
                className={`flex items-start gap-2 text-xs p-3 rounded-lg border ${
                  sendFeedback.ok
                    ? 'border-[#1ED760]/30 bg-[#1ED760]/10 text-[#86EFAC]'
                    : 'border-red-500/30 bg-red-500/10 text-red-300'
                }`}
              >
                {sendFeedback.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{sendFeedback.text}</span>
              </div>
            )}
          </section>

          {/* JSON Payload Inspector */}
          <section className="border border-white/10 rounded-xl bg-[#0B0B0D] p-6 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-sm font-semibold text-white">Outgoing UTF-8 JSON Payload</h2>
              <span className="text-xs font-mono tabular-nums text-zinc-400">
                {payloadCheck.bytes} / {BLE_CONFIG.maxJsonPayloadBytes - 1} bytes
              </span>
            </div>
            <pre className="p-4 rounded-lg bg-black border border-white/10 text-xs font-mono text-[#86EFAC] overflow-x-auto leading-relaxed">
              {jsonPayload}
            </pre>
            {!payloadCheck.ok && payloadCheck.error && (
              <p className="text-xs text-red-400">{payloadCheck.error.message}</p>
            )}
          </section>
        </div>

        <div className="xl:col-span-5 border border-white/10 rounded-xl bg-[#0B0B0D] p-6 flex flex-col items-center">
          <p className="text-xs text-zinc-400 mb-4 self-start">Live 240×320 Display Output</p>
          <TftPreviewCanvas
            design={design}
            metadata={metadata}
            isConnected={isConnected}
            batteryPercent={batteryPercent}
            showPixelGrid={showPixelGrid}
            scale={1.08}
          />
          {!hasMetadata && (
            <p className="mt-4 text-xs text-zinc-500 text-center max-w-xs">
              Showing honest idle screen because no track metadata has been entered or received.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
