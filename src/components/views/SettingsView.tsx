import { RotateCcw, ShieldCheck } from 'lucide-react';
import { BLE_CONFIG, HARDWARE_CONFIG } from '../../constants/hardware';
import { AppSettings } from '../../types/keychain';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetLocalData: () => void;
}

export function SettingsView({ settings, onUpdateSettings, onResetLocalData }: SettingsViewProps) {
  return (
    <div className="space-y-6 max-w-4xl">
      {/* Connection & Preview Preferences */}
      <section className="border border-white/10 rounded-xl bg-[#0B0B0D] p-6 space-y-5">
        <h2 className="text-base font-semibold text-white">Connection &amp; Preview Preferences</h2>

        <div className="space-y-4">
          <label className="flex items-center justify-between gap-4 py-2 border-b border-white/5 cursor-pointer">
            <div>
              <p className="text-sm text-zinc-100">Auto-reconnect on drop</p>
              <p className="text-xs text-zinc-500">Automatically retries GATT connection after unexpected disconnect.</p>
            </div>
            <input
              type="checkbox"
              checked={settings.autoReconnect}
              onChange={(e) => onUpdateSettings({ autoReconnect: e.target.checked })}
              className="w-4 h-4 accent-[#1ED760]"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-2 border-b border-white/5">
            <div>
              <p className="text-sm text-zinc-100">Preferred BLE Write mode</p>
              <p className="text-xs text-zinc-500">Uses characteristic capability automatically when set to Auto.</p>
            </div>
            <select
              value={settings.preferredWriteMode}
              onChange={(e) =>
                onUpdateSettings({
                  preferredWriteMode: e.target.value as AppSettings['preferredWriteMode'],
                })
              }
              className="px-3 py-1.5 rounded-lg bg-black border border-white/15 text-xs text-zinc-100"
            >
              <option value="auto">Auto (Prefer No Response)</option>
              <option value="with-response">Write With Response</option>
              <option value="without-response">Write Without Response</option>
            </select>
          </label>

          <label className="flex items-center justify-between gap-4 py-2 border-b border-white/5">
            <div>
              <p className="text-sm text-zinc-100">Max auto-reconnect attempts</p>
              <p className="text-xs text-zinc-500">Prevents endless loops when the keychain is powered off.</p>
            </div>
            <input
              type="number"
              min={1}
              max={8}
              value={settings.maxReconnectAttempts}
              onChange={(e) =>
                onUpdateSettings({ maxReconnectAttempts: Math.max(1, Math.min(8, Number(e.target.value) || 3)) })
              }
              className="w-20 px-3 py-1.5 rounded-lg bg-black border border-white/15 text-xs font-mono tabular-nums text-zinc-100"
            />
          </label>

          <label className="flex items-center justify-between gap-4 py-2 border-b border-white/5">
            <div>
              <p className="text-sm text-zinc-100">Preview battery icon level</p>
              <p className="text-xs text-zinc-500">Used strictly inside the 240×320 preview canvas.</p>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={5}
                max={100}
                value={settings.simulatedBatteryPercent}
                onChange={(e) => onUpdateSettings({ simulatedBatteryPercent: Number(e.target.value) })}
                className="w-28 accent-[#1ED760]"
              />
              <span className="text-xs font-mono tabular-nums text-zinc-300 w-9 text-right">
                {settings.simulatedBatteryPercent}%
              </span>
            </div>
          </label>

          <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
            <div>
              <p className="text-sm text-zinc-100">Show pixel grid on preview</p>
              <p className="text-xs text-zinc-500">Overlays subtle 20px alignment guides on the ST7789 canvas.</p>
            </div>
            <input
              type="checkbox"
              checked={settings.showPixelGrid}
              onChange={(e) => onUpdateSettings({ showPixelGrid: e.target.checked })}
              className="w-4 h-4 accent-[#1ED760]"
            />
          </label>
        </div>
      </section>

      {/* Immutable Hardware Specification */}
      <section className="border border-white/10 rounded-xl bg-[#0B0B0D] p-6 space-y-4">
        <div className="flex items-center gap-2 text-base font-semibold text-white">
          <ShieldCheck className="w-4 h-4 text-[#1ED760]" />
          <span>Locked Hardware &amp; BLE Specification (Read-Only)</span>
        </div>
        <p className="text-xs text-zinc-400">
          Every generated firmware and Android Kotlin project preserves these verified values.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
          <div className="p-3 rounded-lg bg-black border border-white/10">
            <span className="text-zinc-500 block">Board</span>
            <span className="text-zinc-100">{HARDWARE_CONFIG.board}</span>
          </div>
          <div className="p-3 rounded-lg bg-black border border-white/10">
            <span className="text-zinc-500 block">Display</span>
            <span className="text-zinc-100">
              {HARDWARE_CONFIG.displayController} ({HARDWARE_CONFIG.width}×{HARDWARE_CONFIG.height})
            </span>
          </div>
          <div className="p-3 rounded-lg bg-black border border-white/10 sm:col-span-2">
            <span className="text-zinc-500 block">SPI &amp; Display Initialization</span>
            <span className="text-zinc-100">
              {HARDWARE_CONFIG.spiInitCall} · {HARDWARE_CONFIG.displayObjectDecl} · {HARDWARE_CONFIG.displayInitCall}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-black border border-white/10 sm:col-span-2">
            <span className="text-zinc-500 block">BLE Service UUID</span>
            <span className="text-[#1ED760] break-all">{BLE_CONFIG.serviceUuid}</span>
          </div>
          <div className="p-3 rounded-lg bg-black border border-white/10 sm:col-span-2">
            <span className="text-zinc-500 block">BLE Characteristic UUID</span>
            <span className="text-[#1ED760] break-all">{BLE_CONFIG.characteristicUuid}</span>
          </div>
        </div>
      </section>

      {/* Honest Environment & Testing Status */}
      <section className="border border-white/10 rounded-xl bg-[#0B0B0D] p-6 space-y-3">
        <h2 className="text-base font-semibold text-white">Verification &amp; Untested Functionality Report</h2>
        <div className="text-xs text-zinc-400 space-y-2 leading-relaxed">
          <p>
            <span className="text-zinc-200 font-medium">Verified in this workspace:</span> TypeScript/React production
            build, pixel-accurate 240×320 RGB565 canvas preview, all 8 themes, complete ESP32-C3 `.ino` firmware
            generation, static firmware checks (syntax, UUIDs, pins, duplicates, JSON keys), LCS version diffing, and
            full Kotlin + Jetpack Compose `.zip` export.
          </p>
          <p>
            <span className="text-zinc-200 font-medium">Requires your local toolchain / hardware:</span> Actual BLE
            RF pairing against physical ESP32-C3 hardware, Arduino/GCC compilation in Arduino IDE 2.x, Gradle APK
            compilation in Android Studio, and live background <span className="font-mono text-zinc-200">MediaSessionManager</span>{' '}
            capture on an Android phone.
          </p>
        </div>
      </section>

      {/* Reset local storage */}
      <section className="border border-white/10 rounded-xl bg-[#0B0B0D] p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-white">Reset Saved Themes &amp; History</p>
          <p className="text-xs text-zinc-500">Clears locally saved design presets, firmware snapshots, and preferences.</p>
        </div>
        <button
          onClick={onResetLocalData}
          className="px-4 py-2 text-xs font-medium rounded-lg border border-red-500/40 text-red-300 hover:bg-red-500/10 inline-flex items-center gap-2"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Local Data
        </button>
      </section>
    </div>
  );
}
