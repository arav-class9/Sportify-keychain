import { useEffect, useMemo, useState } from 'react';
import {
  Bluetooth,
  Code2,
  Home,
  Music,
  Palette,
  Settings,
} from 'lucide-react';
import { BLE_CONFIG, HARDWARE_CONFIG, THEME_PRESETS } from './constants/hardware';
import { generateEsp32Firmware } from './generators/esp32Firmware';
import { validateEsp32Firmware } from './generators/firmwareValidator';
import { bleService } from './services/bleService';
import {
  AppSettings,
  AppView,
  BleDeviceState,
  DisplayDesignConfig,
  FirmwareVersion,
  MusicMetadata,
  ThemeId,
} from './types/keychain';
import { DesignStudioView } from './components/views/DesignStudioView';
import { DevicesView } from './components/views/DevicesView';
import { FirmwareView } from './components/views/FirmwareView';
import { HomeView } from './components/views/HomeView';
import { MusicView } from './components/views/MusicView';
import { SettingsView } from './components/views/SettingsView';

const STORAGE_KEY_DESIGN = 'skc_v4_design';
const STORAGE_KEY_VERSIONS = 'skc_v4_versions';
const STORAGE_KEY_BACKUP = 'skc_v4_backup_id';
const STORAGE_KEY_SETTINGS = 'skc_v4_settings';

const DEFAULT_SETTINGS: AppSettings = {
  autoReconnect: true,
  preferredWriteMode: 'auto',
  maxReconnectAttempts: 3,
  showPixelGrid: false,
  simulatedBatteryPercent: 88,
};

const EMPTY_METADATA: MusicMetadata = {
  title: '',
  artist: '',
  album: '',
  position: 0,
  duration: 0,
  playing: false,
};

const NAV_ITEMS: { id: AppView; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'music', label: 'Music', icon: Music },
  { id: 'devices', label: 'Devices', icon: Bluetooth },
  { id: 'design', label: 'Design Studio', icon: Palette },
  { id: 'firmware', label: 'Firmware Generator', icon: Code2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('home');
  const [design, setDesign] = useState<DisplayDesignConfig>(() =>
    loadJson<DisplayDesignConfig>(STORAGE_KEY_DESIGN, THEME_PRESETS['spotify-classic'])
  );
  const [metadata, setMetadata] = useState<MusicMetadata>(EMPTY_METADATA);
  const [versions, setVersions] = useState<FirmwareVersion[]>(() =>
    loadJson<FirmwareVersion[]>(STORAGE_KEY_VERSIONS, [])
  );
  const [backupVersionId, setBackupVersionId] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEY_BACKUP);
    } catch {
      return null;
    }
  });
  const [settings, setSettings] = useState<AppSettings>(() =>
    loadJson<AppSettings>(STORAGE_KEY_SETTINGS, DEFAULT_SETTINGS)
  );
  const [bleState, setBleState] = useState<BleDeviceState>(() => bleService.getState());
  const [regenSeed, setRegenSeed] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToastMessage(message);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 2400);
  };

  // Subscribe to real Web Bluetooth service state
  useEffect(() => {
    return bleService.subscribe((next) => setBleState(next));
  }, []);

  // Push preferences to BLE service
  useEffect(() => {
    bleService.setPreferences({
      autoReconnect: settings.autoReconnect,
      preferredWriteMode: settings.preferredWriteMode,
      maxReconnectAttempts: settings.maxReconnectAttempts,
    });
  }, [settings.autoReconnect, settings.preferredWriteMode, settings.maxReconnectAttempts]);

  // Persist user design, history, backup id, and settings
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_DESIGN, JSON.stringify(design));
    } catch {
      // Storage quota unavailable
    }
  }, [design]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_VERSIONS, JSON.stringify(versions));
    } catch {
      // Storage quota unavailable
    }
  }, [versions]);

  useEffect(() => {
    try {
      if (backupVersionId) window.localStorage.setItem(STORAGE_KEY_BACKUP, backupVersionId);
      else window.localStorage.removeItem(STORAGE_KEY_BACKUP);
    } catch {
      // Storage quota unavailable
    }
  }, [backupVersionId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
    } catch {
      // Storage quota unavailable
    }
  }, [settings]);

  // Advance preview timer locally only when user explicitly toggled preview Playing
  useEffect(() => {
    if (!metadata.playing || (!metadata.title.trim() && !metadata.artist.trim())) return;
    const timer = window.setInterval(() => {
      setMetadata((prev) => {
        if (!prev.playing) return prev;
        if (prev.duration > 0 && prev.position >= prev.duration) {
          return { ...prev, position: 0 };
        }
        return { ...prev, position: prev.position + 1 };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [metadata.playing, metadata.title, metadata.artist]);

  // Live ESP32-C3 .ino generation and real-time static validation
  const firmwareCode = useMemo(() => {
    void regenSeed;
    return generateEsp32Firmware(design);
  }, [design, regenSeed]);

  const validation = useMemo(() => validateEsp32Firmware(firmwareCode), [firmwareCode]);

  const backupVersion = useMemo(
    () => versions.find((v) => v.id === backupVersionId) ?? null,
    [versions, backupVersionId]
  );

  const handleSelectTheme = (themeId: ThemeId) => {
    const preset = THEME_PRESETS[themeId];
    setDesign({ ...preset });
    showToast(`Theme switched to ${preset.themeName} — firmware updated`);
  };

  const handleUpdateDesign = (patch: Partial<DisplayDesignConfig>) => {
    setDesign((prev) => ({ ...prev, ...patch }));
  };

  const handleSaveVersion = (label?: string, markAsBackup = false) => {
    const nextNum = versions.length + 1;
    const version: FirmwareVersion = {
      id: `fw-${Date.now()}`,
      version: `v4.${nextNum}`,
      label: label ?? design.themeName,
      createdAt: new Date().toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      designSnapshot: { ...design },
      code: firmwareCode,
      isBackup: markAsBackup,
    };
    setVersions((prev) => [version, ...prev].slice(0, 20));
    if (markAsBackup) {
      setBackupVersionId(version.id);
      showToast(`Pinned working backup ${version.version}`);
    } else {
      showToast(`Saved firmware snapshot ${version.version}`);
    }
  };

  const handleRestoreVersion = (ver: FirmwareVersion) => {
    setDesign({ ...ver.designSnapshot });
    showToast(`Restored ${ver.version} (${ver.label})`);
  };

  const handleResetLocalData = () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY_DESIGN);
      window.localStorage.removeItem(STORAGE_KEY_VERSIONS);
      window.localStorage.removeItem(STORAGE_KEY_BACKUP);
      window.localStorage.removeItem(STORAGE_KEY_SETTINGS);
    } catch {
      // Ignore storage errors
    }
    setDesign(THEME_PRESETS['spotify-classic']);
    setVersions([]);
    setBackupVersionId(null);
    setSettings(DEFAULT_SETTINGS);
    setMetadata(EMPTY_METADATA);
    showToast('Local presets and history reset');
  };

  const handleConnect = () => {
    void bleService.scanAndConnect(false);
  };

  const handleConnectAll = () => {
    void bleService.scanAndConnect(true);
  };

  const handleDisconnect = () => {
    bleService.disconnect();
  };

  const currentNavLabel = NAV_ITEMS.find((i) => i.id === activeView)?.label ?? 'Home';
  const isConnected = bleState.status === 'connected';

  return (
    <div className="min-h-screen bg-black text-[#F4F4F5] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-white/10 bg-[#050506] sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-white/10">
          <button
            onClick={() => setActiveView('home')}
            className="text-[15px] font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Spotify Keychain
          </button>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeView === id;
            return (
              <button
                key={id}
                onClick={() => setActiveView(id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white/10 text-white'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#1ED760]' : 'text-zinc-500'}`} />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-5 border-t border-white/10 space-y-1.5 text-[11px] font-mono text-zinc-500 tabular-nums">
          <p className="text-zinc-300 font-sans font-medium text-xs">{HARDWARE_CONFIG.board}</p>
          <p>ST7789 · 240×320</p>
          <p>CLK 5 · MOSI 6 · CS 7</p>
          <p>DC 3 · RST 4 · MISO -1</p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Single-Row Top Header */}
        <header className="h-16 sticky top-0 z-20 bg-black/90 backdrop-blur-md border-b border-white/10 px-5 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="lg:hidden font-semibold text-white whitespace-nowrap shrink-0">
              Spotify Keychain
            </span>
            <span className="lg:hidden text-zinc-600" aria-hidden="true">/</span>
            <span className="text-zinc-200 font-medium truncate">{currentNavLabel}</span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={isConnected ? handleDisconnect : handleConnect}
              className={`px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2 ${
                isConnected
                  ? 'border border-[#1ED760]/40 bg-[#1ED760]/10 text-[#1ED760] hover:bg-[#1ED760]/15'
                  : 'bg-[#1ED760] text-black hover:bg-[#16c957]'
              }`}
            >
              <Bluetooth className="w-3.5 h-3.5" />
              {isConnected ? BLE_CONFIG.deviceName : 'Connect Keychain'}
            </button>
          </div>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 px-5 sm:px-8 py-7 pb-24 lg:pb-10 max-w-[1360px] w-full mx-auto">
          {activeView === 'home' && (
            <HomeView
              design={design}
              metadata={metadata}
              bleState={bleState}
              validation={validation}
              backupVersion={backupVersion}
              batteryPercent={settings.simulatedBatteryPercent}
              showPixelGrid={settings.showPixelGrid}
              onNavigate={setActiveView}
              onConnect={handleConnect}
              onDisconnect={handleDisconnect}
            />
          )}

          {activeView === 'music' && (
            <MusicView
              design={design}
              metadata={metadata}
              bleState={bleState}
              batteryPercent={settings.simulatedBatteryPercent}
              showPixelGrid={settings.showPixelGrid}
              onUpdateMetadata={setMetadata}
              onGoToFirmware={() => setActiveView('firmware')}
            />
          )}

          {activeView === 'devices' && (
            <DevicesView
              bleState={bleState}
              onConnect={handleConnect}
              onConnectAll={handleConnectAll}
              onDisconnect={handleDisconnect}
              onToggleAutoReconnect={(enabled) =>
                setSettings((prev) => ({ ...prev, autoReconnect: enabled }))
              }
            />
          )}

          {activeView === 'design' && (
            <DesignStudioView
              design={design}
              metadata={metadata}
              isConnected={isConnected}
              batteryPercent={settings.simulatedBatteryPercent}
              showPixelGrid={settings.showPixelGrid}
              onSelectTheme={handleSelectTheme}
              onUpdateDesign={handleUpdateDesign}
              onSaveVersion={() => handleSaveVersion(design.themeName, false)}
              onOpenFirmware={() => setActiveView('firmware')}
              onTogglePixelGrid={(value) =>
                setSettings((prev) => ({ ...prev, showPixelGrid: value }))
              }
            />
          )}

          {activeView === 'firmware' && (
            <FirmwareView
              design={design}
              metadata={metadata}
              firmwareCode={firmwareCode}
              validation={validation}
              versions={versions}
              backupVersionId={backupVersionId}
              isConnected={isConnected}
              batteryPercent={settings.simulatedBatteryPercent}
              onRegenerate={() => {
                setRegenSeed((n) => n + 1);
                showToast('Firmware regenerated & statically validated');
              }}
              onSaveVersion={handleSaveVersion}
              onRestoreVersion={handleRestoreVersion}
              onPinBackup={(id) => {
                setBackupVersionId(id);
                showToast('Working backup updated');
              }}
            />
          )}

          {activeView === 'settings' && (
            <SettingsView
              settings={settings}
              onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
              onResetLocalData={handleResetLocalData}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-20 bg-[#050506]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-6 h-16">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeView === id;
          return (
            <button
              key={id}
              onClick={() => setActiveView(id)}
              className={`flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                active ? 'text-[#1ED760]' : 'text-zinc-500'
              }`}
              aria-label={label}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-[54px]">{label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>

      {/* Subtle Action Toast */}
      {toastMessage && (
        <div className="fixed bottom-20 lg:bottom-6 right-6 z-30 px-4 py-2.5 rounded-lg bg-[#141418] border border-[#1ED760]/40 text-xs text-white shadow-xl">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
