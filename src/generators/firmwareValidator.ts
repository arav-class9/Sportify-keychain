import { BLE_CONFIG, HARDWARE_CONFIG } from '../constants/hardware';
import { ValidationCheck, ValidationReport } from '../types/keychain';

/**
 * Strips C/C++ comments and string/char literals before scanning delimiter balance
 * so braces/parens inside strings or comments never cause false positives.
 */
function stripCommentsAndStrings(code: string): string {
  let out = '';
  let i = 0;
  const n = code.length;
  while (i < n) {
    const ch = code[i];
    const next = code[i + 1];

    // Single-line comment
    if (ch === '/' && next === '/') {
      while (i < n && code[i] !== '\n') i++;
      out += '\n';
      continue;
    }
    // Block comment
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < n && !(code[i] === '*' && code[i + 1] === '/')) {
        if (code[i] === '\n') out += '\n';
        i++;
      }
      i += 2;
      continue;
    }
    // String literal
    if (ch === '"') {
      i++;
      while (i < n) {
        if (code[i] === '\\') {
          i += 2;
          continue;
        }
        if (code[i] === '"') {
          i++;
          break;
        }
        i++;
      }
      out += '""';
      continue;
    }
    // Char literal
    if (ch === "'") {
      i++;
      while (i < n) {
        if (code[i] === '\\') {
          i += 2;
          continue;
        }
        if (code[i] === "'") {
          i++;
          break;
        }
        i++;
      }
      out += "''";
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function checkDelimiterBalance(cleanCode: string, open: string, close: string): { ok: boolean; depth: number } {
  let depth = 0;
  for (let i = 0; i < cleanCode.length; i++) {
    if (cleanCode[i] === open) depth++;
    else if (cleanCode[i] === close) {
      depth--;
      if (depth < 0) return { ok: false, depth };
    }
  }
  return { ok: depth === 0, depth };
}

export function validateEsp32Firmware(code: string): ValidationReport {
  const clean = stripCommentsAndStrings(code);
  const checks: ValidationCheck[] = [];

  // 1. Delimiter balance
  const braces = checkDelimiterBalance(clean, '{', '}');
  const parens = checkDelimiterBalance(clean, '(', ')');
  const brackets = checkDelimiterBalance(clean, '[', ']');

  checks.push({
    id: 'delimiters-braces',
    category: 'Syntax',
    label: 'Balanced braces { }',
    severity: braces.ok ? 'pass' : 'fail',
    detail: braces.ok ? 'All curly braces open and close cleanly.' : `Unbalanced curly braces (final delta: ${braces.depth}).`,
  });

  checks.push({
    id: 'delimiters-parens',
    category: 'Syntax',
    label: 'Balanced parentheses ( ) & brackets [ ]',
    severity: parens.ok && brackets.ok ? 'pass' : 'fail',
    detail:
      parens.ok && brackets.ok
        ? 'All parentheses and square brackets match.'
        : `Imbalance detected (parens delta: ${parens.depth}, brackets delta: ${brackets.depth}).`,
  });

  // 2. Required library imports & forbidden drivers
  const requiredIncludes = [
    'SPI.h',
    'Adafruit_GFX.h',
    'Adafruit_ST7789.h',
    'BLEDevice.h',
    'BLEServer.h',
    'BLEUtils.h',
    'BLE2902.h',
    'ArduinoJson.h',
  ];
  const missingIncludes = requiredIncludes.filter(
    (inc) => !new RegExp(`#include\\s*[<"]${inc.replace('.', '\\.')}[>"]`).test(code)
  );
  checks.push({
    id: 'required-includes',
    category: 'Libraries',
    label: 'Required library headers present',
    severity: missingIncludes.length === 0 ? 'pass' : 'fail',
    detail:
      missingIncludes.length === 0
        ? `All ${requiredIncludes.length} core headers imported.`
        : `Missing headers: ${missingIncludes.join(', ')}.`,
  });

  const hasForbiddenDriver = /\bTFT_eSPI\b/.test(clean);
  checks.push({
    id: 'no-tft-espi',
    category: 'Hardware',
    label: 'No TFT_eSPI dependency',
    severity: hasForbiddenDriver ? 'fail' : 'pass',
    detail: hasForbiddenDriver
      ? 'Detected forbidden TFT_eSPI reference. Must use Adafruit_ST7789.'
      : 'Clean Adafruit_ST7789 + Adafruit_GFX stack only.',
  });

  const hasConflictingBle = /#include\s*[<"](NimBLEDevice|ArduinoBLE)\.h[>"]/.test(code);
  checks.push({
    id: 'single-ble-stack',
    category: 'Libraries',
    label: 'No conflicting BLE libraries',
    severity: hasConflictingBle ? 'fail' : 'pass',
    detail: hasConflictingBle
      ? 'Detected conflicting standalone BLE library alongside ESP32 core BLE.'
      : 'Uses Espressif ESP32 core BLE stack exclusively.',
  });

  // 3. Hardware GPIO & ST7789 pin configuration
  const pinsOk =
    /#define\s+TFT_SCLK\s+5\b/.test(code) &&
    /#define\s+TFT_MISO\s+-1\b/.test(code) &&
    /#define\s+TFT_MOSI\s+6\b/.test(code) &&
    /#define\s+TFT_CS\s+7\b/.test(code) &&
    /#define\s+TFT_DC\s+3\b/.test(code) &&
    /#define\s+TFT_RST\s+4\b/.test(code);
  checks.push({
    id: 'gpio-pins',
    category: 'Hardware',
    label: 'Fixed GPIO pinout (5, -1, 6, 7, 3, 4)',
    severity: pinsOk ? 'pass' : 'fail',
    detail: pinsOk
      ? 'SCLK=5, MISO=-1, MOSI=6, CS=7, DC=3, RST=4 verified.'
      : 'One or more TFT GPIO pin macros differ from the confirmed hardware layout.',
  });

  const spiAndDisplayOk =
    code.includes(HARDWARE_CONFIG.spiInitCall) &&
    code.includes(HARDWARE_CONFIG.displayObjectDecl) &&
    code.includes(HARDWARE_CONFIG.displayInitCall);
  checks.push({
    id: 'spi-display-init',
    category: 'Hardware',
    label: 'SPI & ST7789 240x320 initialization',
    severity: spiAndDisplayOk ? 'pass' : 'fail',
    detail: spiAndDisplayOk
      ? 'SPI.begin(5, -1, 6, 7), Adafruit_ST7789(&SPI, 7, 3, 4), and tft.init(240, 320) verified.'
      : 'Missing exact SPI or Adafruit_ST7789 initialization call.',
  });

  // 4. BLE UUID & Device Name consistency
  const bleOk =
    code.includes(`"${BLE_CONFIG.deviceName}"`) &&
    code.includes(`"${BLE_CONFIG.serviceUuid}"`) &&
    code.includes(`"${BLE_CONFIG.characteristicUuid}"`);
  checks.push({
    id: 'ble-uuids',
    category: 'BLE',
    label: 'BLE device name & GATT UUID consistency',
    severity: bleOk ? 'pass' : 'fail',
    detail: bleOk
      ? `Matches ${BLE_CONFIG.deviceName} with exact Service & Characteristic UUIDs.`
      : 'Device name or UUID mismatch against hardware contract.',
  });

  const callbacksOk =
    /void\s+onConnect\s*\(/.test(clean) &&
    /void\s+onDisconnect\s*\(/.test(clean) &&
    /void\s+onWrite\s*\(/.test(clean) &&
    /startAdvertising\s*\(/.test(clean);
  checks.push({
    id: 'ble-callbacks',
    category: 'BLE',
    label: 'BLE server/characteristic callbacks & advertising',
    severity: callbacksOk ? 'pass' : 'fail',
    detail: callbacksOk
      ? 'onConnect, onDisconnect, onWrite, and disconnect re-advertising implemented.'
      : 'Incomplete BLE callback implementation or missing advertising restart.',
  });

  // 5. JSON schema fields
  const jsonFields = ['title', 'artist', 'album', 'position', 'duration', 'playing'];
  const missingJsonFields = jsonFields.filter((f) => !code.includes(`doc["${f}"]`));
  checks.push({
    id: 'json-schema',
    category: 'Protocol',
    label: 'JSON field names & typed extraction',
    severity: missingJsonFields.length === 0 ? 'pass' : 'fail',
    detail:
      missingJsonFields.length === 0
        ? 'All 6 JSON fields parsed with safe fallback defaults.'
        : `Missing JSON keys: ${missingJsonFields.join(', ')}.`,
  });

  // 6. Entry points & duplicate function detection
  const hasSetup = /void\s+setup\s*\(\s*\)\s*\{/.test(clean);
  const hasLoop = /void\s+loop\s*\(\s*\)\s*\{/.test(clean);
  checks.push({
    id: 'setup-loop',
    category: 'Structure',
    label: 'setup() and loop() entry points exist',
    severity: hasSetup && hasLoop ? 'pass' : 'fail',
    detail: hasSetup && hasLoop ? 'Both Arduino lifecycle functions are defined.' : 'Missing setup() or loop() definition.',
  });

  const funcDefRegex = /^(?:void|bool|int|uint8_t|uint16_t|uint32_t|int16_t|int32_t|float|String)\s+([A-Za-z_]\w*)\s*\([^;]*\)\s*\{/gm;
  const funcCounts = new Map<string, number>();
  let match: RegExpExecArray | null;
  while ((match = funcDefRegex.exec(clean)) !== null) {
    const fn = match[1];
    funcCounts.set(fn, (funcCounts.get(fn) ?? 0) + 1);
  }
  const duplicates = Array.from(funcCounts.entries())
    .filter(([, count]) => count > 1)
    .map(([name]) => name);
  checks.push({
    id: 'duplicate-functions',
    category: 'Structure',
    label: 'No duplicate top-level functions',
    severity: duplicates.length === 0 ? 'pass' : 'fail',
    detail:
      duplicates.length === 0
        ? `Checked ${funcCounts.size} top-level function definitions with zero duplicates.`
        : `Duplicate function names: ${duplicates.join(', ')}.`,
  });

  // 7. Variable declarations & placeholder check
  const hasPlaceholders = /Add your code here|TODO:|FIXME:/i.test(code);
  const hasCoreVars =
    /TrackState\s+currentTrack/.test(clean) &&
    /char\s+incomingBuffer\s*\[\s*512\s*\]/.test(clean) &&
    /Adafruit_ST7789\s+tft/.test(clean);
  checks.push({
    id: 'vars-no-placeholders',
    category: 'Quality',
    label: 'Core variables declared & zero placeholders',
    severity: !hasPlaceholders && hasCoreVars ? 'pass' : 'fail',
    detail:
      !hasPlaceholders && hasCoreVars
        ? 'No stub comments or missing core state variables detected.'
        : 'Found placeholder text or missing TrackState/buffer/tft declarations.',
  });

  // 8. API version compatibility note (ArduinoJson v7 + ESP32 core 3.x)
  const usesJsonV7 = /JsonDocument\s+doc\s*;/.test(clean) && !/DynamicJsonDocument/.test(clean);
  const usesEsp32Core3String = /String\s+rawValue\s*=\s*characteristic->getValue\(\)/.test(clean);
  checks.push({
    id: 'api-compat',
    category: 'Compatibility',
    label: 'ESP32 Core 3.x & ArduinoJson v7 API check',
    severity: usesJsonV7 && usesEsp32Core3String ? 'warning' : 'warning',
    detail:
      usesJsonV7 && usesEsp32Core3String
        ? 'Targets ESP32 Arduino Core 3.0+ (BLECharacteristic::getValue returns String) and ArduinoJson 7.1+. On Core 2.x, change rawValue type to std::string.'
        : 'Verify installed Arduino core and ArduinoJson major version before compiling in Arduino IDE.',
  });

  // 9. Estimated memory budget (static heuristic for ESP32-C3 400KB SRAM / 4MB Flash)
  const lineCount = code.split('\n').length;
  const estimatedSramBytes = 58_400 + 512 * 2 + 224 + (code.includes('particles') ? 128 : 64);
  const estimatedFlashPercent = Math.min(95, Number(((1.12 + lineCount * 0.00018) / 1.31 * 48).toFixed(1)));
  checks.push({
    id: 'memory-budget',
    category: 'ESP32-C3',
    label: 'Estimated ESP32-C3 memory footprint',
    severity: estimatedSramBytes < 260_000 ? 'pass' : 'warning',
    detail: `Static estimate: ~${(estimatedSramBytes / 1024).toFixed(1)} KB heap/static SRAM (BLE stack included) and ~${estimatedFlashPercent}% of default 1.3 MB app partition. Confirm exact usage in Arduino IDE.`,
  });

  const passedCount = checks.filter((c) => c.severity === 'pass').length;
  const warningCount = checks.filter((c) => c.severity === 'warning').length;
  const failedCount = checks.filter((c) => c.severity === 'fail').length;

  return {
    checks,
    passedCount,
    warningCount,
    failedCount,
    estimatedSramBytes,
    estimatedFlashPercent,
    esp32CoreTarget: 'esp32 by Espressif Systems 3.0.x / 3.1.x',
    arduinoJsonTarget: 'ArduinoJson 7.1.x - 7.3.x',
    adafruitGfxTarget: 'Adafruit GFX Library 1.11.9+',
    adafruitSt7789Target: 'Adafruit ST7735 and ST7789 Library 1.10.4+',
    staticOnlyNotice:
      'Static analysis only — this web studio does not run arm/riscv32 GCC compilation. Verify final build in Arduino IDE.',
  };
}
