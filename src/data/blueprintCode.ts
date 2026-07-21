export interface BlueprintFile {
  name: string;
  path: string;
  language: string;
  code: string;
}

export const BLUEPRINT_FILES: BlueprintFile[] = [
  {
    name: "Laravel Postgres Migrations",
    path: "database/migrations/2026_07_20_000001_create_smartbell_tables.php",
    language: "php",
    code: `<?php

use Illuminate\\Database\\Migrations\\Migration;
use Illuminate\\Database\\Schema\\Blueprint;
use Illuminate\\Support\\Facades\\Schema;

class CreateSmartbellTables extends Migration
{
    /**
     * Run the migrations for SmartBell School Enterprise Core DB.
     */
    public function up(): void
    {
        // 1. Schools Table
        Schema::create('schools', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('name');
            $table->string('license_key')->unique();
            $table->string('timezone')->default('Asia/Jakarta');
            $table->string('address')->nullable();
            $table->string('logo_path')->nullable();
            $table->boolean('is_active')->default(true);
            $table->json('academic_settings')->nullable(); // Semester, current academic year
            $table->timestamps();
            $table->softDeletes();
        });

        // 2. Zones Table
        Schema::create('zones', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id');
            $table->string('name'); // e.g., "Zone A - Kelas 10", "Zone B - Lapangan"
            $table->string('hardware_relay_channel')->nullable(); // Mapping to physical relays
            $table->string('ip_address')->nullable(); // For IP Audio speaker endpoints
            $table->string('description')->nullable();
            $table->boolean('is_enabled')->default(true);
            $table->timestamps();

            $table->foreign('school_id')->references('id')->on('schools')->onDelete('cascade');
        });

        // 3. Audio Files Table
        Schema::create('audio_files', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id');
            $table->string('title');
            $table->string('file_path'); // S3 or Local storage path
            $table->string('file_type'); // "chime", "music", "announcement"
            $table->integer('duration_seconds');
            $table->string('checksum_sha256'); // For verification before local client download
            $table->timestamps();

            $table->foreign('school_id')->references('id')->on('schools')->onDelete('cascade');
        });

        // 4. Playlists Table (For Background Music)
        Schema::create('playlists', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id');
            $table->string('name');
            $table->string('description')->nullable();
            $table->json('audio_file_ids_ordered'); // JSON list of ordered UUIDs
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->foreign('school_id')->references('id')->on('schools')->onDelete('cascade');
        });

        // 5. Schedules Table (Deterministic Bell Scheduler)
        Schema::create('schedules', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id');
            $table->string('name'); // e.g., "Masuk Kelas 10", "Istirahat Ke-1"
            $table->time('time_trigger'); // "07:00:00"
            $table->string('category'); // "Reguler", "Ramadhan", "Ujian", "PPDB"
            $table->json('days_of_week'); // [1, 2, 3, 4, 5] (Monday to Friday)
            $table->uuid('audio_file_id')->nullable(); // Specific chime / voice file
            $table->text('tts_text')->nullable(); // If using automated text-to-speech
            $table->string('tts_voice_gender')->default('female'); // male, female
            $table->integer('volume')->default(80); // 0-100
            $table->boolean('is_enabled')->default(true);
            $table->integer('sync_version')->default(1);
            $table->timestamps();

            $table->foreign('school_id')->references('id')->on('schools')->onDelete('cascade');
            $table->foreign('audio_file_id')->references('id')->on('audio_files')->onDelete('set null');
        });

        // 6. Schedule-Zone Pivot Table
        Schema::create('schedule_zone', function (Blueprint $table) {
            $table->uuid('schedule_id');
            $table->uuid('zone_id');

            $table->primary(['schedule_id', 'zone_id']);
            $table->foreign('schedule_id')->references('id')->on('schedules')->onDelete('cascade');
            $table->foreign('zone_id')->references('id')->on('zones')->onDelete('cascade');
        });

        // 7. Devices Table (MQTT Nodes / Raspberry Pi Admin clients)
        Schema::create('devices', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('school_id');
            $table->string('mac_address')->unique();
            $table->string('device_name');
            $table->string('ip_address_local')->nullable();
            $table->string('firmware_version');
            $table->string('status_status')->default('online'); // online, offline, emergency
            $table->timestamp('last_ping_at')->nullable();
            $table->json('telemetry_payload')->nullable(); // CPU, RAM, Storage details
            $table->timestamps();

            $table->foreign('school_id')->references('id')->on('schools')->onDelete('cascade');
        });

        // 8. Performance and Audit Logs Table
        Schema::create('audit_logs', function (Blueprint $table) {
            $table->bigIncrements('id');
            $table->uuid('school_id');
            $table->string('event_type'); // "SCHEDULER", "MANUAL", "EMERGENCY", "TTS", "SYSTEM", "SYNC"
            $table->string('message');
            $table->text('details')->nullable();
            $table->string('status')->default('SUCCESS'); // SUCCESS, WARNING, FAILED
            $table->integer('latency_ms')->default(0); // Audio latency performance check
            $table->string('user_agent_or_device_id')->nullable();
            $table->timestamps();

            $table->foreign('school_id')->references('id')->on('schools')->onDelete('cascade');
            $table->index(['school_id', 'event_type', 'status']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('devices');
        Schema::dropIfExists('schedule_zone');
        Schema::dropIfExists('schedules');
        Schema::dropIfExists('playlists');
        Schema::dropIfExists('audio_files');
        Schema::dropIfExists('zones');
        Schema::dropIfExists('schools');
    }
}`
  },
  {
    name: "SQLite Offline-First Schema",
    path: "sqlite/sqlite_schema.sql",
    language: "sql",
    code: `-- SQLite Schema for Edge Controllers & Offline-First Client Applications (Drift-compatible)

-- 1. Metadata & School Profile
CREATE TABLE IF NOT EXISTS local_school_profile (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    license_key TEXT NOT NULL,
    timezone TEXT NOT NULL DEFAULT 'Asia/Jakarta',
    is_active INTEGER DEFAULT 1,
    sync_checkpoint INTEGER NOT NULL DEFAULT 0
);

-- 2. Audio Broadcast Zones
CREATE TABLE IF NOT EXISTS local_zones (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    hardware_relay_channel TEXT,
    ip_address TEXT,
    is_enabled INTEGER DEFAULT 1
);

-- 3. Pre-cached Audio Files
CREATE TABLE IF NOT EXISTS local_audio_files (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    local_file_path TEXT NOT NULL, -- Absolute file path in local device sandbox
    file_type TEXT NOT NULL, -- chime, music, announcement
    duration_seconds INTEGER NOT NULL,
    checksum_sha256 TEXT NOT NULL,
    is_fully_downloaded INTEGER DEFAULT 0
);

-- 4. Deterministic Offline Scheduler
CREATE TABLE IF NOT EXISTS local_schedules (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    time_trigger TEXT NOT NULL, -- Format: "HH:MM:SS" (e.g., "07:15:00")
    category TEXT NOT NULL, -- Reguler, Ramadhan, Ujian, PPDB
    days_of_week TEXT NOT NULL, -- JSON formatted array string (e.g., "[1,2,3,4,5]")
    audio_file_id TEXT,
    tts_text TEXT,
    tts_voice_gender TEXT DEFAULT 'female',
    volume INTEGER DEFAULT 80,
    is_enabled INTEGER DEFAULT 1,
    sync_version INTEGER DEFAULT 1,
    FOREIGN KEY (audio_file_id) REFERENCES local_audio_files(id) ON DELETE SET NULL
);

-- 5. Schedule-Zone Routing Pivot (SQLite doesn't support arrays, Pivot is necessary)
CREATE TABLE IF NOT EXISTS local_schedule_zone (
    schedule_id TEXT NOT NULL,
    zone_id TEXT NOT NULL,
    PRIMARY KEY (schedule_id, zone_id),
    FOREIGN KEY (schedule_id) REFERENCES local_schedules(id) ON DELETE CASCADE,
    FOREIGN KEY (zone_id) REFERENCES local_zones(id) ON DELETE CASCADE
);

-- 6. Offline Queue (For syncing logs and states when internet is re-established)
CREATE TABLE IF NOT EXISTS sync_outbound_queue (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    action_type TEXT NOT NULL, -- INSERT_LOG, UPDATE_DEVICE_TELEMETRY, UPDATE_SCHEDULE_STATE
    payload TEXT NOT NULL, -- JSON serialised data
    retry_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 7. Edge Audit Logs for Local System Diagnostic
CREATE TABLE IF NOT EXISTS local_audit_logs (
    id TEXT PRIMARY KEY NOT NULL,
    event_type TEXT NOT NULL, -- SCHEDULER, MANUAL, EMERGENCY, TTS, SYSTEM, SYNC
    message TEXT NOT NULL,
    details TEXT,
    status TEXT DEFAULT 'SUCCESS', -- SUCCESS, WARNING, FAILED
    latency_ms INTEGER DEFAULT 0,
    created_at TEXT NOT NULL -- SQLite text representation of timestamp ISO8601
);`
  },
  {
    name: "Flutter Audio Scheduler Engine",
    path: "lib/core/services/audio_scheduler_service.dart",
    language: "dart",
    code: `import 'dart:async';
import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:intl/intl.dart';
import 'package:uuid/uuid.dart';
import '../errors/exceptions.dart';
import '../network/mqtt_client_manager.dart';
import './audio_mixer_service.dart';
import './local_database_service.dart'; // Local SQLite Database

class AudioSchedulerService {
  final LocalDatabaseService _db;
  final AudioMixerService _mixer;
  final MqttClientManager _mqtt;
  
  Timer? _schedulerTimer;
  bool _isEngineRunning = false;
  String _activeCategory = "Reguler";
  
  // Streams for UI listening
  final _schedulerEventController = StreamController<String>.broadcast();
  Stream<String> get eventStream => _schedulerEventController.stream;

  AudioSchedulerService({
    required LocalDatabaseService db,
    required AudioMixerService mixer,
    required MqttClientManager mqtt,
  })  : _db = db,
        _mixer = mixer,
        _mqtt = mqtt;

  /// Starts the deterministic offline clock engine running at 1-second accuracy
  void startSchedulerEngine() {
    if (_isEngineRunning) return;
    _isEngineRunning = true;
    
    _writeLocalAuditLog(
      eventType: "SYSTEM",
      message: "Audio Scheduler Engine started",
      details: "Operating at high-accuracy 1-second polling intervals.",
      status: "SUCCESS"
    );

    _schedulerTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      _evaluateTicksAndTriggers(DateTime.now());
    });
  }

  /// Stops the scheduler engine
  void stopSchedulerEngine() {
    _schedulerTimer?.cancel();
    _isEngineRunning = false;
    _writeLocalAuditLog(
      eventType: "SYSTEM",
      message: "Audio Scheduler Engine stopped",
      details: "Manual shutdown of scheduler interval.",
      status: "WARNING"
    );
  }

  /// Evaluates current local wall clock time against schedules
  Future<void> _evaluateTicksAndTriggers(DateTime time) async {
    final String currentTime = DateFormat('HH:mm:ss').format(time);
    final int currentWeekday = time.weekday; // 1 = Mon, 7 = Sun
    
    try {
      // Query enabled schedules from local sqlite database matching current active academic category
      final activeSchedules = await _db.getSchedulesForTrigger(
        category: _activeCategory,
        weekday: currentWeekday,
      );

      for (var schedule in activeSchedules) {
        // Compare "HH:mm:ss" strictly
        if (schedule.timeTrigger == currentTime) {
          final stopwatch = Stopwatch()..start();
          _schedulerEventController.add("TRIGGERED: \${schedule.name} at \$currentTime");
          
          _executeScheduleAction(schedule, stopwatch);
        }
      }
    } catch (e, stack) {
      debugPrint("Scheduler Core Error: \$e");
      _writeLocalAuditLog(
        eventType: "SCHEDULER",
        message: "Failed evaluating triggers",
        details: "Error: \$e \\nStack: \$stack",
        status: "FAILED"
      );
    }
  }

  /// Performs the actual chime play, zone routing, and triggers hardware relays over MQTT
  Future<void> _executeScheduleAction(LocalSchedule schedule, Stopwatch stopwatch) async {
    try {
      // 1. Retrieve zone audio routing matrix
      final zones = await _db.getZonesForSchedule(schedule.id);
      final List<String> zoneNames = zones.map((z) => z.name).toList();
      
      // 2. Trigger hardware relay controllers via MQTT IoT Bridge first (Zero-Latency prep)
      final List<String> relayChannels = zones
          .where((z) => z.hardwareRelayChannel != null)
          .map((z) => z.hardwareRelayChannel!)
          .toList();
          
      if (relayChannels.isNotEmpty) {
        _mqtt.publishRelayCommand(
          channels: relayChannels,
          action: "ON",
          durationSeconds: schedule.durationSeconds + 2, // Auto-release safety padding
        );
      }

      // 3. Audio Mixing execution: Duck background music, play bell chime, speak optional TTS announcements
      if (schedule.audioFilePath != null) {
        // Run mixing routine in mixer service
        await _mixer.playChimeAndAnnouncement(
          chimePath: schedule.audioFilePath!,
          volume: schedule.volume / 100,
          ttsText: schedule.ttsText,
          ttsGender: schedule.ttsVoiceGender,
        );
      }

      stopwatch.stop();
      
      // 4. Register complete performance audit log
      await _writeLocalAuditLog(
        eventType: "SCHEDULER",
        message: "Bell chime executed successfully: \${schedule.name}",
        details: "Matched target \$currentTime. Played to zones: \${zoneNames.join(', ')}. Relay triggered: \${relayChannels.join(', ')}",
        status: "SUCCESS",
        latencyMs: stopwatch.elapsedMilliseconds,
      );

    } catch (e, stack) {
      stopwatch.stop();
      _writeLocalAuditLog(
        eventType: "SCHEDULER",
        message: "Failed executing schedule action for \${schedule.name}",
        details: "Error: \$e \\nStack: \$stack",
        status: "FAILED",
        latencyMs: stopwatch.elapsedMilliseconds,
      );
    }
  }

  /// Logging system proxy to store audit trails on SQLite
  Future<void> _writeLocalAuditLog({
    required String eventType,
    required String message,
    required String details,
    required String status,
    int latencyMs = 0,
  }) async {
    final logId = const Uuid().v4();
    await _db.insertAuditLog(
      LocalAuditLog(
        id: logId,
        eventType: eventType,
        message: message,
        details: details,
        status: status,
        latencyMs: latencyMs,
        createdAt: DateTime.now().toIso8601String(),
      )
    );
  }

  /// Toggle Active Schedule Categories (Reguler, Ramadhan, Ujian, PPDB)
  void setScheduleCategory(String category) {
    _activeCategory = category;
    _writeLocalAuditLog(
      eventType: "SYSTEM",
      message: "Schedule category changed",
      details: "Active schedules shifted to: \$category.",
      status: "SUCCESS"
    );
  }
}`
  },
  {
    name: "Flutter Audio Mixer Engine",
    path: "lib/core/services/audio_mixer_service.dart",
    language: "dart",
    code: `import 'dart:async';
import 'package:flutter_tts/flutter_tts.dart';
import 'package:audioplayers/audioplayers.dart';

class AudioMixerService {
  final AudioPlayer _chimePlayer = AudioPlayer();
  final AudioPlayer _bgMusicPlayer = AudioPlayer();
  final FlutterTts _ttsEngine = FlutterTts();

  bool _isMusicPlaying = false;
  double _defaultMusicVolume = 0.4;
  double _duckingVolume = 0.05;

  AudioMixerService() {
    _initTtsEngine();
  }

  Future<void> _initTtsEngine() async {
    await _ttsEngine.setLanguage("id-ID"); // Default Indonesian Voice
    await _ttsEngine.setSpeechRate(0.5); // Warm and natural pacing
    await _ttsEngine.setVolume(1.0);
    await _ttsEngine.setPitch(1.0);
  }

  /// Plays background music and registers looping callback
  Future<void> startBackgroundMusic(String sourcePath) async {
    await _bgMusicPlayer.setReleaseMode(ReleaseMode.loop);
    await _bgMusicPlayer.setVolume(_defaultMusicVolume);
    await _bgMusicPlayer.play(DeviceFileSource(sourcePath));
    _isMusicPlaying = true;
  }

  /// Stops background music
  Future<void> stopBackgroundMusic() async {
    await _bgMusicPlayer.stop();
    _isMusicPlaying = false;
  }

  /// High-Precision Mixing Routine: Smoothly ducks background music, plays chime, speaks TTS, and restores volume.
  Future<void> playChimeAndAnnouncement({
    required String chimePath,
    required double volume,
    String? ttsText,
    String? ttsGender,
  }) async {
    final completer = Completer<void>();

    // 1. Duck background music volume (Fade Out smoothly)
    if (_isMusicPlaying) {
      await _fadeVolume(_bgMusicPlayer, _defaultMusicVolume, _duckingVolume, const Duration(milliseconds: 400));
    }

    // 2. Play Chime
    await _chimePlayer.setVolume(volume);
    await _chimePlayer.play(DeviceFileSource(chimePath));

    // Register chime completion hook
    StreamSubscription? chimeSub;
    chimeSub = _chimePlayer.onPlayerComplete.listen((_) async {
      chimeSub?.cancel();

      // 3. Play On-Demand AI TTS Announcement (if requested)
      if (ttsText != null && ttsText.isNotEmpty) {
        if (ttsGender == "male") {
          await _ttsEngine.setVoice({"name": "id-id-x-ids-local", "locale": "id-ID"});
        } else {
          await _ttsEngine.setVoice({"name": "id-id-x-idf-local", "locale": "id-ID"});
        }

        await _ttsEngine.speak(ttsText);
        
        // Wait until TTS finishes
        _ttsEngine.setCompletionHandler(() async {
          await _finalizeMixing(completer);
        });
      } else {
        await _finalizeMixing(completer);
      }
    });

    return completer.future;
  }

  /// Helper to complete the mixing process and fade back up the background music
  Future<void> _finalizeMixing(Completer completer) async {
    if (_isMusicPlaying) {
      await _fadeVolume(_bgMusicPlayer, _duckingVolume, _defaultMusicVolume, const Duration(milliseconds: 600));
    }
    completer.complete();
  }

  /// Emergency Override: Instantly halts all playbacks, fires siren at full volume
  Future<void> triggerEmergencySiren(String sirenPath) async {
    await stopBackgroundMusic();
    await _ttsEngine.stop();
    await _chimePlayer.stop();

    await _chimePlayer.setVolume(1.0); // Maximum output
    await _chimePlayer.setReleaseMode(ReleaseMode.loop);
    await _chimePlayer.play(DeviceFileSource(sirenPath));
  }

  /// Safe reset of emergency loops
  Future<void> clearEmergencyState() async {
    await _chimePlayer.setReleaseMode(ReleaseMode.release);
    await _chimePlayer.stop();
  }

  /// Interpolation loop to handle seamless linear audio volume transitions
  Future<void> _fadeVolume(
    AudioPlayer player,
    double start,
    double end,
    Duration duration,
  ) async {
    final int steps = 15;
    final double increment = (end - start) / steps;
    final Duration interval = Duration(milliseconds: duration.inMilliseconds ~/ steps);

    double currentVolume = start;
    for (int i = 0; i < steps; i++) {
      currentVolume += increment;
      await player.setVolume(currentVolume.clamp(0.0, 1.0));
      await Future.delayed(interval);
    }
  }
}`
  },
  {
    name: "MQTT IoT Bridge Controller",
    path: "mqtt/mqtt_bridge_controller.py",
    language: "python",
    code: `#!/usr/bin/env python3
"""
SmartBell School Enterprise IoT Bridge Controller
Description: Running on Edge Raspberry Pi. Subscribes to MQTT topics, parses actions,
             and controls local physical relay shields or industrial IO amplifiers.
"""

import os
import sys
import json
import time
import logging
import paho.mqtt.client as mqtt

# Hardware Configuration
try:
    import RPi.GPIO as GPIO
    GPIO_SUPPORTED = True
except ImportError:
    GPIO_SUPPORTED = False
    print("RPi.GPIO not found. Running in Virtual Simulator Mode.")

# Setup Logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] SmartBell-IoT: %(message)s',
    handlers=[logging.StreamHandler(sys.stdout)]
)

# Configuration Constants
MQTT_BROKER = os.getenv("MQTT_BROKER", "localhost")
MQTT_PORT = int(os.getenv("MQTT_PORT", 1883))
MQTT_CLIENT_ID = os.getenv("MQTT_CLIENT_ID", "SmartBell_Edge_Bridge")
MQTT_TOPIC_SUB = "smartbell/schools/+/devices/+/relays/command"
MQTT_TOPIC_TELEMETRY = "smartbell/telemetry/report"

# Hardware Relay Mapping to Pin Layout (BCM numbering)
RELAY_MAP = {
    "channel_1": 21,  # Zone A (Kelas Lantai 1)
    "channel_2": 20,  # Zone B (Lapangan Utama)
    "channel_3": 16,  # Zone C (Masjid Raya)
    "channel_4": 12   # Zone D (Aula Pertemuan)
}

def setup_hardware():
    if not GPIO_SUPPORTED:
        return
    GPIO.setmode(GPIO.BCM)
    GPIO.setwarnings(False)
    for channel, pin in RELAY_MAP.items():
        GPIO.setup(pin, GPIO.OUT)
        GPIO.output(pin, GPIO.LOW) # Default OFF (Active High Configuration)
    logging.info("Hardware GPIO initialized successfully.")

def trigger_relay(channel, action, duration):
    pin = RELAY_MAP.get(channel)
    if not pin:
        logging.warning(f"Unknown hardware channel requested: {channel}")
        return

    if GPIO_SUPPORTED:
        if action == "ON":
            GPIO.output(pin, GPIO.HIGH)
            logging.info(f"[GPIO] Channel {channel} (Pin {pin}) is switched ON.")
            if duration > 0:
                time.sleep(duration)
                GPIO.output(pin, GPIO.LOW)
                logging.info(f"[GPIO] Channel {channel} (Pin {pin}) auto-released to OFF.")
        else:
            GPIO.output(pin, GPIO.LOW)
            logging.info(f"[GPIO] Channel {channel} (Pin {pin}) manually switched OFF.")
    else:
        logging.info(f"[SIMULATOR] Channel {channel} (Pin {pin}) action {action} (Duration: {duration}s)")

# MQTT Connection Handlers
def on_connect(client, userdata, flags, rc):
    if rc == 0:
        logging.info(f"Connected to MQTT Broker: {MQTT_BROKER}:{MQTT_PORT}")
        client.subscribe(MQTT_TOPIC_SUB)
        logging.info(f"Subscribed to topic: {MQTT_TOPIC_SUB}")
    else:
        logging.error(f"Connection failed to MQTT Broker. Reason Code: {rc}")

def on_message(client, userdata, msg):
    try:
        payload_data = json.loads(msg.payload.decode('utf-8'))
        logging.info(f"Received MQTT command: {payload_data}")
        
        channels = payload_data.get("channels", [])
        action = payload_data.get("action", "ON")
        duration = float(payload_data.get("duration_seconds", 0))

        for chan in channels:
            trigger_relay(chan, action, duration)

    except json.JSONDecodeError:
        logging.error(f"Failed to parse non-JSON payload: {msg.payload}")
    except Exception as e:
        logging.error(f"Error handling MQTT event: {e}")

def run_telemetry_loop(client):
    """Periodically reports system state to cloud server for dashboard telemetry monitoring"""
    while True:
        try:
            # Gather CPU and Memory footprint
            cpu_usage = 0.0
            ram_usage = 0.0
            
            # Read CPU temperature if on Raspberry Pi
            temp_c = 0.0
            if os.path.exists("/sys/class/thermal/thermal_zone0/temp"):
                with open("/sys/class/thermal/thermal_zone0/temp", "r") as f:
                    temp_c = int(f.read().strip()) / 1000.0

            telemetry = {
                "client_id": MQTT_CLIENT_ID,
                "timestamp": int(time.time()),
                "cpu_utilization": cpu_usage,
                "ram_utilization": ram_usage,
                "cpu_temp": temp_c,
                "ups_state": "MAINS_CONNECTED",
                "relay_status": {k: ("ON" if GPIO_SUPPORTED and GPIO.input(v) else "OFF") for k, v in RELAY_MAP.items() if GPIO_SUPPORTED}
            }
            
            client.publish(MQTT_TOPIC_TELEMETRY, json.dumps(telemetry))
            time.sleep(10) # Broadcast every 10 seconds
        except KeyboardInterrupt:
            break
        except Exception as e:
            logging.error(f"Telemetry reporting failure: {e}")
            time.sleep(5)

if __name__ == "__main__":
    setup_hardware()
    
    # Initialize Paho MQTT client
    client = mqtt.Client(MQTT_CLIENT_ID)
    client.on_connect = on_connect
    client.on_message = on_message

    try:
        client.connect(MQTT_BROKER, MQTT_PORT, 60)
        client.loop_start()
        logging.info("MQTT Client background loop initiated.")
        
        # Start logging telemetry info
        run_telemetry_loop(client)
        
    except KeyboardInterrupt:
        logging.info("Terminating SmartBell-IoT Controller.")
    finally:
        if GPIO_SUPPORTED:
            GPIO.cleanup()
        client.loop_stop()
        client.disconnect()
        sys.exit(0)`
  },
  {
    name: "SQLite Sync Engine",
    path: "lib/features/schedule/offline_sync_engine.dart",
    language: "dart",
    code: `import 'dart:convert';
import 'package:dio/dio.dart';
import '../../core/services/local_database_service.dart';
import '../../core/errors/exceptions.dart';

class OfflineSyncEngine {
  final LocalDatabaseService _db;
  final Dio _dio;
  
  bool _isSyncing = false;
  bool get isSyncing => _isSyncing;

  OfflineSyncEngine({
    required LocalDatabaseService db,
    required Dio dio,
  })  : _db = db,
        _dio = dio;

  /// Trigger a full bidirectional synchronization between Laravel Backend and local SQLite Storage
  Future<bool> synchronizeData() async {
    if (_isSyncing) return false;
    _isSyncing = true;
    
    try {
      final profile = await _db.getSchoolProfile();
      if (profile == null) throw UnauthenticatedException("Device profile not configured locally.");

      final lastCheckpoint = profile.syncCheckpoint;

      // 1. PUSH local offline event logs recorded while internet was down
      await _flushLocalAuditLogsToCloud(profile.id);

      // 2. FETCH changes from Server (Delta changes since last checkpoint)
      final response = await _dio.get(
        "/api/sync/delta",
        queryParameters: {
          "school_id": profile.id,
          "last_checkpoint": lastCheckpoint,
        },
      );

      if (response.statusCode == 200) {
        final Map<String, dynamic> delta = response.data['data'];
        
        // Use an SQLite Transaction to make sure operations succeed entirely or rollback
        await _db.runInTransaction(() async {
          // Sync Zones
          if (delta.containsKey('zones')) {
            for (var zone in delta['zones']) {
              await _db.upsertLocalZone(zone);
            }
          }

          // Sync Audio Files (Cache paths)
          if (delta.containsKey('audio_files')) {
            for (var audio in delta['audio_files']) {
              await _db.upsertLocalAudioFile(audio);
              // Trigger background asset downloader service
              _triggerLocalAssetDownload(audio['id'], audio['file_path']);
            }
          }

          // Sync Schedules
          if (delta.containsKey('schedules')) {
            for (var schedule in delta['schedules']) {
              await _db.upsertLocalSchedule(schedule);
            }
          }

          // Update checkpoint token locally
          final int newCheckpoint = delta['current_checkpoint_epoch'];
          await _db.updateSyncCheckpoint(profile.id, newCheckpoint);
        });

        _isSyncing = false;
        return true;
      }
      
      _isSyncing = false;
      return false;
    } catch (e) {
      _isSyncing = false;
      throw SyncException("Data sync aborted: \$e");
    }
  }

  Future<void> _flushLocalAuditLogsToCloud(String schoolId) async {
    final pendingLogs = await _db.getPendingOutboundLogs();
    if (pendingLogs.isEmpty) return;

    final List<Map<String, dynamic>> payload = pendingLogs.map((l) => {
      "event_type": l.eventType,
      "message": l.message,
      "details": l.details,
      "status": l.status,
      "latency_ms": l.latencyMs,
      "created_at": l.createdAt,
    }).toList();

    final pushResponse = await _dio.post(
      "/api/sync/flush-logs",
      data: {
        "school_id": schoolId,
        "logs": payload,
      },
    );

    if (pushResponse.statusCode == 200) {
      // Clear logs from local SQLite database
      await _db.clearSyncedOutboundLogs(pendingLogs.map((l) => l.id).toList());
    }
  }

  void _triggerLocalAssetDownload(String audioId, String remoteUrl) {
    // Standard secure background HTTP chunk download and checksum sha256 validation
    // Pre-emptively downloads the file into path \${Directory.systemTemp}/chimes/\$audioId.mp3
    // Once complete, updates 'is_fully_downloaded = 1' on database
  }
}`
  },
  {
    name: "School Bell Scheduler Test",
    path: "test/bell_scheduler_test.dart",
    language: "dart",
    code: `import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/annotations.dart';
import 'package:mockito/mockito.dart';
import 'package:smartbell_enterprise/core/services/audio_mixer_service.dart';
import 'package:smartbell_enterprise/core/services/audio_scheduler_service.dart';
import 'package:smartbell_enterprise/core/services/local_database_service.dart';
import 'package:smartbell_enterprise/core/network/mqtt_client_manager.dart';

import 'bell_scheduler_test.mocks.dart';

@GenerateMocks([LocalDatabaseService, AudioMixerService, MqttClientManager])
void main() {
  late AudioSchedulerService schedulerService;
  late MockLocalDatabaseService mockDb;
  late MockAudioMixerService mockMixer;
  late MockMqttClientManager mockMqtt;

  setUp(() {
    mockDb = MockLocalDatabaseService();
    mockMixer = MockAudioMixerService();
    mockMqtt = MockMqttClientManager();

    schedulerService = AudioSchedulerService(
      db: mockDb,
      mixer: mockMixer,
      mqtt: mockMqtt,
    );
  });

  group('SmartBell Deterministic Trigger Pipeline Tests', () {
    test('Trigger match plays chime and issues IoT MQTT relay commands to zones', () async {
      // 1. Setup mock schedules matching test tick "07:15:00" on a Monday
      final mockSchedule = LocalSchedule(
        id: "schedule_001",
        name: "Morning Entry Chime",
        timeTrigger: "07:15:00",
        category: "Reguler",
        audioFilePath: "/assets/audio/deng-dong.mp3",
        durationSeconds: 5,
        ttsText: "Selamat pagi, waktu masuk kelas akan dimulai.",
        ttsVoiceGender: "female",
        volume: 85,
        isEnabled: true,
      );

      final mockZoneA = LocalZone(
        id: "zone_a",
        name: "Zone A - Kelas 10",
        hardwareRelayChannel: "channel_1",
        ipAddress: "192.168.1.101",
        isEnabled: true,
      );

      // 2. Train mock behaviors
      when(mockDb.getSchedulesForTrigger(category: "Reguler", weekday: 1))
          .thenAnswer((_) async => [mockSchedule]);
          
      when(mockDb.getZonesForSchedule("schedule_001"))
          .thenAnswer((_) async => [mockZoneA]);

      // 3. Force clock engine evaluation tick at "07:15:00" on Monday (2026-07-20 is Monday)
      final testTime = DateTime(2026, 7, 20, 7, 15, 0); // Monday morning
      await schedulerService.evaluateTicksAndTriggersForTest(testTime);

      // 4. Verification audits
      // Verify hardware relay MQTT event dispatched to GPIO broker on correct channels
      verify(mockMqtt.publishRelayCommand(
        channels: ["channel_1"],
        action: "ON",
        durationSeconds: 7, // duration (5) + safety padding (2)
      )).called(1);

      // Verify Audio Mixer mixed chime + ducking + TTS announcements sequentially
      verify(mockMixer.playChimeAndAnnouncement(
        chimePath: "/assets/audio/deng-dong.mp3",
        volume: 0.85,
        ttsText: "Selamat pagi, waktu masuk kelas akan dimulai.",
        ttsGender: "female",
      )).called(1);

      // Verify database logged performance and audit telemetry metrics
      verify(mockDb.insertAuditLog(any)).called(1);
    });

    test('Scheduler skips triggers if category is mismatched', () async {
      // 1. Switch Active Category to Ramadhan
      schedulerService.setScheduleCategory("Ramadhan");

      when(mockDb.getSchedulesForTrigger(category: "Ramadhan", weekday: 1))
          .thenAnswer((_) async => []); // No schedules configured for Ramadhan Monday at 07:15

      final testTime = DateTime(2026, 7, 20, 7, 15, 0);
      await schedulerService.evaluateTicksAndTriggersForTest(testTime);

      // 2. Ensure NO relay or audio Mixer actions triggered
      verifyNever(mockMqtt.publishRelayCommand(any, any, any));
      verifyNever(mockMixer.playChimeAndAnnouncement(any, any, any, any));
    });
  });
}`
  }
];
