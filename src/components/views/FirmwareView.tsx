import { useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertTriangle,
  Archive,
  Check,
  CheckCircle2,
  Copy,
  Download,
  GitCompare,
  History,
  RefreshCw,
  Shield,
  XCircle,
} from 'lucide-react';
import { BLE_CONFIG, HARDWARE_CONFIG, REQUIRED_LIBRARIES } from '../../constants/hardware';
import { generateAndroidProjectFiles } from '../../generators/androidProject';
import { generateDisplayConfigHeader } from '../../generators/esp32Firmware';
import {
  DisplayDesignConfig,
  FirmwareVersion,
  MusicMetadata,
  ValidationReport,
} from '../../types/keychain';
import { computeLineDiff } from '../../utils/diff';
import { TftPreviewCanvas } from '../TftPreviewCanvas';

type CodeTab = 'android' | 'esp32' | 'display' | 'ble' | 'libraries' | 'install';

interface FirmwareViewProps {
  design: DisplayDesignConfig;
  metadata: MusicMetadata;
  firmwareCode: string;
  validation: ValidationReport;
  versions: FirmwareVersion[];
  backupVersionId: string | null;
  isConnected: boolean;
  batteryPercent: number;
  onRegenerate: () => void;
  onSaveVersion: (label?: string, markAsBackup?: boolean) => void;
  onRestoreVersion: (version: FirmwareVersion) => void;
  onPinBackup: (versionId: string) => void;
}

const TABS: { id: CodeTab; label: string }[] = [
  { id: 'esp32', label: 'B. ESP32 Firmware' },
  { id: 'android', label: 'A. Android Source' },
  { id: 'display', label: 'C. Display Code' },
  { id: 'ble', label: 'D. BLE Config' },
  { id: 'libraries', label: 'E. Libraries' },
  { id: 'install', label: 'F. Install Guide' },
];

function triggerDownload(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function FirmwareView({
  design,
  metadata,
  firmwareCode,
  validation,
  versions,
  backupVersionId,
  isConnected,
  batteryPercent,
  onRegenerate,
  onSaveVersion,
  onRestoreVersion,
  onPinBackup,
}: FirmwareViewProps) {
  const [activeTab, setActiveTab] = useState<CodeTab>('esp32');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [compareVersionId, setCompareVersionId] = useState<string | null>(null);
  const [showDiff, setShowDiff] = useState(false);
  const [showPreviewDrawer, setShowPreviewDrawer] = useState(false);
  const [selectedAndroidPath, setSelectedAndroidPath] = useState('app/src/main/java/com/keychain/spotifyconnect/ble/BleManager.kt');
  const [zipBusy, setZipBusy] = useState(false);

  const androidFiles = useMemo(() => generateAndroidProjectFiles(design), [design]);
  const selectedAndroidFile =
    androidFiles.find((f) => f.path === selectedAndroidPath) ?? androidFiles[0];
  const displayHeader = useMemo(() => generateDisplayConfigHeader(design), [design]);
  const designJson = useMemo(() => JSON.stringify(design, null, 2), [design]);

  const compareTarget = useMemo(() => {
    if (compareVersionId) {
      return versions.find((v) => v.id === compareVersionId) ?? null;
    }
    return versions[0] ?? null;
  }, [compareVersionId, versions]);

  const diffLines = useMemo(() => {
    if (!showDiff || !compareTarget) return [];
    return computeLineDiff(compareTarget.code, firmwareCode);
  }, [showDiff, compareTarget, firmwareCode]);

  const diffStats = useMemo(() => {
    let added = 0;
    let removed = 0;
    for (const line of diffLines) {
      if (line.type === 'add') added++;
      if (line.type === 'remove') removed++;
    }
    return { added, removed };
  }, [diffLines]);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  const handleDownloadAndroidZip = async () => {
    setZipBusy(true);
    try {
      const zip = new JSZip();
      for (const file of androidFiles) {
        zip.file(`SpotifyKeychainConnectV4/${file.path}`, file.content);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'SpotifyKeychainConnectV4-AndroidStudio.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setZipBusy(false);
    }
  };

  const safeSlug = design.themeName.toLowerCase().replace(/[^a-z0-9]+/g, '_');

  return (
    <div className="space-y-6">
      {/* Segmented Code Management Tab Bar */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0B0B0D] border border-white/10 overflow-x-auto">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
              activeTab === tab.id
                ? 'bg-[#1ED760] text-black'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB B: ESP32 FIRMWARE */}
      {activeTab === 'esp32' && (
        <div className="space-y-6">
          {/* Action Toolbar */}
          <div className="border border-white/10 rounded-xl bg-[#0B0B0D] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => handleCopy('ino', firmwareCode)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1ED760] text-black hover:bg-[#16c957] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                {copiedKey === 'ino' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'ino' ? 'Copied' : 'Copy Code'}
              </button>
              <button
                onClick={() => triggerDownload(`spotify_keychain_${safeSlug}.ino`, firmwareCode)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-white/15 text-zinc-200 hover:bg-white/5 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Download .ino
              </button>
              <button
                onClick={onRegenerate}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-white/15 text-zinc-200 hover:bg-white/5 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Regenerate
              </button>
              <button
                onClick={() => onSaveVersion(`${design.themeName} (Working Backup)`, true)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-white/15 text-zinc-200 hover:bg-white/5 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Shield className="w-3.5 h-3.5" />
                Pin Working Backup
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowDiff((v) => !v)}
                disabled={versions.length === 0}
                className={`px-3 py-2 text-xs font-medium rounded-lg border inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-40 ${
                  showDiff ? 'border-[#1ED760] bg-[#1ED760]/10 text-[#1ED760]' : 'border-white/15 text-zinc-300 hover:bg-white/5'
                }`}
              >
                <GitCompare className="w-3.5 h-3.5" />
                Compare Versions
              </button>
              <button
                onClick={() => setShowPreviewDrawer((v) => !v)}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-white/15 text-zinc-300 hover:bg-white/5 whitespace-nowrap"
              >
                {showPreviewDrawer ? 'Hide Preview' : 'Display Preview'}
              </button>
            </div>
          </div>

          <div className={`grid grid-cols-1 ${showPreviewDrawer ? 'xl:grid-cols-12' : ''} gap-6 items-start`}>
            <div className={showPreviewDrawer ? 'xl:col-span-8 space-y-6' : 'space-y-6'}>
              {/* Diff Viewer */}
              {showDiff && compareTarget && (
                <section className="border border-white/10 rounded-xl bg-[#0B0B0D] overflow-hidden">
                  <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 text-xs">
                      <span className="font-medium text-white">Comparing against:</span>
                      <select
                        value={compareTarget.id}
                        onChange={(e) => setCompareVersionId(e.target.value)}
                        className="px-2.5 py-1 rounded bg-black border border-white/15 text-zinc-200 text-xs"
                      >
                        {versions.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.version} — {v.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="text-xs font-mono tabular-nums flex items-center gap-3">
                      <span className="text-[#1ED760]">+{diffStats.added} added</span>
                      <span className="text-red-400">-{diffStats.removed} removed</span>
                    </div>
                  </div>
                  <div className="max-h-80 overflow-auto bg-black font-mono text-[11px] leading-relaxed">
                    {diffLines.map((line, idx) => (
                      <div
                        key={idx}
                        className={`flex px-3 ${
                          line.type === 'add'
                            ? 'bg-[#1ED760]/12 text-[#86EFAC]'
                            : line.type === 'remove'
                              ? 'bg-red-500/12 text-red-300'
                              : 'text-zinc-500'
                        }`}
                      >
                        <span className="w-10 shrink-0 select-none opacity-60 tabular-nums">
                          {line.lineNumberOld ?? ''}
                        </span>
                        <span className="w-10 shrink-0 select-none opacity-60 tabular-nums">
                          {line.lineNumberNew ?? ''}
                        </span>
                        <span className="w-4 shrink-0 select-none">
                          {line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' '}
                        </span>
                        <span className="whitespace-pre">{line.content}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Generated Sketch Code */}
              <section className="border border-white/10 rounded-xl bg-[#0B0B0D] overflow-hidden">
                <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-zinc-200">
                    spotify_keychain_{safeSlug}.ino
                  </span>
                  <span className="text-zinc-500 font-mono tabular-nums">
                    {firmwareCode.split('\n').length} lines · {(new TextEncoder().encode(firmwareCode).byteLength / 1024).toFixed(1)} KB
                  </span>
                </div>
                <pre className="p-4 bg-black text-[11.5px] font-mono text-zinc-200 overflow-x-auto max-h-[540px] leading-relaxed">
                  {firmwareCode}
                </pre>
              </section>

              {/* Static Firmware Validation Report */}
              <section className="border border-white/10 rounded-xl bg-[#0B0B0D] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-white">Static Firmware Validation Engine</h2>
                    <p className="text-xs text-zinc-400 mt-0.5">{validation.staticOnlyNotice}</p>
                  </div>
                  <div className="text-xs font-mono tabular-nums flex items-center gap-3">
                    <span className="text-[#1ED760]">{validation.passedCount} pass</span>
                    <span className="text-amber-300">{validation.warningCount} note</span>
                    <span className={validation.failedCount > 0 ? 'text-red-400' : 'text-zinc-500'}>
                      {validation.failedCount} fail
                    </span>
                  </div>
                </div>

                <div className="divide-y divide-white/5 border-t border-white/10">
                  {validation.checks.map((check) => (
                    <div key={check.id} className="py-3 flex items-start gap-3">
                      {check.severity === 'pass' ? (
                        <CheckCircle2 className="w-4 h-4 text-[#1ED760] shrink-0 mt-0.5" />
                      ) : check.severity === 'warning' ? (
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-medium text-zinc-100">{check.label}</span>
                          <span className="text-zinc-500">· {check.category}</span>
                        </div>
                        <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">{check.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Version History & Backup */}
              <section className="border border-white/10 rounded-xl bg-[#0B0B0D] p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <History className="w-4 h-4 text-[#1ED760]" />
                    <span>Saved Firmware History</span>
                  </div>
                  <button
                    onClick={() => onSaveVersion(design.themeName, false)}
                    className="text-xs font-medium text-[#1ED760] hover:underline"
                  >
                    + Save current version
                  </button>
                </div>

                {versions.length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    No saved snapshots yet. Save a version or pin a working backup to compare and roll back later.
                  </p>
                ) : (
                  <div className="divide-y divide-white/5 border-t border-white/10">
                    {versions.map((ver) => {
                      const isBackup = ver.id === backupVersionId;
                      return (
                        <div key={ver.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-mono text-zinc-200">{ver.version}</span>
                              <span className="text-zinc-300 font-medium truncate">{ver.label}</span>
                              {isBackup && (
                                <span className="text-[#1ED760] font-medium">· Working Backup</span>
                              )}
                            </div>
                            <p className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">
                              {ver.createdAt} · Theme: {ver.designSnapshot.themeName}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {!isBackup && (
                              <button
                                onClick={() => onPinBackup(ver.id)}
                                className="px-2.5 py-1 text-xs rounded border border-white/15 text-zinc-300 hover:bg-white/5"
                              >
                                Pin Backup
                              </button>
                            )}
                            <button
                              onClick={() => onRestoreVersion(ver)}
                              className="px-2.5 py-1 text-xs rounded border border-white/15 text-zinc-200 hover:bg-white/5"
                            >
                              Restore
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>

            {showPreviewDrawer && (
              <aside className="xl:col-span-4 xl:sticky xl:top-20 border border-white/10 rounded-xl bg-[#0B0B0D] p-6 flex flex-col items-center">
                <p className="text-xs font-medium text-zinc-300 mb-4 self-start">
                  Matching Display Preview
                </p>
                <TftPreviewCanvas
                  design={design}
                  metadata={metadata}
                  isConnected={isConnected}
                  batteryPercent={batteryPercent}
                  scale={1.0}
                />
              </aside>
            )}
          </div>
        </div>
      )}

      {/* TAB A: ANDROID SOURCE CODE */}
      {activeTab === 'android' && (
        <div className="space-y-4">
          <div className="border border-white/10 rounded-xl bg-[#0B0B0D] p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Complete Android Studio Kotlin + Jetpack Compose Project
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                {androidFiles.length} source files including Gradle config, AndroidManifest, BleManager, MediaSessionListenerService, and active ESP32 bundle.
              </p>
            </div>
            <button
              onClick={handleDownloadAndroidZip}
              disabled={zipBusy}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-[#1ED760] text-black hover:bg-[#16c957] disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Archive className="w-3.5 h-3.5" />
              {zipBusy ? 'Packaging ZIP...' : 'Download Full Android ZIP'}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-4 border border-white/10 rounded-xl bg-[#0B0B0D] overflow-hidden">
              <div className="px-4 py-2.5 border-b border-white/10 text-xs font-medium text-zinc-400">
                Project Files
              </div>
              <div className="divide-y divide-white/5 max-h-[560px] overflow-y-auto">
                {androidFiles.map((file) => {
                  const active = file.path === selectedAndroidFile.path;
                  return (
                    <button
                      key={file.path}
                      onClick={() => setSelectedAndroidPath(file.path)}
                      className={`w-full text-left px-4 py-2.5 transition-colors ${
                        active ? 'bg-[#1ED760]/12 text-white' : 'text-zinc-400 hover:bg-white/[0.03] hover:text-zinc-200'
                      }`}
                    >
                      <p className="text-xs font-mono truncate">{file.path.split('/').pop()}</p>
                      <p className="text-[11px] text-zinc-500 truncate mt-0.5">{file.path}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-8 border border-white/10 rounded-xl bg-[#0B0B0D] overflow-hidden">
              <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-mono text-zinc-100 truncate">{selectedAndroidFile.path}</p>
                  <p className="text-[11px] text-zinc-500">{selectedAndroidFile.description}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleCopy(selectedAndroidFile.path, selectedAndroidFile.content)}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-white/15 text-zinc-200 hover:bg-white/5 inline-flex items-center gap-1.5"
                  >
                    {copiedKey === selectedAndroidFile.path ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedKey === selectedAndroidFile.path ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    onClick={() =>
                      triggerDownload(selectedAndroidFile.path.split('/').pop() ?? 'file.txt', selectedAndroidFile.content)
                    }
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-white/15 text-zinc-200 hover:bg-white/5 inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                </div>
              </div>
              <pre className="p-4 bg-black text-[11.5px] font-mono text-zinc-200 overflow-x-auto max-h-[520px] leading-relaxed">
                {selectedAndroidFile.content}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* TAB C: DISPLAY DESIGN CODE */}
      {activeTab === 'display' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="border border-white/10 rounded-xl bg-[#0B0B0D] overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <span className="text-xs font-mono text-zinc-200">keychain_display_config.h</span>
              <div className="flex gap-2">
                <button
                  onClick={() => handleCopy('header', displayHeader)}
                  className="px-2.5 py-1 text-xs rounded border border-white/15 text-zinc-200 hover:bg-white/5"
                >
                  {copiedKey === 'header' ? 'Copied' : 'Copy'}
                </button>
                <button
                  onClick={() => triggerDownload('keychain_display_config.h', displayHeader)}
                  className="px-2.5 py-1 text-xs rounded border border-white/15 text-zinc-200 hover:bg-white/5"
                >
                  Download
                </button>
              </div>
            </div>
            <pre className="p-4 bg-black text-[11.5px] font-mono text-zinc-200 overflow-x-auto max-h-[500px] leading-relaxed">
              {displayHeader}
            </pre>
          </section>

          <section className="border border-white/10 rounded-xl bg-[#0B0B0D] overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <span className="text-xs font-mono text-zinc-200">design_preset.json</span>
              <div className="flex gap-2">
                <button
                  onClick={() => handleCopy('json', designJson)}
                  className="px-2.5 py-1 text-xs rounded border border-white/15 text-zinc-200 hover:bg-white/5"
                >
                  {copiedKey === 'json' ? 'Copied' : 'Copy'}
                </button>
                <button
                  onClick={() => triggerDownload(`design_${safeSlug}.json`, designJson, 'application/json')}
                  className="px-2.5 py-1 text-xs rounded border border-white/15 text-zinc-200 hover:bg-white/5"
                >
                  Download
                </button>
              </div>
            </div>
            <pre className="p-4 bg-black text-[11.5px] font-mono text-[#86EFAC] overflow-x-auto max-h-[500px] leading-relaxed">
              {designJson}
            </pre>
          </section>
        </div>
      )}

      {/* TAB D: BLE CONFIGURATION */}
      {activeTab === 'ble' && (
        <div className="border border-white/10 rounded-xl bg-[#0B0B0D] p-6 space-y-6">
          <div>
            <h2 className="text-base font-semibold text-white">BLE GATT Architecture &amp; JSON Protocol</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Immutable identifiers shared between the Android APK, Web Bluetooth client, and ESP32-C3 firmware.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-lg bg-black border border-white/10 space-y-1">
              <p className="text-zinc-500">Device Name</p>
              <p className="font-mono text-white">{BLE_CONFIG.deviceName}</p>
            </div>
            <div className="p-4 rounded-lg bg-black border border-white/10 space-y-1">
              <p className="text-zinc-500">GATT Roles</p>
              <p className="text-zinc-200">{BLE_CONFIG.rolePhone} ↔ {BLE_CONFIG.roleEsp32}</p>
            </div>
            <div className="p-4 rounded-lg bg-black border border-white/10 space-y-1 sm:col-span-2">
              <p className="text-zinc-500">Service UUID</p>
              <p className="font-mono text-[#1ED760] break-all">{BLE_CONFIG.serviceUuid}</p>
            </div>
            <div className="p-4 rounded-lg bg-black border border-white/10 space-y-1 sm:col-span-2">
              <p className="text-zinc-500">Characteristic UUID (PROPERTY_WRITE | PROPERTY_WRITE_NR | PROPERTY_READ)</p>
              <p className="font-mono text-[#1ED760] break-all">{BLE_CONFIG.characteristicUuid}</p>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-zinc-300">Required UTF-8 JSON Payload Format</p>
            <pre className="p-4 rounded-lg bg-black border border-white/10 text-xs font-mono text-[#86EFAC] overflow-x-auto">
{`{
  "title": "Song Name",
  "artist": "Artist Name",
  "album": "Album Name",
  "position": 65,
  "duration": 200,
  "playing": true
}`}
            </pre>
            <p className="text-xs text-zinc-500">
              Recommended MTU: {BLE_CONFIG.recommendedMtu} bytes · Max payload enforced by ESP32 buffer: {BLE_CONFIG.maxJsonPayloadBytes - 1} bytes.
            </p>
          </div>
        </div>
      )}

      {/* TAB E: REQUIRED LIBRARIES */}
      {activeTab === 'libraries' && (
        <div className="border border-white/10 rounded-xl bg-[#0B0B0D] p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-white">Required Libraries &amp; Version Targets</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Install these exact compatible versions before compiling in Arduino IDE or Android Studio.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-zinc-500">
                  <th className="py-2.5 pr-4 font-medium">Platform</th>
                  <th className="py-2.5 pr-4 font-medium">Library</th>
                  <th className="py-2.5 pr-4 font-medium">Target Version</th>
                  <th className="py-2.5 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {REQUIRED_LIBRARIES.map((lib) => (
                  <tr key={lib.name} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-4 text-zinc-400 whitespace-nowrap">{lib.platform}</td>
                    <td className="py-3 pr-4 font-medium text-zinc-100">{lib.name}</td>
                    <td className="py-3 pr-4 font-mono text-[#1ED760] whitespace-nowrap">{lib.version}</td>
                    <td className="py-3 text-zinc-400">{lib.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB F: INSTALLATION INSTRUCTIONS */}
      {activeTab === 'install' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="border border-white/10 rounded-xl bg-[#0B0B0D] p-6 space-y-4">
            <h2 className="text-base font-semibold text-white">01. Flash ESP32-C3 Mini (Arduino IDE)</h2>
            <ol className="space-y-3 text-sm text-zinc-300 list-decimal list-inside leading-relaxed">
              <li>
                Open <span className="text-white">Arduino IDE 2.x</span> and add Espressif&apos;s board manager URL.
                Install <span className="font-mono text-xs text-zinc-100">esp32 by Espressif Systems (3.0.x+)</span>.
              </li>
              <li>
                In Library Manager, install <span className="font-mono text-xs text-zinc-100">Adafruit GFX Library</span>,{' '}
                <span className="font-mono text-xs text-zinc-100">Adafruit ST7735 and ST7789 Library</span>, and{' '}
                <span className="font-mono text-xs text-zinc-100">ArduinoJson (7.1.x+)</span>. Do not install TFT_eSPI.
              </li>
              <li>
                Confirm wiring matches the locked pins: SCLK=GPIO {HARDWARE_CONFIG.pins.SCLK}, MOSI=GPIO{' '}
                {HARDWARE_CONFIG.pins.MOSI}, CS=GPIO {HARDWARE_CONFIG.pins.CS}, DC=GPIO {HARDWARE_CONFIG.pins.DC},
                RST=GPIO {HARDWARE_CONFIG.pins.RST}.
              </li>
              <li>
                Select board <span className="font-mono text-xs text-zinc-100">ESP32C3 Dev Module</span> and enable{' '}
                <span className="font-mono text-xs text-zinc-100">USB CDC On Boot</span> to view Serial Monitor logs at 115200 baud.
              </li>
              <li>
                Download your `.ino` file from tab <span className="text-white">B. ESP32 Firmware</span>, open it inside
                a matching folder name, click Verify, and Upload.
              </li>
            </ol>
          </section>

          <section className="border border-white/10 rounded-xl bg-[#0B0B0D] p-6 space-y-4">
            <h2 className="text-base font-semibold text-white">02. Build Android Companion APK</h2>
            <ol className="space-y-3 text-sm text-zinc-300 list-decimal list-inside leading-relaxed">
              <li>
                Click <span className="text-white">Download Full Android ZIP</span> under tab{' '}
                <span className="text-white">A. Android Source</span> and extract the archive.
              </li>
              <li>
                Open the <span className="font-mono text-xs text-zinc-100">SpotifyKeychainConnectV4</span> folder in
                Android Studio (Ladybug or newer) with JDK 17 configured.
              </li>
              <li>
                Wait for Gradle Sync to finish downloading Compose BOM 2024.09.02 and AndroidX libraries.
              </li>
              <li>
                Run <span className="font-mono text-xs text-zinc-100">Build → Build APK(s)</span> or install directly onto
                your Android 8.0+ device over USB debugging.
              </li>
              <li>
                Grant <span className="text-white">Nearby Devices</span> permission for BLE scanning and enable{' '}
                <span className="text-white">Spotify Keychain Media Listener</span> in Notification Access settings so
                <span className="font-mono text-xs text-zinc-100"> MediaSessionManager</span> can stream live Spotify metadata.
              </li>
            </ol>
          </section>
        </div>
      )}
    </div>
  );
}
