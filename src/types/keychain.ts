export type AppView =
  | 'home'
  | 'music'
  | 'devices'
  | 'design'
  | 'firmware'
  | 'settings';

export type ThemeId =
  | 'spotify-classic'
  | 'amoled-black'
  | 'neon-green'
  | 'cyberpunk'
  | 'retro-walkman'
  | 'minimal-player'
  | 'rgb-gaming'
  | 'custom';

export type ProgressBarStyle =
  | 'rounded'
  | 'bar'
  | 'segmented'
  | 'wave'
  | 'minimal'
  | 'glow';

export type AnimationStyle =
  | 'bars'
  | 'pulse-ring'
  | 'marquee'
  | 'particles'
  | 'none';

export type TextAlignment = 'left' | 'center';

export interface DisplayDesignConfig {
  themeId: ThemeId;
  themeName: string;
  backgroundColor: string;
  surfaceColor: string;
  textColor: string;
  secondaryTextColor: string;
  accentColor: string;
  progressBarColor: string;
  progressTrackColor: string;
  progressBarStyle: ProgressBarStyle;
  progressBarY: number;
  progressBarHeight: number;
  titleY: number;
  titleFontSize: 2 | 3;
  titleAlign: TextAlignment;
  artistY: number;
  artistFontSize: 1 | 2;
  artistAlign: TextAlignment;
  showAlbum: boolean;
  showBattery: boolean;
  showBluetooth: boolean;
  showClock: boolean;
  showPlaybackIcons: boolean;
  showTimeLabels: boolean;
  animationStyle: AnimationStyle;
  animationY: number;
  paddingX: number;
  layoutSpacing: number;
  cornerAccent: boolean;
  showBorderFrame: boolean;
  brightnessPercent: number;
}

export interface MusicMetadata {
  title: string;
  artist: string;
  album: string;
  position: number;
  duration: number;
  playing: boolean;
}

export interface FirmwareVersion {
  id: string;
  version: string;
  label: string;
  createdAt: string;
  designSnapshot: DisplayDesignConfig;
  code: string;
  isBackup?: boolean;
}

export type ValidationSeverity = 'pass' | 'warning' | 'fail';

export interface ValidationCheck {
  id: string;
  category: string;
  label: string;
  severity: ValidationSeverity;
  detail: string;
}

export interface ValidationReport {
  checks: ValidationCheck[];
  passedCount: number;
  warningCount: number;
  failedCount: number;
  estimatedSramBytes: number;
  estimatedFlashPercent: number;
  esp32CoreTarget: string;
  arduinoJsonTarget: string;
  adafruitGfxTarget: string;
  adafruitSt7789Target: string;
  staticOnlyNotice: string;
}

export type BleConnectionStatus =
  | 'disconnected'
  | 'scanning'
  | 'connecting'
  | 'discovering'
  | 'connected'
  | 'reconnecting'
  | 'error';

export type BleErrorCode =
  | 'BLUETOOTH_DISABLED'
  | 'PERMISSION_DENIED'
  | 'DEVICE_NOT_FOUND'
  | 'CONNECTION_TIMEOUT'
  | 'SERVICE_UNAVAILABLE'
  | 'CHARACTERISTIC_UNAVAILABLE'
  | 'INVALID_JSON'
  | 'MISSING_METADATA'
  | 'BLE_DISCONNECTED'
  | 'UNSUPPORTED_PLATFORM';

export interface BleErrorInfo {
  code: BleErrorCode;
  title: string;
  message: string;
  recovery: string;
  timestamp: string;
}

export interface BleConnectionLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warning' | 'error';
  message: string;
}

export interface BleDeviceState {
  status: BleConnectionStatus;
  deviceName: string | null;
  deviceId: string | null;
  serviceVerified: boolean;
  characteristicVerified: boolean;
  supportsWrite: boolean;
  supportsWriteWithoutResponse: boolean;
  lastError: BleErrorInfo | null;
  lastSentAt: string | null;
  lastPayloadBytes: number;
  packetsSent: number;
  autoReconnect: boolean;
  preferredWriteMode: 'auto' | 'with-response' | 'without-response';
  reconnectAttempt: number;
  isSupported: boolean;
  isSecureContext: boolean;
  isInIframe: boolean;
  permissionsPolicyBlocked: boolean;
  logs: BleConnectionLogEntry[];
}

export interface AndroidProjectFile {
  path: string;
  language: 'kotlin' | 'xml' | 'gradle' | 'properties' | 'markdown';
  description: string;
  content: string;
}

export interface AppSettings {
  autoReconnect: boolean;
  preferredWriteMode: 'auto' | 'with-response' | 'without-response';
  maxReconnectAttempts: number;
  showPixelGrid: boolean;
  simulatedBatteryPercent: number;
}
