import { BLE_CONFIG, BLE_ERROR_CATALOG } from '../constants/hardware';
import {
  BleConnectionLogEntry,
  BleDeviceState,
  BleErrorCode,
  BleErrorInfo,
  MusicMetadata,
} from '../types/keychain';

interface WebBluetoothCharacteristic {
  uuid: string;
  properties: {
    write: boolean;
    writeWithoutResponse: boolean;
    read: boolean;
  };
  writeValueWithResponse?: (value: BufferSource) => Promise<void>;
  writeValueWithoutResponse?: (value: BufferSource) => Promise<void>;
  writeValue?: (value: BufferSource) => Promise<void>;
}

interface WebBluetoothService {
  uuid: string;
  getCharacteristic: (uuid: string) => Promise<WebBluetoothCharacteristic>;
}

interface WebBluetoothRemoteGATTServer {
  connected: boolean;
  connect: () => Promise<WebBluetoothRemoteGATTServer>;
  disconnect: () => void;
  getPrimaryService: (uuid: string) => Promise<WebBluetoothService>;
}

interface WebBluetoothDevice extends EventTarget {
  id: string;
  name?: string;
  gatt?: WebBluetoothRemoteGATTServer;
}

interface RequestDeviceOptions {
  filters?: Array<{ name?: string; namePrefix?: string; services?: string[] }>;
  acceptAllDevices?: boolean;
  optionalServices?: string[];
}

interface NavigatorWithBluetooth extends Navigator {
  bluetooth?: {
    getAvailability?: () => Promise<boolean>;
    requestDevice: (options: RequestDeviceOptions) => Promise<WebBluetoothDevice>;
  };
}

type Listener = (state: BleDeviceState) => void;

const SERVICE_UUID = BLE_CONFIG.serviceUuid.toLowerCase();
const CHAR_UUID = BLE_CONFIG.characteristicUuid.toLowerCase();

function detectInIframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

function makeError(code: BleErrorCode, customMessage?: string, customRecovery?: string): BleErrorInfo {
  const base = BLE_ERROR_CATALOG.find((e) => e.code === code) ?? BLE_ERROR_CATALOG[0];
  return {
    code: base.code,
    title: base.title,
    message: customMessage ?? base.message,
    recovery: customRecovery ?? base.recovery,
    timestamp: new Date().toLocaleTimeString(),
  };
}

function nowTime(): string {
  return new Date().toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

class KeychainBleService {
  private device: WebBluetoothDevice | null = null;
  private server: WebBluetoothRemoteGATTServer | null = null;
  private characteristic: WebBluetoothCharacteristic | null = null;
  private listeners = new Set<Listener>();
  private manualDisconnect = false;
  private reconnectTimer: number | null = null;
  private maxReconnectAttempts = 3;

  private state: BleDeviceState = {
    status: 'disconnected',
    deviceName: null,
    deviceId: null,
    serviceVerified: false,
    characteristicVerified: false,
    supportsWrite: false,
    supportsWriteWithoutResponse: false,
    lastError: null,
    lastSentAt: null,
    lastPayloadBytes: 0,
    packetsSent: 0,
    autoReconnect: true,
    preferredWriteMode: 'auto',
    reconnectAttempt: 0,
    isSupported: typeof navigator !== 'undefined' && 'bluetooth' in navigator,
    isSecureContext: typeof window !== 'undefined' ? window.isSecureContext : false,
    isInIframe: detectInIframe(),
    permissionsPolicyBlocked: false,
    logs: [],
  };

  private emit(): void {
    const snapshot: BleDeviceState = { ...this.state, logs: [...this.state.logs] };
    this.listeners.forEach((fn) => fn(snapshot));
  }

  private addLog(level: BleConnectionLogEntry['level'], message: string): void {
    const entry: BleConnectionLogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: nowTime(),
      level,
      message,
    };
    this.state.logs = [entry, ...this.state.logs].slice(0, 60);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener({ ...this.state, logs: [...this.state.logs] });
    return () => {
      this.listeners.delete(listener);
    };
  }

  getState(): BleDeviceState {
    return { ...this.state, logs: [...this.state.logs] };
  }

  setPreferences(opts: {
    autoReconnect?: boolean;
    preferredWriteMode?: 'auto' | 'with-response' | 'without-response';
    maxReconnectAttempts?: number;
  }): void {
    if (typeof opts.autoReconnect === 'boolean') {
      this.state.autoReconnect = opts.autoReconnect;
    }
    if (opts.preferredWriteMode) {
      this.state.preferredWriteMode = opts.preferredWriteMode;
    }
    if (typeof opts.maxReconnectAttempts === 'number') {
      this.maxReconnectAttempts = Math.max(1, Math.min(8, opts.maxReconnectAttempts));
    }
    this.emit();
  }

  clearLogs(): void {
    this.state.logs = [];
    this.emit();
  }

  clearError(): void {
    this.state.lastError = null;
    if (this.state.status === 'error') {
      this.state.status = 'disconnected';
    }
    this.emit();
  }

  private onDisconnected = (): void => {
    this.characteristic = null;
    this.server = null;
    this.state.serviceVerified = false;
    this.state.characteristicVerified = false;
    this.state.supportsWrite = false;
    this.state.supportsWriteWithoutResponse = false;

    if (this.manualDisconnect) {
      this.state.status = 'disconnected';
      this.addLog('info', 'Disconnected from Spotify_Keychain manually.');
      this.emit();
      return;
    }

    this.state.lastError = makeError('BLE_DISCONNECTED');
    this.addLog('warning', 'GATT link dropped unexpectedly.');

    if (this.state.autoReconnect && this.device && this.state.reconnectAttempt < this.maxReconnectAttempts) {
      this.scheduleReconnect();
    } else {
      this.state.status = 'disconnected';
      this.emit();
    }
  };

  private scheduleReconnect(): void {
    this.clearReconnectTimer();
    const attempt = this.state.reconnectAttempt + 1;
    this.state.reconnectAttempt = attempt;
    this.state.status = 'reconnecting';
    const delayMs = 1500 * attempt;
    this.addLog(
      'info',
      `Scheduling reconnect attempt ${attempt}/${this.maxReconnectAttempts} in ${(delayMs / 1000).toFixed(1)}s...`
    );
    this.emit();

    this.reconnectTimer = window.setTimeout(() => {
      if (!this.manualDisconnect && this.device) {
        void this.connectGatt(this.device, 1);
      }
    }, delayMs);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  /**
   * Starts a real Web Bluetooth scan.
   * CRITICAL: Calls navigator.bluetooth.requestDevice() synchronously inside the
   * click handler without awaiting getAvailability() first, preserving Chrome's
   * transient user activation requirement.
   */
  async scanAndConnect(acceptAll = false): Promise<void> {
    this.manualDisconnect = false;
    this.clearReconnectTimer();
    this.state.reconnectAttempt = 0;

    const nav = navigator as NavigatorWithBluetooth;
    if (!nav.bluetooth || !window.isSecureContext) {
      const err = makeError(
        'UNSUPPORTED_PLATFORM',
        !window.isSecureContext
          ? 'Web Bluetooth requires a secure HTTPS context.'
          : 'This browser does not support Web Bluetooth (navigator.bluetooth is undefined).',
        'Open this app in Chrome on Android 6.0+ or Desktop Chrome/Edge over HTTPS, or build the included Kotlin APK in Android Studio.'
      );
      this.state.status = 'error';
      this.state.lastError = err;
      this.addLog('error', err.message);
      this.emit();
      return;
    }

    // Build OR-filters matching name, prefix, OR service UUID so ESP32-C3 devices
    // that split the 128-bit UUID into scan response still appear in the picker.
    const requestOptions: RequestDeviceOptions = acceptAll
      ? {
          acceptAllDevices: true,
          optionalServices: [SERVICE_UUID],
        }
      : {
          filters: [
            { name: BLE_CONFIG.deviceName },
            { namePrefix: 'Spotify' },
            { services: [SERVICE_UUID] },
          ],
          optionalServices: [SERVICE_UUID],
        };

    // Invoke requestDevice immediately BEFORE any async emit/await work
    let devicePromise: Promise<WebBluetoothDevice>;
    try {
      devicePromise = nav.bluetooth.requestDevice(requestOptions);
    } catch (syncError) {
      const msg = syncError instanceof Error ? syncError.message : String(syncError);
      const isPolicy = /permissions policy|disallowed by/i.test(msg);
      if (isPolicy) {
        this.state.permissionsPolicyBlocked = true;
      }
      const err = isPolicy
        ? makeError(
            'PERMISSION_DENIED',
            'Web Bluetooth is blocked inside this embedded preview iframe by the browser Permissions Policy.',
            'Click "Open App in New Tab" in the Devices tab so Chrome can grant Bluetooth access directly to the standalone page.'
          )
        : makeError('PERMISSION_DENIED', msg);
      this.state.status = 'error';
      this.state.lastError = err;
      this.addLog('error', `${err.title}: ${msg}`);
      this.emit();
      return;
    }

    this.state.status = 'scanning';
    this.state.lastError = null;
    this.addLog(
      'info',
      acceptAll
        ? 'Opening BLE chooser showing all nearby peripherals...'
        : `Scanning for ${BLE_CONFIG.deviceName} (by name, prefix, or service UUID)...`
    );
    this.emit();

    try {
      const device = await devicePromise;

      if (this.device) {
        this.device.removeEventListener('gattserverdisconnected', this.onDisconnected);
      }
      this.device = device;
      this.device.addEventListener('gattserverdisconnected', this.onDisconnected);
      this.state.deviceName = device.name ?? 'Unnamed BLE Peripheral';
      this.state.deviceId = device.id;
      this.state.permissionsPolicyBlocked = false;
      this.addLog('info', `Selected peripheral: "${this.state.deviceName}" (${device.id.slice(0, 10)}...).`);

      await this.connectGatt(device, 2);
    } catch (rawError) {
      const errName = rawError instanceof Error ? rawError.name : '';
      const errMsg = rawError instanceof Error ? rawError.message : String(rawError);

      let mapped: BleErrorInfo;
      if (/permissions policy|disallowed by/i.test(errMsg)) {
        this.state.permissionsPolicyBlocked = true;
        mapped = makeError(
          'PERMISSION_DENIED',
          'Web Bluetooth is blocked inside this embedded preview iframe by the browser Permissions Policy.',
          'Click "Open App in New Tab" below to run the app outside the iframe where Chrome allows Bluetooth access.'
        );
      } else if (errName === 'NotFoundError') {
        mapped = /cancel/i.test(errMsg)
          ? makeError(
              'PERMISSION_DENIED',
              'Bluetooth device chooser was cancelled before selecting Spotify_Keychain.',
              'If your keychain did not show up in the list, try "Scan All Nearby Devices" and check that the ESP32-C3 is powered and not paired to another phone.'
            )
          : makeError(
              'DEVICE_NOT_FOUND',
              `No device matched (${errMsg || 'NotFoundError'}).`,
              'Try "Scan All Nearby Devices" to inspect every advertising BLE peripheral, and confirm the ESP32-C3 is not currently connected to another app.'
            );
      } else if (errName === 'SecurityError' || errName === 'NotAllowedError') {
        mapped = makeError(
          'PERMISSION_DENIED',
          `Browser blocked Bluetooth access (${errName}: ${errMsg}).`,
          'Grant Bluetooth / Nearby Devices permission in browser settings, or open the app in a standalone tab.'
        );
      } else if (errName === 'NotSupportedError') {
        mapped = makeError('UNSUPPORTED_PLATFORM', errMsg || undefined);
      } else {
        mapped = makeError('BLUETOOTH_DISABLED', `${errName ? `${errName}: ` : ''}${errMsg}`);
      }

      this.state.status = 'error';
      this.state.lastError = mapped;
      this.addLog('error', `${mapped.title}: ${errMsg || errName}`);
      this.emit();
    }
  }

  private async connectGatt(device: WebBluetoothDevice, retriesLeft: number): Promise<void> {
    if (!device.gatt) {
      const err = makeError('SERVICE_UNAVAILABLE', 'Selected device does not expose a GATT server.');
      this.state.status = 'error';
      this.state.lastError = err;
      this.addLog('error', err.message);
      this.emit();
      return;
    }

    this.state.status = 'connecting';
    this.emit();

    let timeoutHandle: number | null = null;
    try {
      const connectPromise = device.gatt.connect();
      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutHandle = window.setTimeout(() => reject(new Error('TIMEOUT')), 15_000);
      });

      const server = await Promise.race([connectPromise, timeoutPromise]);
      if (timeoutHandle !== null) window.clearTimeout(timeoutHandle);

      this.server = server;
      this.state.status = 'discovering';
      this.addLog('info', 'GATT server connected. Verifying service UUID...');
      this.emit();

      // Brief settle delay improves ESP32-C3 GATT discovery reliability on Android Chrome
      await new Promise((resolve) => window.setTimeout(resolve, 250));

      let service: WebBluetoothService;
      try {
        service = await server.getPrimaryService(SERVICE_UUID);
      } catch (svcErr) {
        const detail = svcErr instanceof Error ? svcErr.message : String(svcErr);
        this.state.serviceVerified = false;
        this.state.status = 'error';
        const err = makeError(
          'SERVICE_UNAVAILABLE',
          `Connected to "${device.name ?? 'device'}", but service ${SERVICE_UUID} was not found (${detail}).`,
          'Flash the latest firmware from Firmware Generator or confirm this peripheral is your Spotify_Keychain ESP32-C3.'
        );
        this.state.lastError = err;
        this.addLog('error', err.message);
        try {
          server.disconnect();
        } catch {
          // Ignore disconnect cleanup error
        }
        this.emit();
        return;
      }

      if (service.uuid.toLowerCase() !== SERVICE_UUID) {
        this.state.serviceVerified = false;
        this.state.status = 'error';
        const err = makeError('SERVICE_UNAVAILABLE');
        this.state.lastError = err;
        this.addLog('error', err.message);
        server.disconnect();
        this.emit();
        return;
      }
      this.state.serviceVerified = true;
      this.addLog('info', 'Service UUID verified. Checking characteristic UUID...');
      this.emit();

      let characteristic: WebBluetoothCharacteristic;
      try {
        characteristic = await service.getCharacteristic(CHAR_UUID);
      } catch (chrErr) {
        const detail = chrErr instanceof Error ? chrErr.message : String(chrErr);
        this.state.characteristicVerified = false;
        this.state.status = 'error';
        const err = makeError(
          'CHARACTERISTIC_UNAVAILABLE',
          `Service verified, but characteristic ${CHAR_UUID} was not found (${detail}).`
        );
        this.state.lastError = err;
        this.addLog('error', err.message);
        server.disconnect();
        this.emit();
        return;
      }

      const canWrite = Boolean(characteristic.properties.write);
      const canWriteNr = Boolean(characteristic.properties.writeWithoutResponse);
      if (characteristic.uuid.toLowerCase() !== CHAR_UUID || (!canWrite && !canWriteNr)) {
        this.state.characteristicVerified = false;
        this.state.status = 'error';
        const err = makeError('CHARACTERISTIC_UNAVAILABLE');
        this.state.lastError = err;
        this.addLog('error', err.message);
        server.disconnect();
        this.emit();
        return;
      }

      this.characteristic = characteristic;
      this.state.characteristicVerified = true;
      this.state.supportsWrite = canWrite;
      this.state.supportsWriteWithoutResponse = canWriteNr;
      this.state.reconnectAttempt = 0;
      this.state.lastError = null;
      this.state.status = 'connected';
      this.addLog(
        'info',
        `Connected & verified. Write: ${canWrite ? 'Yes' : 'No'}, WriteWithoutResponse: ${canWriteNr ? 'Yes' : 'No'}.`
      );
      this.emit();
    } catch (rawError) {
      if (timeoutHandle !== null) window.clearTimeout(timeoutHandle);
      const message = rawError instanceof Error ? rawError.message : String(rawError);

      // Retry transient GATT connect drops common on ESP32-C3 chips
      if (retriesLeft > 0 && !this.manualDisconnect && message !== 'TIMEOUT') {
        this.addLog('warning', `Transient GATT error (${message}). Retrying handshake...`);
        this.emit();
        await new Promise((resolve) => window.setTimeout(resolve, 600));
        await this.connectGatt(device, retriesLeft - 1);
        return;
      }

      const err =
        message === 'TIMEOUT'
          ? makeError('CONNECTION_TIMEOUT')
          : makeError(
              'BLE_DISCONNECTED',
              `GATT handshake failed: ${message}`,
              'Press the EN/RST button on the ESP32-C3 Mini, move within 2m, and try connecting again.'
            );
      this.state.status = 'error';
      this.state.lastError = err;
      this.addLog('error', err.message);
      this.emit();
    }
  }

  disconnect(): void {
    this.manualDisconnect = true;
    this.clearReconnectTimer();
    if (this.server && this.server.connected) {
      this.server.disconnect();
    } else {
      this.characteristic = null;
      this.server = null;
      this.state.serviceVerified = false;
      this.state.characteristicVerified = false;
      this.state.supportsWrite = false;
      this.state.supportsWriteWithoutResponse = false;
      this.state.status = 'disconnected';
      this.addLog('info', 'BLE link closed.');
      this.emit();
    }
  }

  validateJsonPayload(jsonString: string): { ok: boolean; error?: BleErrorInfo; bytes: number } {
    const encoder = new TextEncoder();
    const bytes = encoder.encode(jsonString).byteLength;

    if (bytes === 0 || bytes >= BLE_CONFIG.maxJsonPayloadBytes) {
      return {
        ok: false,
        bytes,
        error: makeError(
          'INVALID_JSON',
          `Payload size (${bytes} bytes) must be between 1 and ${BLE_CONFIG.maxJsonPayloadBytes - 1} bytes.`
        ),
      };
    }

    try {
      const parsed = JSON.parse(jsonString) as Record<string, unknown>;
      const valid =
        typeof parsed.title === 'string' &&
        typeof parsed.artist === 'string' &&
        typeof parsed.album === 'string' &&
        typeof parsed.position === 'number' &&
        parsed.position >= 0 &&
        typeof parsed.duration === 'number' &&
        parsed.duration >= 0 &&
        typeof parsed.playing === 'boolean';

      if (!valid) {
        return {
          ok: false,
          bytes,
          error: makeError(
            'INVALID_JSON',
            'Required fields: title/artist/album (string), position/duration (non-negative number), playing (boolean).'
          ),
        };
      }
      return { ok: true, bytes };
    } catch {
      return {
        ok: false,
        bytes,
        error: makeError('INVALID_JSON', 'Payload is not valid UTF-8 JSON syntax.'),
      };
    }
  }

  async sendMetadata(metadata: MusicMetadata): Promise<boolean> {
    if (!metadata.title.trim() && !metadata.artist.trim()) {
      const err = makeError('MISSING_METADATA');
      this.state.lastError = err;
      this.addLog('warning', err.message);
      this.emit();
      return false;
    }

    const payload = JSON.stringify({
      title: metadata.title.slice(0, 90),
      artist: metadata.artist.slice(0, 60),
      album: metadata.album.slice(0, 60),
      position: Math.max(0, Math.round(metadata.position)),
      duration: Math.max(0, Math.round(metadata.duration)),
      playing: Boolean(metadata.playing),
    });

    return this.sendRawJson(payload);
  }

  async sendRawJson(jsonString: string): Promise<boolean> {
    if (this.state.status !== 'connected' || !this.characteristic || !this.server?.connected) {
      const err = makeError('BLE_DISCONNECTED', 'Cannot transmit — no verified GATT connection is active.');
      this.state.lastError = err;
      this.addLog('warning', err.message);
      this.emit();
      return false;
    }

    const check = this.validateJsonPayload(jsonString);
    if (!check.ok) {
      this.state.lastError = check.error ?? makeError('INVALID_JSON');
      this.addLog('error', this.state.lastError.message);
      this.emit();
      return false;
    }

    const encoded = new TextEncoder().encode(jsonString);
    try {
      const mode = this.state.preferredWriteMode;
      const preferNoResp =
        (mode === 'without-response' && this.state.supportsWriteWithoutResponse) ||
        (mode === 'auto' && this.state.supportsWriteWithoutResponse);

      if (preferNoResp && typeof this.characteristic.writeValueWithoutResponse === 'function') {
        await this.characteristic.writeValueWithoutResponse(encoded);
      } else if (typeof this.characteristic.writeValueWithResponse === 'function' && this.state.supportsWrite) {
        await this.characteristic.writeValueWithResponse(encoded);
      } else if (typeof this.characteristic.writeValue === 'function') {
        await this.characteristic.writeValue(encoded);
      } else {
        throw new Error('No writable GATT method exposed by browser.');
      }

      this.state.packetsSent += 1;
      this.state.lastSentAt = nowTime();
      this.state.lastPayloadBytes = check.bytes;
      this.state.lastError = null;
      this.addLog('info', `Sent ${check.bytes} bytes JSON to ${this.state.deviceName ?? BLE_CONFIG.deviceName}.`);
      this.emit();
      return true;
    } catch (rawError) {
      const msg = rawError instanceof Error ? rawError.message : String(rawError);
      const err = makeError('BLE_DISCONNECTED', `GATT write failed: ${msg}`);
      this.state.lastError = err;
      this.addLog('error', err.message);
      this.emit();
      return false;
    }
  }
}

export const bleService = new KeychainBleService();
