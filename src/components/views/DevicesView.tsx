import { AlertTriangle, Bluetooth, BluetoothOff, CheckCircle2, ExternalLink, RefreshCw, Search, Trash2, XCircle } from 'lucide-react';
import { BLE_CONFIG, BLE_ERROR_CATALOG } from '../../constants/hardware';
import { bleService } from '../../services/bleService';
import { BleDeviceState } from '../../types/keychain';

interface DevicesViewProps {
  bleState: BleDeviceState;
  onConnect: () => void;
  onConnectAll: () => void;
  onDisconnect: () => void;
  onToggleAutoReconnect: (enabled: boolean) => void;
}

export function DevicesView({
  bleState,
  onConnect,
  onConnectAll,
  onDisconnect,
  onToggleAutoReconnect,
}: DevicesViewProps) {
  const isConnected = bleState.status === 'connected';
  const isBusy =
    bleState.status === 'scanning' ||
    bleState.status === 'connecting' ||
    bleState.status === 'discovering' ||
    bleState.status === 'reconnecting';

  const statusText: Record<BleDeviceState['status'], string> = {
    disconnected: 'Disconnected',
    scanning: 'Scanning for Spotify_Keychain...',
    connecting: 'Establishing GATT connection...',
    discovering: 'Verifying service & characteristic UUIDs...',
    connected: 'Connected & UUID Verified',
    reconnecting: `Reconnecting (attempt ${bleState.reconnectAttempt})...`,
    error: 'Error — Not Connected',
  };

  return (
    <div className="space-y-6">
      {/* Platform Compatibility Notice if Web Bluetooth unavailable */}
      {(!bleState.isSupported || !bleState.isSecureContext) && (
        <div className="border border-amber-500/30 bg-amber-500/10 rounded-xl p-5 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1 text-sm">
            <p className="font-medium text-amber-200">Web Bluetooth Not Available in This Browser</p>
            <p className="text-amber-100/80 text-xs leading-relaxed">
              Use Chrome on Android 6.0+ or Desktop Chrome/Edge over HTTPS for direct browser GATT connections.
              Alternatively, download the full native Kotlin &amp; Jetpack Compose Android project in Firmware Generator.
            </p>
          </div>
        </div>
      )}

      {/* Embedded Preview Iframe Notice */}
      {(bleState.isInIframe || bleState.permissionsPolicyBlocked) && (
        <div
          className={`rounded-xl p-5 flex flex-wrap items-center justify-between gap-4 border ${
            bleState.permissionsPolicyBlocked
              ? 'border-red-500/40 bg-red-500/10'
              : 'border-amber-500/30 bg-amber-500/10'
          }`}
        >
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <AlertTriangle
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                bleState.permissionsPolicyBlocked ? 'text-red-400' : 'text-amber-400'
              }`}
            />
            <div className="space-y-1">
              <p className="text-sm font-medium text-white">
                {bleState.permissionsPolicyBlocked
                  ? 'Browser Blocked Bluetooth Inside Preview Iframe'
                  : 'Running Inside an Embedded Preview'}
              </p>
              <p className="text-xs text-zinc-300 leading-relaxed">
                Chrome blocks Web Bluetooth inside cross-origin preview iframes. Open this app in its own
                standalone browser tab so Chrome can show the Spotify_Keychain pairing popup.
              </p>
            </div>
          </div>
          <a
            href={typeof window !== 'undefined' ? window.location.href : '#'}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 text-xs font-medium rounded-lg bg-[#1ED760] text-black hover:bg-[#16c957] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open App in New Tab
          </a>
        </div>
      )}

      {/* Active Connection Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 border border-white/10 rounded-xl bg-[#0B0B0D] p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-white">BLE GATT Controller</h2>
              <p className="text-xs text-zinc-400">
                Real Web Bluetooth connection · Never reports Connected until GATT &amp; UUID checks pass.
              </p>
            </div>
            <span
              className={`text-xs font-medium ${
                isConnected
                  ? 'text-[#1ED760]'
                  : bleState.status === 'error'
                    ? 'text-red-400'
                    : 'text-zinc-400'
              }`}
            >
              {statusText[bleState.status]}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-lg bg-black border border-white/10 space-y-1">
              <p className="text-zinc-500">Target Peripheral Name</p>
              <p className="font-mono text-zinc-100">{BLE_CONFIG.deviceName}</p>
            </div>
            <div className="p-3.5 rounded-lg bg-black border border-white/10 space-y-1">
              <p className="text-zinc-500">Connected Peripheral</p>
              <p className="font-mono text-zinc-100">{bleState.deviceName ?? 'None'}</p>
            </div>
            <div className="p-3.5 rounded-lg bg-black border border-white/10 space-y-1 sm:col-span-2">
              <p className="text-zinc-500">Service UUID</p>
              <div className="flex items-center justify-between gap-3">
                <p className="font-mono text-zinc-100 break-all">{BLE_CONFIG.serviceUuid}</p>
                {bleState.serviceVerified ? (
                  <CheckCircle2 className="w-4 h-4 text-[#1ED760] shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-zinc-600 shrink-0" />
                )}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-black border border-white/10 space-y-1 sm:col-span-2">
              <p className="text-zinc-500">Characteristic UUID</p>
              <div className="flex items-center justify-between gap-3">
                <p className="font-mono text-zinc-100 break-all">{BLE_CONFIG.characteristicUuid}</p>
                {bleState.characteristicVerified ? (
                  <CheckCircle2 className="w-4 h-4 text-[#1ED760] shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-zinc-600 shrink-0" />
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 text-xs pt-2 border-t border-white/10 tabular-nums">
            <div>
              <p className="text-zinc-500">Write</p>
              <p className="text-zinc-200 mt-1">{bleState.supportsWrite ? 'Supported' : 'Unverified'}</p>
            </div>
            <div>
              <p className="text-zinc-500">Write No Resp</p>
              <p className="text-zinc-200 mt-1">{bleState.supportsWriteWithoutResponse ? 'Supported' : 'Unverified'}</p>
            </div>
            <div>
              <p className="text-zinc-500">Packets Sent</p>
              <p className="text-zinc-200 mt-1 font-mono">{bleState.packetsSent}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/10">
            <label className="flex items-center gap-2.5 text-sm text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={bleState.autoReconnect}
                onChange={(e) => onToggleAutoReconnect(e.target.checked)}
                className="w-4 h-4 accent-[#1ED760] rounded"
              />
              <span>Auto-reconnect after disconnect</span>
            </label>

            <div className="flex flex-wrap items-center gap-2.5">
              {isConnected || isBusy ? (
                <button
                  onClick={onDisconnect}
                  className="px-4 py-2 text-sm font-medium rounded-lg border border-white/20 text-white hover:bg-white/5 transition-colors inline-flex items-center gap-2"
                >
                  <BluetoothOff className="w-4 h-4" />
                  Disconnect
                </button>
              ) : (
                <>
                  <button
                    onClick={onConnectAll}
                    className="px-3.5 py-2 text-xs font-medium rounded-lg border border-white/15 text-zinc-200 hover:bg-white/5 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Search className="w-3.5 h-3.5" />
                    Scan All Nearby Devices
                  </button>
                  <button
                    onClick={onConnect}
                    className="px-4 py-2 text-sm font-medium rounded-lg bg-[#1ED760] text-black hover:bg-[#16c957] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
                  >
                    <Bluetooth className="w-4 h-4" />
                    Scan &amp; Connect
                  </button>
                </>
              )}
            </div>
          </div>

          {bleState.lastError && (
            <div className="p-4 rounded-lg border border-red-500/30 bg-red-500/10 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-red-300">{bleState.lastError.title}</p>
                <button
                  onClick={() => bleService.clearError()}
                  className="text-xs text-red-200/80 hover:text-white"
                >
                  Dismiss
                </button>
              </div>
              <p className="text-xs text-red-100/85">{bleState.lastError.message}</p>
              <p className="text-xs text-zinc-300 pt-1">
                <span className="font-medium text-white">Recovery:</span> {bleState.lastError.recovery}
              </p>
            </div>
          )}
        </section>

        {/* Connection Event Log */}
        <section className="lg:col-span-5 border border-white/10 rounded-xl bg-[#0B0B0D] p-6 flex flex-col max-h-[480px]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-white">BLE Event Log</h2>
            <button
              onClick={() => bleService.clearLogs()}
              className="text-xs text-zinc-400 hover:text-white inline-flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          </div>
          {bleState.logs.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12 text-zinc-500 text-xs space-y-2">
              <RefreshCw className="w-5 h-5 opacity-40" />
              <p>No BLE events recorded yet.</p>
              <p className="text-zinc-600 max-w-[220px]">
                Click Scan &amp; Connect to initiate a real Web Bluetooth GATT scan.
              </p>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 font-mono text-[11px]">
              {bleState.logs.map((log) => (
                <div key={log.id} className="pb-2 border-b border-white/5 flex gap-2.5 leading-relaxed">
                  <span className="text-zinc-500 tabular-nums shrink-0">{log.timestamp}</span>
                  <span
                    className={
                      log.level === 'error'
                        ? 'text-red-400'
                        : log.level === 'warning'
                          ? 'text-amber-300'
                          : 'text-zinc-300'
                    }
                  >
                    {log.message}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Error Handling & Recovery Guide Table */}
      <section className="border border-white/10 rounded-xl bg-[#0B0B0D] p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-white">Error Handling &amp; Recovery Reference</h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            All 10 handled BLE and media-session fault modes with actionable recovery instructions.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-zinc-500">
                <th className="py-2.5 pr-4 font-medium">Condition</th>
                <th className="py-2.5 pr-4 font-medium">Cause</th>
                <th className="py-2.5 font-medium">Recovery Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {BLE_ERROR_CATALOG.map((item) => (
                <tr key={item.code} className="hover:bg-white/[0.02]">
                  <td className="py-2.5 pr-4 font-medium text-zinc-200 whitespace-nowrap">{item.title}</td>
                  <td className="py-2.5 pr-4 text-zinc-400">{item.message}</td>
                  <td className="py-2.5 text-zinc-300">{item.recovery}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
