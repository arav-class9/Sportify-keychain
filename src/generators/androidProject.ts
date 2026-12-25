import { BLE_CONFIG, HARDWARE_CONFIG } from '../constants/hardware';
import { AndroidProjectFile, DisplayDesignConfig } from '../types/keychain';
import { generateEsp32Firmware } from './esp32Firmware';

function escapeKotlinString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\$/g, '\\$');
}

export function generateAndroidProjectFiles(activeDesign: DisplayDesignConfig): AndroidProjectFile[] {
  const embeddedIno = generateEsp32Firmware(activeDesign)
    .replace(/\\/g, '\\\\')
    .replace(/"""/g, '\\"\\"\\"');

  return [
    {
      path: 'settings.gradle.kts',
      language: 'gradle',
      description: 'Root Gradle project configuration & repositories',
      content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "SpotifyKeychainConnectV4"
include(":app")
`,
    },
    {
      path: 'build.gradle.kts',
      language: 'gradle',
      description: 'Top-level Gradle plugins (AGP 8.6.1, Kotlin 2.0.20, Compose Compiler)',
      content: `plugins {
    id("com.android.application") version "8.6.1" apply false
    id("org.jetbrains.kotlin.android") version "2.0.20" apply false
    id("org.jetbrains.kotlin.plugin.compose") version "2.0.20" apply false
}
`,
    },
    {
      path: 'gradle.properties',
      language: 'properties',
      description: 'JVM memory and AndroidX flags',
      content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,
    },
    {
      path: 'app/build.gradle.kts',
      language: 'gradle',
      description: 'App module dependencies (Jetpack Compose Material3, Coroutines, BLE)',
      content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "com.keychain.spotifyconnect"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.keychain.spotifyconnect"
        minSdk = 26
        targetSdk = 35
        versionCode = 40
        versionName = "4.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.09.02")
    implementation(composeBom)
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.activity:activity-compose:1.9.2")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.6")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.6")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.navigation:navigation-compose:2.8.2")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
}
`,
    },
    {
      path: 'app/src/main/AndroidManifest.xml',
      language: 'xml',
      description: 'BLE permissions (API 26–35), NotificationListenerService, MainActivity',
      content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-feature android:name="android.hardware.bluetooth_le" android:required="true" />

    <!-- Legacy Bluetooth permissions (Android 8 - 11) -->
    <uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.BLUETOOTH_ADMIN" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" android:maxSdkVersion="30" />

    <!-- Runtime Nearby Devices permissions (Android 12+) -->
    <uses-permission android:name="android.permission.BLUETOOTH_SCAN" android:usesPermissionFlags="neverForLocation" />
    <uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />

    <application
        android:allowBackup="true"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.SpotifyKeychainConnect">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <!-- Required for MediaSessionManager active session tracking -->
        <service
            android:name=".media.KeychainMediaListenerService"
            android:exported="true"
            android:label="Spotify Keychain Media Listener"
            android:permission="android.permission.BIND_NOTIFICATION_LISTENER_SERVICE">
            <intent-filter>
                <action android:name="android.service.notification.NotificationListenerService" />
            </intent-filter>
        </service>
    </application>
</manifest>
`,
    },
    {
      path: 'app/src/main/res/values/strings.xml',
      language: 'xml',
      description: 'Application string resources',
      content: `<resources>
    <string name="app_name">Spotify Keychain Connect V4.0</string>
</resources>
`,
    },
    {
      path: 'app/src/main/res/values/themes.xml',
      language: 'xml',
      description: 'AMOLED dark window theme',
      content: `<resources>
    <style name="Theme.SpotifyKeychainConnect" parent="android:Theme.Material.NoActionBar">
        <item name="android:windowBackground">@android:color/black</item>
        <item name="android:statusBarColor">@android:color/black</item>
        <item name="android:navigationBarColor">@android:color/black</item>
    </style>
</resources>
`,
    },
    {
      path: 'app/src/main/java/com/keychain/spotifyconnect/model/MusicModels.kt',
      language: 'kotlin',
      description: 'Fixed hardware contract, BLE UUIDs, MusicMetadata JSON serializer, and error types',
      content: `package com.keychain.spotifyconnect.model

import org.json.JSONObject
import java.util.UUID

object KeychainHardware {
    const val BOARD = "${HARDWARE_CONFIG.board}"
    const val DISPLAY_DRIVER = "${HARDWARE_CONFIG.displayDriver}"
    const val WIDTH = ${HARDWARE_CONFIG.width}
    const val HEIGHT = ${HARDWARE_CONFIG.height}
    const val PIN_SCLK = ${HARDWARE_CONFIG.pins.SCLK}
    const val PIN_MISO = ${HARDWARE_CONFIG.pins.MISO}
    const val PIN_MOSI = ${HARDWARE_CONFIG.pins.MOSI}
    const val PIN_CS = ${HARDWARE_CONFIG.pins.CS}
    const val PIN_DC = ${HARDWARE_CONFIG.pins.DC}
    const val PIN_RST = ${HARDWARE_CONFIG.pins.RST}
}

object KeychainBleContract {
    const val DEVICE_NAME = "${BLE_CONFIG.deviceName}"
    val SERVICE_UUID: UUID = UUID.fromString("${BLE_CONFIG.serviceUuid}")
    val CHARACTERISTIC_UUID: UUID = UUID.fromString("${BLE_CONFIG.characteristicUuid}")
    const val RECOMMENDED_MTU = ${BLE_CONFIG.recommendedMtu}
}

data class MusicMetadata(
    val title: String = "",
    val artist: String = "",
    val album: String = "",
    val position: Int = 0,
    val duration: Int = 0,
    val playing: Boolean = false
) {
    val hasContent: Boolean
        get() = title.isNotBlank() || artist.isNotBlank()

    fun toBleJson(): String {
        val obj = JSONObject()
        obj.put("title", title.take(90))
        obj.put("artist", artist.take(60))
        obj.put("album", album.take(60))
        obj.put("position", position.coerceAtLeast(0))
        obj.put("duration", duration.coerceAtLeast(0))
        obj.put("playing", playing)
        return obj.toString()
    }
}

enum class BleConnectionStatus {
    DISCONNECTED,
    SCANNING,
    CONNECTING,
    DISCOVERING_SERVICES,
    CONNECTED,
    RECONNECTING,
    ERROR
}

data class BleUiState(
    val status: BleConnectionStatus = BleConnectionStatus.DISCONNECTED,
    val deviceName: String? = null,
    val deviceAddress: String? = null,
    val serviceVerified: Boolean = false,
    val characteristicVerified: Boolean = false,
    val supportsWrite: Boolean = false,
    val supportsWriteWithoutResponse: Boolean = false,
    val lastError: String? = null,
    val packetsSent: Int = 0,
    val autoReconnect: Boolean = true
)
`,
    },
    {
      path: 'app/src/main/java/com/keychain/spotifyconnect/ble/BleManager.kt',
      language: 'kotlin',
      description: 'Real Android BluetoothLeScanner + BluetoothGatt manager with UUID verification & auto-reconnect',
      content: `package com.keychain.spotifyconnect.ble

import android.annotation.SuppressLint
import android.bluetooth.*
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanFilter
import android.bluetooth.le.ScanResult
import android.bluetooth.le.ScanSettings
import android.content.Context
import android.os.Build
import android.os.ParcelUuid
import com.keychain.spotifyconnect.model.BleConnectionStatus
import com.keychain.spotifyconnect.model.BleUiState
import com.keychain.spotifyconnect.model.KeychainBleContract
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import java.nio.charset.StandardCharsets

/**
 * Real Android BLE Central implementation targeting Spotify_Keychain.
 * Never reports CONNECTED until GATT connection succeeds AND both exact UUIDs verify.
 */
@SuppressLint("MissingPermission")
class BleManager(private val context: Context) {

    private val bluetoothManager =
        context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
    private val adapter: BluetoothAdapter?
        get() = bluetoothManager?.adapter

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    private var activeGatt: BluetoothGatt? = null
    private var writableCharacteristic: BluetoothGattCharacteristic? = null
    private var lastDeviceAddress: String? = null
    private var scanTimeoutJob: Job? = null
    private var reconnectJob: Job? = null
    private var manualDisconnect = false

    private val _state = MutableStateFlow(BleUiState())
    val state: StateFlow<BleUiState> = _state.asStateFlow()

    private val scanCallback = object : ScanCallback() {
        override fun onScanResult(callbackType: Int, result: ScanResult) {
            val device = result.device ?: return
            val name = result.scanRecord?.deviceName ?: device.name ?: ""
            val hasService = result.scanRecord?.serviceUuids?.any {
                it.uuid == KeychainBleContract.SERVICE_UUID
            } == true

            if (name == KeychainBleContract.DEVICE_NAME || hasService) {
                stopScanInternal()
                connectToDevice(device)
            }
        }

        override fun onScanFailed(errorCode: Int) {
            stopScanInternal()
            _state.update {
                it.copy(
                    status = BleConnectionStatus.ERROR,
                    lastError = "BLE scan failed (code \$errorCode). Ensure Bluetooth and Nearby permissions are enabled."
                )
            }
        }
    }

    private val gattCallback = object : BluetoothGattCallback() {
        override fun onConnectionStateChange(gatt: BluetoothGatt, status: Int, newState: Int) {
            scope.launch {
                if (status != BluetoothGatt.GATT_SUCCESS) {
                    closeGatt()
                    _state.update {
                        it.copy(
                            status = BleConnectionStatus.ERROR,
                            serviceVerified = false,
                            characteristicVerified = false,
                            lastError = "GATT connection error (status \$status)."
                        )
                    }
                    scheduleReconnectIfEnabled()
                    return@launch
                }

                when (newState) {
                    BluetoothProfile.STATE_CONNECTED -> {
                        _state.update {
                            it.copy(
                                status = BleConnectionStatus.DISCOVERING_SERVICES,
                                deviceName = gatt.device.name ?: KeychainBleContract.DEVICE_NAME,
                                deviceAddress = gatt.device.address,
                                lastError = null
                            )
                        }
                        gatt.requestMtu(KeychainBleContract.RECOMMENDED_MTU)
                        gatt.discoverServices()
                    }
                    BluetoothProfile.STATE_DISCONNECTED -> {
                        writableCharacteristic = null
                        closeGatt()
                        _state.update {
                            it.copy(
                                status = BleConnectionStatus.DISCONNECTED,
                                serviceVerified = false,
                                characteristicVerified = false,
                                supportsWrite = false,
                                supportsWriteWithoutResponse = false
                            )
                        }
                        scheduleReconnectIfEnabled()
                    }
                }
            }
        }

        override fun onServicesDiscovered(gatt: BluetoothGatt, status: Int) {
            scope.launch {
                if (status != BluetoothGatt.GATT_SUCCESS) {
                    failWith("Service discovery failed (status \$status).")
                    return@launch
                }

                val service = gatt.getService(KeychainBleContract.SERVICE_UUID)
                if (service == null) {
                    failWith("GATT service \${KeychainBleContract.SERVICE_UUID} unavailable on device.")
                    disconnect()
                    return@launch
                }

                val characteristic = service.getCharacteristic(KeychainBleContract.CHARACTERISTIC_UUID)
                if (characteristic == null) {
                    failWith("Characteristic \${KeychainBleContract.CHARACTERISTIC_UUID} unavailable.")
                    disconnect()
                    return@launch
                }

                val props = characteristic.properties
                val canWrite = (props and BluetoothGattCharacteristic.PROPERTY_WRITE) != 0
                val canWriteNr = (props and BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE) != 0
                if (!canWrite && !canWriteNr) {
                    failWith("Characteristic found but is not writable.")
                    disconnect()
                    return@launch
                }

                writableCharacteristic = characteristic
                lastDeviceAddress = gatt.device.address
                _state.update {
                    it.copy(
                        status = BleConnectionStatus.CONNECTED,
                        serviceVerified = true,
                        characteristicVerified = true,
                        supportsWrite = canWrite,
                        supportsWriteWithoutResponse = canWriteNr,
                        lastError = null
                    )
                }
            }
        }
    }

    fun startScanAndConnect() {
        manualDisconnect = false
        val bt = adapter
        if (bt == null || !bt.isEnabled) {
            failWith("Bluetooth is disabled. Turn on Bluetooth in Android settings.")
            return
        }

        val scanner = bt.bluetoothLeScanner
        if (scanner == null) {
            failWith("BLE scanner unavailable on this Android device.")
            return
        }

        _state.update {
            it.copy(status = BleConnectionStatus.SCANNING, lastError = null)
        }

        val serviceFilter = ScanFilter.Builder()
            .setServiceUuid(ParcelUuid(KeychainBleContract.SERVICE_UUID))
            .build()
        val nameFilter = ScanFilter.Builder()
            .setDeviceName(KeychainBleContract.DEVICE_NAME)
            .build()
        val settings = ScanSettings.Builder()
            .setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY)
            .build()

        scanner.startScan(listOf(serviceFilter, nameFilter), settings, scanCallback)
        scanTimeoutJob?.cancel()
        scanTimeoutJob = scope.launch {
            delay(12_000)
            stopScanInternal()
            if (_state.value.status == BleConnectionStatus.SCANNING) {
                failWith("Spotify_Keychain not found within 12 seconds.")
            }
        }
    }

    private fun connectToDevice(device: BluetoothDevice) {
        _state.update {
            it.copy(
                status = BleConnectionStatus.CONNECTING,
                deviceName = device.name ?: KeychainBleContract.DEVICE_NAME,
                deviceAddress = device.address
            )
        }
        activeGatt = device.connectGatt(context, false, gattCallback, BluetoothDevice.TRANSPORT_LE)
    }

    fun sendJson(jsonPayload: String): Boolean {
        val gatt = activeGatt ?: return false
        val characteristic = writableCharacteristic ?: return false
        if (_state.value.status != BleConnectionStatus.CONNECTED) return false

        val bytes = jsonPayload.toByteArray(StandardCharsets.UTF_8)
        val writeType = if (_state.value.supportsWriteWithoutResponse) {
            BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE
        } else {
            BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT
        }

        val ok = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            gatt.writeCharacteristic(characteristic, bytes, writeType) == BluetoothStatusCodes.SUCCESS
        } else {
            @Suppress("DEPRECATION")
            characteristic.value = bytes
            characteristic.writeType = writeType
            @Suppress("DEPRECATION")
            gatt.writeCharacteristic(characteristic)
        }

        if (ok) {
            _state.update { it.copy(packetsSent = it.packetsSent + 1) }
        }
        return ok
    }

    fun setAutoReconnect(enabled: Boolean) {
        _state.update { it.copy(autoReconnect = enabled) }
    }

    fun disconnect() {
        manualDisconnect = true
        reconnectJob?.cancel()
        stopScanInternal()
        activeGatt?.disconnect()
        closeGatt()
        writableCharacteristic = null
        _state.update {
            it.copy(
                status = BleConnectionStatus.DISCONNECTED,
                serviceVerified = false,
                characteristicVerified = false
            )
        }
    }

    private fun scheduleReconnectIfEnabled() {
        if (manualDisconnect || !_state.value.autoReconnect) return
        val address = lastDeviceAddress ?: return
        val device = adapter?.getRemoteDevice(address) ?: return
        reconnectJob?.cancel()
        reconnectJob = scope.launch {
            _state.update { it.copy(status = BleConnectionStatus.RECONNECTING) }
            delay(2_500)
            connectToDevice(device)
        }
    }

    private fun stopScanInternal() {
        scanTimeoutJob?.cancel()
        try {
            adapter?.bluetoothLeScanner?.stopScan(scanCallback)
        } catch (_: Exception) {
        }
    }

    private fun closeGatt() {
        try {
            activeGatt?.close()
        } catch (_: Exception) {
        }
        activeGatt = null
    }

    private fun failWith(message: String) {
        _state.update { it.copy(status = BleConnectionStatus.ERROR, lastError = message) }
    }

    fun release() {
        disconnect()
        scope.cancel()
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/keychain/spotifyconnect/media/KeychainMediaListenerService.kt',
      language: 'kotlin',
      description: 'Live Android MediaSessionManager NotificationListenerService (no fabricated songs)',
      content: `package com.keychain.spotifyconnect.media

import android.content.ComponentName
import android.content.Context
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.service.notification.NotificationListenerService
import com.keychain.spotifyconnect.model.MusicMetadata
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * Reads active Android MediaSessions via MediaSessionManager.
 * Emits null/empty metadata when no player session is active — never fabricates tracks.
 */
class KeychainMediaListenerService : NotificationListenerService() {

    companion object {
        private val _currentTrack = MutableStateFlow<MusicMetadata?>(null)
        val currentTrack: StateFlow<MusicMetadata?> = _currentTrack.asStateFlow()

        private val _permissionGranted = MutableStateFlow(false)
        val permissionGranted: StateFlow<Boolean> = _permissionGranted.asStateFlow()

        fun refreshPermissionStatus(context: Context): Boolean {
            val enabled = android.provider.Settings.Secure.getString(
                context.contentResolver,
                "enabled_notification_listeners"
            ).orEmpty()
            val granted = enabled.contains(context.packageName)
            _permissionGranted.value = granted
            return granted
        }
    }

    private var mediaSessionManager: MediaSessionManager? = null
    private var activeController: MediaController? = null

    private val controllerCallback = object : MediaController.Callback() {
        override fun onMetadataChanged(metadata: MediaMetadata?) {
            publishController(activeController)
        }

        override fun onPlaybackStateChanged(state: PlaybackState?) {
            publishController(activeController)
        }
    }

    private val sessionsChangedListener =
        MediaSessionManager.OnActiveSessionsChangedListener { controllers ->
            attachPrimaryController(controllers.orEmpty())
        }

    override fun onListenerConnected() {
        super.onListenerConnected()
        _permissionGranted.value = true
        val manager = getSystemService(Context.MEDIA_SESSION_SERVICE) as MediaSessionManager
        mediaSessionManager = manager
        val component = ComponentName(this, KeychainMediaListenerService::class.java)
        try {
            manager.addOnActiveSessionsChangedListener(sessionsChangedListener, component)
            attachPrimaryController(manager.getActiveSessions(component))
        } catch (_: SecurityException) {
            _permissionGranted.value = false
        }
    }

    override fun onListenerDisconnected() {
        activeController?.unregisterCallback(controllerCallback)
        mediaSessionManager?.removeOnActiveSessionsChangedListener(sessionsChangedListener)
        _currentTrack.value = null
        _permissionGranted.value = false
        super.onListenerDisconnected()
    }

    private fun attachPrimaryController(controllers: List<MediaController>) {
        activeController?.unregisterCallback(controllerCallback)
        val preferred = controllers.firstOrNull { it.packageName.contains("spotify", ignoreCase = true) }
            ?: controllers.firstOrNull()
        activeController = preferred
        preferred?.registerCallback(controllerCallback)
        publishController(preferred)
    }

    private fun publishController(controller: MediaController?) {
        if (controller == null) {
            _currentTrack.value = null
            return
        }
        val meta = controller.metadata
        val playback = controller.playbackState
        val title = meta?.getString(MediaMetadata.METADATA_KEY_TITLE).orEmpty()
        val artist = meta?.getString(MediaMetadata.METADATA_KEY_ARTIST).orEmpty()
        val album = meta?.getString(MediaMetadata.METADATA_KEY_ALBUM).orEmpty()
        val durationSec = ((meta?.getLong(MediaMetadata.METADATA_KEY_DURATION) ?: 0L) / 1000L).toInt()
        val posSec = ((playback?.position ?: 0L) / 1000L).toInt()
        val isPlaying = playback?.state == PlaybackState.STATE_PLAYING

        if (title.isBlank() && artist.isBlank()) {
            _currentTrack.value = null
            return
        }

        _currentTrack.value = MusicMetadata(
            title = title,
            artist = artist,
            album = album,
            position = posSec.coerceAtLeast(0),
            duration = durationSec.coerceAtLeast(0),
            playing = isPlaying
        )
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/keychain/spotifyconnect/MainActivity.kt',
      language: 'kotlin',
      description: 'Jetpack Compose entry point with runtime permissions, AMOLED UI, and firmware export',
      content: `package com.keychain.spotifyconnect

import android.Manifest
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.keychain.spotifyconnect.ble.BleManager
import com.keychain.spotifyconnect.media.KeychainMediaListenerService
import com.keychain.spotifyconnect.model.BleConnectionStatus
import com.keychain.spotifyconnect.model.KeychainBleContract

private val AmoledBlack = Color(0xFF000000)
private val SurfaceDark = Color(0xFF0E0E11)
private val SpotifyGreen = Color(0xFF1ED760)

class MainActivity : ComponentActivity() {
    private lateinit var bleManager: BleManager

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        bleManager = BleManager(applicationContext)

        setContent {
            MaterialTheme(
                colorScheme = darkColorScheme(
                    background = AmoledBlack,
                    surface = SurfaceDark,
                    primary = SpotifyGreen
                )
            ) {
                Surface(modifier = Modifier.fillMaxSize(), color = AmoledBlack) {
                    KeychainCompanionApp(bleManager)
                }
            }
        }
    }

    override fun onDestroy() {
        bleManager.release()
        super.onDestroy()
    }
}

@Composable
fun KeychainCompanionApp(bleManager: BleManager) {
    val context = LocalContext.current
    val bleState by bleManager.state.collectAsState()
    val track by KeychainMediaListenerService.currentTrack.collectAsState()
    val listenerGranted by KeychainMediaListenerService.permissionGranted.collectAsState()

    val permissions = remember {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            arrayOf(Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT)
        } else {
            arrayOf(Manifest.permission.ACCESS_FINE_LOCATION)
        }
    }

    val permLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        if (results.values.all { it }) {
            bleManager.startScanAndConnect()
        }
    }

    LaunchedEffect(track, bleState.status) {
        val current = track
        if (current != null && bleState.status == BleConnectionStatus.CONNECTED) {
            bleManager.sendJson(current.toBleJson())
        }
    }

    LaunchedEffect(Unit) {
        KeychainMediaListenerService.refreshPermissionStatus(context)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text(
            text = "Spotify Keychain Connect V4.0",
            fontSize = 22.sp,
            fontWeight = FontWeight.Bold,
            color = Color.White
        )
        Text(
            text = "Target: \${KeychainBleContract.DEVICE_NAME} · ST7789 240x320",
            fontSize = 13.sp,
            color = Color(0xFFA1A1AA)
        )

        Card(
            colors = CardDefaults.cardColors(containerColor = SurfaceDark),
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("BLE Status: \${bleState.status.name}", color = SpotifyGreen, fontWeight = FontWeight.SemiBold)
                Text("Packets Sent: \${bleState.packetsSent}", color = Color.LightGray, fontSize = 13.sp)
                bleState.lastError?.let {
                    Text(it, color = Color(0xFFF87171), fontSize = 13.sp)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Button(
                        onClick = { permLauncher.launch(permissions) },
                        colors = ButtonDefaults.buttonColors(containerColor = SpotifyGreen, contentColor = Color.Black)
                    ) {
                        Text("Connect")
                    }
                    OutlinedButton(onClick = { bleManager.disconnect() }) {
                        Text("Disconnect", color = Color.White)
                    }
                }
            }
        }

        Card(
            colors = CardDefaults.cardColors(containerColor = SurfaceDark),
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Live Media Session", color = Color.White, fontWeight = FontWeight.SemiBold)
                if (track == null) {
                    Text(
                        if (listenerGranted) "No active media session detected." else "Notification Listener access required.",
                        color = Color(0xFFA1A1AA),
                        fontSize = 13.sp
                    )
                } else {
                    Text(track!!.title, color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.Medium)
                    Text("\${track!!.artist} · \${track!!.album}", color = Color(0xFFA1A1AA), fontSize = 13.sp)
                    Text(
                        track!!.toBleJson(),
                        color = SpotifyGreen,
                        fontSize = 11.sp,
                        fontFamily = FontFamily.Monospace
                    )
                }
                if (!listenerGranted) {
                    OutlinedButton(onClick = {
                        context.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
                    }) {
                        Text("Grant Media Access", color = Color.White)
                    }
                }
            }
        }
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/keychain/spotifyconnect/firmware/Esp32FirmwareBundle.kt',
      language: 'kotlin',
      description: `Embedded copy of the active generated ESP32-C3 .ino sketch (${activeDesign.themeName})`,
      content: `package com.keychain.spotifyconnect.firmware

object Esp32FirmwareBundle {
    const val ACTIVE_THEME_NAME = "${escapeKotlinString(activeDesign.themeName)}"
    val ACTIVE_SKETCH_INO: String = """
${embeddedIno}
""".trimIndent()
}
`,
    },
    {
      path: 'README.md',
      language: 'markdown',
      description: 'Android Studio build and Arduino IDE flashing checklist',
      content: `# Spotify Keychain Connect V4.0 (Android Studio Project)

## Hardware Contract (Fixed)
- Board: ${HARDWARE_CONFIG.board}
- Display: ${HARDWARE_CONFIG.displayController} (${HARDWARE_CONFIG.width} x ${HARDWARE_CONFIG.height})
- Driver: \`${HARDWARE_CONFIG.displayDriver}\` + \`${HARDWARE_CONFIG.graphicsLibrary}\` (Never \`TFT_eSPI\`)
- Pins: SCLK=${HARDWARE_CONFIG.pins.SCLK}, MOSI=${HARDWARE_CONFIG.pins.MOSI}, CS=${HARDWARE_CONFIG.pins.CS}, DC=${HARDWARE_CONFIG.pins.DC}, RST=${HARDWARE_CONFIG.pins.RST}, MISO=${HARDWARE_CONFIG.pins.MISO}

## BLE GATT Contract
- Device Name: \`${BLE_CONFIG.deviceName}\`
- Service UUID: \`${BLE_CONFIG.serviceUuid}\`
- Characteristic UUID: \`${BLE_CONFIG.characteristicUuid}\`

## Build APK
1. Open this extracted folder in Android Studio (Ladybug+ recommended).
2. Let Gradle sync using JDK 17.
3. Build > Build Bundle(s) / APK(s) > Build APK(s).
4. Install on an Android 8.0+ phone, grant Nearby Devices & Notification Listener access.
`,
    },
  ];
}
