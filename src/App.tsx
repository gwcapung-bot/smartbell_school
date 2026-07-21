import React, { useState, useEffect, useRef } from 'react';
import { 
  Bell, 
  Clock, 
  Cpu, 
  Volume2, 
  ShieldAlert, 
  Wifi, 
  Database, 
  Plus, 
  Trash2, 
  Play, 
  Square, 
  Check, 
  X, 
  Code, 
  FileText, 
  Settings, 
  Copy, 
  RefreshCw, 
  Terminal, 
  Search, 
  Download, 
  HelpCircle, 
  HardDrive, 
  Mic, 
  MicOff, 
  VolumeX, 
  ListMusic, 
  Music,
  ExternalLink,
  Laptop
} from 'lucide-react';
import { SchoolSchedule, Zone, AuditLog, TelemetryData, Chime } from './types';
import { BLUEPRINT_FILES } from './data/blueprintCode';
import { 
  playTriggerSound, 
  startEmergencySiren, 
  stopEmergencySiren, 
  startAmbientBackgroundMusic, 
  stopAmbientBackgroundMusic, 
  setAmbientVolume 
} from './utils/soundSynth';

const INITIAL_SCHEDULES: SchoolSchedule[] = [
  { id: 'sc_1', name: 'Bel Masuk Sekolah', time: '07:00', chimeType: 'westminster', zones: ['z_1', 'z_2', 'z_4'], days: [1,2,3,4,5], category: 'Reguler', enabled: true, volume: 90 },
  { id: 'sc_2', name: 'Jam Pelajaran 1 Mulai', time: '07:15', chimeType: 'deng_dong', zones: ['z_1'], days: [1,2,3,4,5], category: 'Reguler', enabled: true, announcementText: 'Perhatian, jam pelajaran pertama akan segera dimulai.', volume: 85 },
  { id: 'sc_3', name: 'Bel Istirahat Pertama', time: '09:45', chimeType: 'three_tone', zones: ['z_1', 'z_2', 'z_4'], days: [1,2,3,4,5], category: 'Reguler', enabled: true, volume: 80 },
  { id: 'sc_4', name: 'Kembali Ke Kelas', time: '10:15', chimeType: 'classic', zones: ['z_1'], days: [1,2,3,4,5], category: 'Reguler', enabled: true, volume: 85 },
  { id: 'sc_5', name: 'Persiapan Sholat Dzuhur', time: '12:00', chimeType: 'gong', zones: ['z_2', 'z_3'], days: [1,2,3,4,5], category: 'Reguler', enabled: true, announcementText: 'Kepada seluruh siswa diharapkan segera bersiap menuju masjid untuk melaksanakan ibadah sholat dzuhur berjamaah.', volume: 95 },
  { id: 'sc_6', name: 'Bel Pulang Sekolah', time: '14:30', chimeType: 'westminster', zones: ['z_1', 'z_2', 'z_3', 'z_4'], days: [1,2,3,4,5], category: 'Reguler', enabled: true, volume: 95 },
];

const INITIAL_ZONES: Zone[] = [
  { id: 'z_1', name: 'Zone A - Ruang Kelas', description: 'Speaker kelas utama lantai 1, 2, dan 3', active: false },
  { id: 'z_2', name: 'Zone B - Lapangan & Selasar', description: 'Horn speaker luar ruangan, lapangan olahraga, koridor', active: false },
  { id: 'z_3', name: 'Zone C - Masjid Al-Ikhlas', description: 'Speaker dalam & pelataran masjid sekolah', active: false },
  { id: 'z_4', name: 'Zone D - Aula & Kantin Pusat', description: 'Relay speaker gedung serbaguna & area makan siswa', active: false },
];

const CHIMES: Chime[] = [
  { id: 'deng_dong', name: 'Deng-Dong 2-Tone', description: 'Nada standar pengumuman kelas', duration: '2.2s' },
  { id: 'three_tone', name: 'Arpeggio 3-Tone', description: 'Nada peralihan jam pelajaran', duration: '2.0s' },
  { id: 'westminster', name: 'Westminster Chime', description: 'Nada klasik penunjuk masuk / pulang sekolah', duration: '5.8s' },
  { id: 'classic', name: 'Classic Iron Bell', description: 'Dering mekanis nyaring untuk istirahat', duration: '3.0s' },
  { id: 'gong', name: 'Digital Gong', description: 'Resonansi gong dalam untuk acara keagamaan / khusus', duration: '2.8s' },
];

export default function App() {
  // Navigation
  const [activeTab, setActiveTab] = useState<'dashboard' | 'blueprints' | 'monitoring'>('dashboard');
  
  // Audio & Siren States
  const [isPlayingSound, setIsPlayingSound] = useState(false);
  const [activeSoundName, setActiveSoundName] = useState('');
  const [isBgmActive, setIsBgmActive] = useState(false);
  const [bgmVolume, setBgmVolume] = useState(30); // 0-100
  const [isEmergencyActive, setIsEmergencyActive] = useState(false);
  const [emergencyType, setEmergencyType] = useState('');
  
  // Mic & Broadcast States
  const [isMicActive, setIsMicActive] = useState(false);
  const [micVolume, setMicVolume] = useState(80);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);

  // Time & Scheduler States
  const [currentTime, setCurrentTime] = useState<Date>(new Date());
  const [selectedCategory, setSelectedCategory] = useState<string>('Reguler');
  const [schedules, setSchedules] = useState<SchoolSchedule[]>(INITIAL_SCHEDULES);
  const [zones, setZones] = useState<Zone[]>(INITIAL_ZONES);
  const [nextSchedule, setNextSchedule] = useState<SchoolSchedule | null>(null);
  const [countdownString, setCountdownString] = useState<string>('00:00:00');
  
  // Custom TTS States
  const [ttsText, setTtsText] = useState('Pemberitahuan, jam istirahat pertama telah selesai. Kepada seluruh siswa diharapkan segera kembali ke ruang kelas masing-masing.');
  const [ttsGender, setTtsGender] = useState<'female' | 'male'>('female');
  const [ttsIntroChime, setTtsIntroChime] = useState('deng_dong');
  const [isTtsBroadcasting, setIsTtsBroadcasting] = useState(false);

  // Add Schedule Form
  const [showAddForm, setShowAddForm] = useState(false);
  const [formName, setFormName] = useState('');
  const [formTime, setFormTime] = useState('08:00');
  const [formChime, setFormChime] = useState('deng_dong');
  const [formSelectedZones, setFormSelectedZones] = useState<string[]>(['z_1']);
  const [formVolume, setFormVolume] = useState(80);
  const [formTts, setFormTts] = useState('');

  // Logging & Telemetry
  const [logs, setLogs] = useState<AuditLog[]>([
    { id: 'log_1', timestamp: '2026-07-20 07:00:00', eventType: 'SYSTEM', message: 'Sistem SmartBell Enterprise boot up', details: 'Kernel Offline-First siap. Koneksi database SQLite lokal OK.', status: 'SUCCESS', latencyMs: 3 },
    { id: 'log_2', timestamp: '2026-07-20 07:00:00', eventType: 'SCHEDULER', message: 'Mengeksekusi jadwal: Bel Masuk Sekolah', details: 'Chime Westminster berhasil diputar di Zone A, Zone B, Zone D.', status: 'SUCCESS', latencyMs: 18 },
    { id: 'log_3', timestamp: '2026-07-20 07:00:01', eventType: 'SYNC', message: 'Sinkronisasi offline berhasil diselesaikan', details: '0 perubahan terdeteksi dari Laravel Cloud.', status: 'SUCCESS', latencyMs: 45 },
    { id: 'log_4', timestamp: '2026-07-20 07:15:00', eventType: 'SCHEDULER', message: 'Mengeksekusi jadwal: Jam Pelajaran 1 Mulai', details: 'Chime Deng-Dong dimainkan di Zone A. Pengumuman suara otomatis diaktifkan.', status: 'SUCCESS', latencyMs: 25 },
  ]);
  const [logSearch, setLogSearch] = useState('');
  const [logFilter, setLogFilter] = useState<string>('ALL');
  
  // Telemetry Metrics
  const [telemetry, setTelemetry] = useState<TelemetryData>({
    cpu: 18,
    ram: 47,
    networkLatency: 12,
    mqttStatus: 'CONNECTED',
    upsBattery: 100,
    activeSpeakers: 34,
    totalSpeakers: 36
  });

  // MQTT Live Console Terminal
  const [mqttMessages, setMqttMessages] = useState<string[]>([
    '[INIT] MQTT Bridge connected to broker at localhost:1883',
    '[SUB] Subscribed to topic: smartbell/schools/+/devices/+/relays/command',
    '[TELEMETRY] Reported system health check: CPU 18%, RAM 47%, Temp 42.5°C'
  ]);

  // Code Blueprint Explorer States
  const [selectedBlueprint, setSelectedBlueprint] = useState<number>(0);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  // Sound Engine Visual Waves Indicator
  const [activeZoneAudioIds, setActiveZoneAudioIds] = useState<string[]>([]);

  // Clock Ticker Effect
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setCurrentTime(now);
      
      // Real-time automatic scheduler simulation!
      // Checks HH:MM:00
      const currentHHMM = now.toTimeString().split(' ')[0].substring(0, 5);
      const currentSec = now.getSeconds();
      
      if (currentSec === 0) {
        // Evaluate trigger matching
        const matchingSchedules = schedules.filter(s => 
          s.enabled && 
          s.time === currentHHMM && 
          s.category === selectedCategory
        );

        matchingSchedules.forEach(schedule => {
          triggerScheduleAutomated(schedule);
        });
      }

      // Simulate slight telemetry fluctuations
      setTelemetry(prev => ({
        ...prev,
        cpu: Math.min(100, Math.max(5, prev.cpu + Math.floor(Math.random() * 5) - 2)),
        ram: Math.min(100, Math.max(10, prev.ram + Math.floor(Math.random() * 3) - 1)),
        networkLatency: prev.mqttStatus === 'CONNECTED' ? Math.max(4, prev.networkLatency + Math.floor(Math.random() * 4) - 2) : 0,
      }));

      // MQTT Telemetry Send Interval
      if (now.getSeconds() % 10 === 0) {
        addMqttLog(`[PUBLISH] smartbell/telemetry/report -> {"client_id":"SmartBell_Edge_Bridge","cpu_util":${telemetry.cpu},"ram_util":${telemetry.ram},"ups_state":"MAINS_CONNECTED"}`);
      }

    }, 1000);

    return () => clearInterval(timer);
  }, [schedules, selectedCategory, telemetry]);

  // Next Schedule Calculation
  useEffect(() => {
    const activeScheds = schedules.filter(s => s.enabled && s.category === selectedCategory);
    if (activeScheds.length === 0) {
      setNextSchedule(null);
      setCountdownString('--:--:--');
      return;
    }

    // Sort schedules chronologically by time
    const sorted = [...activeScheds].sort((a, b) => {
      const [hA, mA] = a.time.split(':').map(Number);
      const [hB, mB] = b.time.split(':').map(Number);
      return (hA * 60 + mA) - (hB * 60 + mB);
    });

    const nowMinutes = currentTime.getHours() * 60 + currentTime.getMinutes();
    const nowSeconds = currentTime.getSeconds();
    const totalNowSec = nowMinutes * 60 + nowSeconds;

    // Find the next schedule today
    let found = sorted.find(s => {
      const [h, m] = s.time.split(':').map(Number);
      return (h * 60 + m) * 60 > totalNowSec;
    });

    // If none found today, the next is the first schedule tomorrow
    const next = found || sorted[0];
    setNextSchedule(next);

    // Calculate diff in seconds
    const [h, m] = next.time.split(':').map(Number);
    let targetSec = (h * 60 + m) * 60;
    
    let diffSec = targetSec - totalNowSec;
    if (diffSec < 0) {
      // It is scheduled for tomorrow
      diffSec += 24 * 60 * 60;
    }

    const hours = Math.floor(diffSec / 3600);
    const minutes = Math.floor((diffSec % 3600) / 60);
    const seconds = diffSec % 60;

    const pad = (num: number) => String(num).padStart(2, '0');
    setCountdownString(`${pad(hours)}:${pad(minutes)}:${pad(seconds)}`);

  }, [currentTime, schedules, selectedCategory]);

  // Audio Canvas Equalizer Simulator Loop
  useEffect(() => {
    if (isMicActive) {
      const drawSimulatedWaves = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.4)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#38bdf8'; // Sky blue
        ctx.beginPath();

        const sliceWidth = canvas.width / 40;
        let x = 0;

        for (let i = 0; i < 40; i++) {
          const v = Math.sin(i * 0.4 + Date.now() * 0.01) * (15 + Math.random() * 20) * (micVolume / 100);
          const y = canvas.height / 2 + v;

          if (i === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }

          x += sliceWidth;
        }

        ctx.lineTo(canvas.width, canvas.height / 2);
        ctx.stroke();

        animationFrameRef.current = requestAnimationFrame(drawSimulatedWaves);
      };

      drawSimulatedWaves();
    } else {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
      // Clear canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
      }
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [isMicActive, micVolume]);

  // Background Music Toggle
  const toggleBgm = () => {
    if (!isBgmActive) {
      startAmbientBackgroundMusic(bgmVolume / 100);
      setIsBgmActive(true);
      addLog('SYSTEM', 'Background Music diaktifkan', 'Alunan musik instrumen latar mulai mengudara.', 'SUCCESS');
    } else {
      stopAmbientBackgroundMusic();
      setIsBgmActive(false);
      addLog('SYSTEM', 'Background Music dimatikan', 'Musik latar dihentikan secara manual.', 'SUCCESS');
    }
  };

  const handleBgmVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const vol = Number(e.target.value);
    setBgmVolume(vol);
    if (isBgmActive) {
      setAmbientVolume(vol / 100);
    }
  };

  // Automated bell scheduler trigger
  const triggerScheduleAutomated = async (schedule: SchoolSchedule) => {
    const startTime = Date.now();
    addMqttLog(`[ALERT-SCHEDULER] Automatic Event matched: ${schedule.name}`);
    addMqttLog(`[PUBLISH] smartbell/schools/sc_991/devices/dev_e1/relays/command -> {"channels":${JSON.stringify(schedule.zones.map(z => z.replace('z_','channel_')))},"action":"ON","duration_seconds":6}`);
    
    // Visually highlight corresponding zones as active
    setActiveZoneAudioIds(schedule.zones);
    setIsPlayingSound(true);
    setActiveSoundName(`${schedule.name} (${schedule.chimeType})`);

    // Mix and play audio
    try {
      // 1. Duck Bgm Volume if BGM is active
      if (isBgmActive) {
        setAmbientVolume(0.02);
      }

      // 2. Play Bell
      await playTriggerSound(schedule.chimeType, schedule.volume / 100);

      // 3. Play optional text to speech announcement
      if (schedule.announcementText) {
        await triggerTTSDirectly(schedule.announcementText, schedule.volume / 100);
      }

      // 4. Restore BGM volume
      if (isBgmActive) {
        setAmbientVolume(bgmVolume / 100);
      }

      // Clear highlights
      setActiveZoneAudioIds([]);
      setIsPlayingSound(false);
      setActiveSoundName('');

      const endMs = Date.now() - startTime;
      addLog('SCHEDULER', `Bel Otomatis Selesai: ${schedule.name}`, `Sukses diputar ke area: ${schedule.zones.map(id => zones.find(z => z.id === id)?.name).join(', ')}`, 'SUCCESS', endMs);
    } catch (err) {
      setActiveZoneAudioIds([]);
      setIsPlayingSound(false);
      setActiveSoundName('');
      addLog('SCHEDULER', `Bel Otomatis Gagal: ${schedule.name}`, `Kesalahan audio: ${err}`, 'FAILED');
    }
  };

  // Manual Trigger Chime
  const handleTestChimeOnDemand = async (chimeType: string) => {
    const startTime = Date.now();
    setIsPlayingSound(true);
    setActiveSoundName(`Manual Chime: ${chimeType}`);
    addMqttLog(`[MANUAL-TRIGGER] Chime ${chimeType} played by user`);
    
    // Route manually to all active zones
    const activeZoneIds = zones.filter(z => z.active).map(z => z.id);
    const targetZones = activeZoneIds.length > 0 ? activeZoneIds : ['z_1', 'z_2', 'z_3', 'z_4']; // default all
    setActiveZoneAudioIds(targetZones);
    
    addMqttLog(`[PUBLISH] smartbell/schools/sc_991/devices/dev_e1/relays/command -> {"channels":${JSON.stringify(targetZones.map(z => z.replace('z_','channel_')))},"action":"ON","duration_seconds":4}`);

    try {
      if (isBgmActive) setAmbientVolume(0.02);
      await playTriggerSound(chimeType, 0.9);
      if (isBgmActive) setAmbientVolume(bgmVolume / 100);
      
      setActiveZoneAudioIds([]);
      setIsPlayingSound(false);
      setActiveSoundName('');
      
      const elapsed = Date.now() - startTime;
      addLog('MANUAL', `Bel Manual sukses: ${chimeType}`, `Diputar pada zone: ${targetZones.map(id => zones.find(z => z.id === id)?.name).join(', ')}`, 'SUCCESS', elapsed);
    } catch (e) {
      setActiveZoneAudioIds([]);
      setIsPlayingSound(false);
      setActiveSoundName('');
      addLog('MANUAL', `Bel Manual gagal: ${chimeType}`, `${e}`, 'FAILED');
    }
  };

  // Live Announcement (Microphone) Simulation
  const toggleMicrophone = async () => {
    if (!isMicActive) {
      try {
        // Attempt actual browser mic access
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        micStreamRef.current = stream;
        
        // Setup Audio Analyser
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        const ctx = new AudioContextClass();
        audioContextRef.current = ctx;
        
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        analyserRef.current = analyser;

        if (isBgmActive) {
          setAmbientVolume(0.01); // Heavily duck music for live voice broadcast
        }

        setIsMicActive(true);
        addMqttLog('[LIVE-MIC] Broadcasting live microphone feed...');
        addLog('MANUAL', 'Mikrofon siaran langsung diaktifkan', 'Siaran suara operator sedang aktif ke semua zona speaker.', 'SUCCESS');
      } catch (err) {
        // Fallback to beautiful simulator mode if mic blocked / inside sandbox iframe
        if (isBgmActive) setAmbientVolume(0.01);
        setIsMicActive(true);
        addMqttLog('[LIVE-MIC-SIMULATOR] Mic permission blocked/unavailable. Running in High-Fidelity Simulator Mode.');
        addLog('MANUAL', 'Mikrofon siaran diaktifkan (Simulator)', 'Siaran suara aktif menggunakan modul simulasi gelombang suara.', 'SUCCESS');
      }
    } else {
      // Turn off
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach(track => track.stop());
        micStreamRef.current = null;
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
        audioContextRef.current = null;
      }
      if (isBgmActive) {
        setAmbientVolume(bgmVolume / 100);
      }
      setIsMicActive(false);
      addMqttLog('[LIVE-MIC] Broadcast ended.');
      addLog('MANUAL', 'Siaran langsung selesai', 'Mikrofon ditutup, volume audio kembali normal.', 'SUCCESS');
    }
  };

  // Text-To-Speech Broadcaster with Automated Ducking & Chime Intro
  const handleTTSBroadcast = async () => {
    if (isTtsBroadcasting || !ttsText.trim()) return;
    setIsTtsBroadcasting(true);
    const startTime = Date.now();
    
    addMqttLog(`[AI-TTS-BROADCAST] Generating speech: "${ttsText.substring(0, 40)}..."`);
    addLog('TTS', 'Memulai Siaran AI TTS', 'Memulai penggabungan musik intro chime dan pembacaan teks otomatis.', 'SUCCESS');

    try {
      // 1. Highlight all zones as receiving announcement
      const activeZoneIds = zones.filter(z => z.active).map(z => z.id);
      const targetZones = activeZoneIds.length > 0 ? activeZoneIds : ['z_1', 'z_2', 'z_3', 'z_4'];
      setActiveZoneAudioIds(targetZones);

      // 2. Duck background music
      if (isBgmActive) {
        setAmbientVolume(0.01);
      }

      // 3. Play selected Intro Chime
      setIsPlayingSound(true);
      setActiveSoundName(`AI Intro Chime: ${ttsIntroChime}`);
      await playTriggerSound(ttsIntroChime, 0.85);

      // 4. Speak text using browser speech synthesis
      setActiveSoundName(`AI Penyiar Suara: Menyiarkan teks...`);
      await triggerTTSDirectly(ttsText, 1.0);

      // 5. Restore background music
      if (isBgmActive) {
        setAmbientVolume(bgmVolume / 100);
      }

      setActiveZoneAudioIds([]);
      setIsPlayingSound(false);
      setActiveSoundName('');
      setIsTtsBroadcasting(false);

      const elapsed = Date.now() - startTime;
      addLog('TTS', 'Siaran AI TTS Sukses', `Teks disiarkan ke: ${targetZones.map(id => zones.find(z => z.id === id)?.name).join(', ')}`, 'SUCCESS', elapsed);

    } catch (e) {
      setActiveZoneAudioIds([]);
      setIsPlayingSound(false);
      setActiveSoundName('');
      setIsTtsBroadcasting(false);
      if (isBgmActive) setAmbientVolume(bgmVolume / 100);
      addLog('TTS', 'Siaran AI TTS Gagal', `${e}`, 'FAILED');
    }
  };

  // Helper promise for speech synthesis
  const triggerTTSDirectly = (text: string, volume: number): Promise<void> => {
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window)) {
        // Fallback simulation if browser doesn't support TTS
        setTimeout(() => {
          resolve();
        }, 3000);
        return;
      }

      // Cancel ongoing synthesis
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = ttsGender === 'female' ? 'id-ID' : 'en-US';
      utterance.volume = volume;
      utterance.rate = 0.85; // Natural clear pace for school acoustics

      // Attempt to find appropriate Indonesian/English voice if available
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        const idVoice = voices.find(v => v.lang.includes('ID') || v.lang.includes('id'));
        if (idVoice) utterance.voice = idVoice;
      }

      utterance.onend = () => {
        resolve();
      };

      utterance.onerror = () => {
        // Resolve anyway to prevent freezing
        resolve();
      };

      window.speechSynthesis.speak(utterance);
    });
  };

  // Emergency Mode Activator
  const triggerEmergency = (type: string) => {
    if (!isEmergencyActive) {
      setIsEmergencyActive(true);
      setEmergencyType(type);
      addMqttLog(`[EMERGENCY-OVERRIDE] Tracing extreme alert: ${type}!`);
      
      // Flash all relay channels instantly
      addMqttLog(`[PUBLISH] smartbell/schools/sc_991/devices/dev_e1/relays/command -> {"channels":["channel_1","channel_2","channel_3","channel_4"],"action":"ON","duration_seconds":3600}`);
      
      // Halt normal audio/mic/BGM
      stopAmbientBackgroundMusic();
      setIsBgmActive(false);
      setIsMicActive(false);

      // Force high intensity siren playing
      startEmergencySiren(1.0);
      setActiveZoneAudioIds(['z_1', 'z_2', 'z_3', 'z_4']);
      addLog('EMERGENCY', `AKTIVASI DARURAT: ${type.toUpperCase()}`, `Sistem membunyikan sirine bahaya evakuasi ke semua speaker dan memicu saklar relay pemadam/penghubung listrik fisik.`, 'FAILED', 0);
    } else {
      // Clear emergency
      stopEmergencySiren();
      setIsEmergencyActive(false);
      setEmergencyType('');
      setActiveZoneAudioIds([]);
      addMqttLog('[EMERGENCY-OVERRIDE] Alert cleared. System returning to normal diagnostic routines.');
      addLog('SYSTEM', 'Status Darurat Dibatalkan', 'Sistem kembali beroperasi normal secara kondusif.', 'SUCCESS');
    }
  };

  // Add Log Helper
  const addLog = (
    type: AuditLog['eventType'], 
    message: string, 
    details: string, 
    status: AuditLog['status'], 
    latency: number = 0
  ) => {
    const timestampStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const newLog: AuditLog = {
      id: `log_${Date.now()}`,
      timestamp: timestampStr,
      eventType: type,
      message,
      details,
      status,
      latencyMs: latency
    };
    setLogs(prev => [newLog, ...prev]);
  };

  const addMqttLog = (msg: string) => {
    const time = new Date().toLocaleTimeString();
    setMqttMessages(prev => [`[${time}] ${msg}`, ...prev.slice(0, 49)]);
  };

  // Schedule CRUD Operations
  const handleToggleSchedule = (id: string) => {
    setSchedules(prev => prev.map(s => {
      if (s.id === id) {
        const nextState = !s.enabled;
        addLog('SYSTEM', `Jadwal bel diubah`, `Bel '${s.name}' ${nextState ? 'diaktifkan' : 'dinonaktifkan'}.`, 'SUCCESS');
        return { ...s, enabled: nextState };
      }
      return s;
    }));
  };

  const handleCreateSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formTime.trim()) return;

    const newSched: SchoolSchedule = {
      id: `sc_${Date.now()}`,
      name: formName,
      time: formTime,
      chimeType: formChime,
      zones: formSelectedZones,
      days: [1,2,3,4,5],
      category: selectedCategory,
      enabled: true,
      announcementText: formTts.trim() || undefined,
      volume: formVolume
    };

    setSchedules(prev => [...prev, newSched]);
    addLog('SYSTEM', `Jadwal bel baru dibuat`, `Jadwal '${formName}' disetel pukul ${formTime} (${formChime}).`, 'SUCCESS');
    
    // Reset form
    setFormName('');
    setFormTime('08:00');
    setFormChime('deng_dong');
    setFormSelectedZones(['z_1']);
    setFormVolume(80);
    setFormTts('');
    setShowAddForm(false);
  };

  const handleDeleteSchedule = (id: string, name: string) => {
    setSchedules(prev => prev.filter(s => s.id !== id));
    addLog('SYSTEM', `Jadwal bel dihapus`, `Jadwal '${name}' telah disingkirkan dari database lokal.`, 'SUCCESS');
  };

  const toggleZoneManual = (id: string) => {
    setZones(prev => prev.map(z => {
      if (z.id === id) {
        const nextState = !z.active;
        addMqttLog(`[ZONE-MATRIX] Toggle physical speaker node ${z.name}: ${nextState ? 'ROUTED' : 'DISCONNECTED'}`);
        return { ...z, active: nextState };
      }
      return z;
    }));
  };

  // Export audit log report
  const handleExportCSV = () => {
    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent += 'ID,Waktu,Tipe Event,Pesan,Keterangan,Status,Latensi (ms)\n';
    
    logs.forEach(l => {
      const row = `"${l.id}","${l.timestamp}","${l.eventType}","${l.message.replace(/"/g, '""')}","${l.details.replace(/"/g, '""')}","${l.status}",${l.latencyMs}`;
      csvContent += row + '\n';
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `smartbell_audit_trail_${new Date().toISOString().substring(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    addLog('SYSTEM', 'Laporan Audit Diekspor', 'Database riwayat performa diekspor sukses ke format CSV.', 'SUCCESS');
  };

  // Copy Code to Clipboard
  const copyToClipboard = (code: string, index: number) => {
    navigator.clipboard.writeText(code);
    setCopiedIndex(index);
    setTimeout(() => {
      setCopiedIndex(null);
    }, 2000);
  };

  // Filtering Logs
  const filteredLogs = logs.filter(l => {
    const matchesSearch = l.message.toLowerCase().includes(logSearch.toLowerCase()) || 
                          l.details.toLowerCase().includes(logSearch.toLowerCase());
    const matchesType = logFilter === 'ALL' || l.eventType === logFilter;
    return matchesSearch && matchesType;
  });

  return (
    <div className="min-h-screen bg-[#0c0e14] text-slate-100 font-sans selection:bg-indigo-500 selection:text-white flex flex-col antialiased relative overflow-hidden">
      
      {/* Background gradients and blur spots */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#1a1c2c] via-[#0c0e14] to-[#1a1c2c] pointer-events-none"></div>
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-500/20 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-600/20 rounded-full blur-[120px] pointer-events-none"></div>

      <div className="relative z-10 flex flex-col min-h-screen">
        {/* GLASHMORPHIC GLOBAL STATUS ALERT DURING EMERGENCY OVERRIDE */}
        {isEmergencyActive && (
          <div className="bg-red-600/80 backdrop-blur-xl text-white px-4 py-3 text-center sticky top-0 z-50 animate-pulse border-b border-red-500/30 flex items-center justify-center gap-3">
            <ShieldAlert className="w-6 h-6 shrink-0" />
            <span className="font-bold tracking-wide">
              EMERGENCY OVERRIDE TERDETEKSI: MODE {emergencyType.toUpperCase()} AKTIF! SIRINE BERDENGUNG PADA 100% VOLUME.
            </span>
            <button 
              onClick={() => triggerEmergency('')}
              className="bg-white text-red-700 font-bold px-3 py-1 rounded-full text-xs hover:bg-slate-100 transition shadow"
            >
              MATIKAN ALARM
            </button>
          </div>
        )}

        {/* HEADER BAR */}
        <header className="border-b border-white/10 bg-white/5 backdrop-blur-xl sticky top-0 z-40 transition-all">
          <div className="max-w-7xl mx-auto px-4 py-3 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
            
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-indigo-500 rounded-xl shadow-lg shadow-indigo-500/20">
                <Bell className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold tracking-tight">
                    SMARTBELL <span className="text-indigo-400">SCHOOL</span>
                  </h1>
                  <span className="text-[10px] bg-indigo-950 text-indigo-400 font-medium px-2 py-0.5 rounded-full border border-indigo-900">
                    ENTERPRISE v3.5
                  </span>
                </div>
                <p className="text-xs text-slate-400">Offline-First Automatic Edge Bell Controller</p>
              </div>
            </div>

            {/* CLOCK & COUNTER FOR IMMEDIATE USER FEEDBACK */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-6">
              <div className="flex items-center gap-2.5 bg-white/5 px-3.5 py-1.5 rounded-xl border border-white/10">
                <Clock className="w-4.5 h-4.5 text-indigo-400" />
                <div className="text-right">
                  <span className="font-mono text-sm tracking-widest text-slate-100 font-bold">
                    {currentTime.toLocaleTimeString('id-ID')}
                  </span>
                  <span className="block text-[9px] text-slate-400 font-mono">
                    {currentTime.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' })}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 bg-indigo-500/10 px-3.5 py-1.5 rounded-xl border border-indigo-500/20">
                <div className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
                <div className="text-left">
                  <span className="text-[10px] text-indigo-400 uppercase font-mono block">Next Chime</span>
                  <span className="font-mono text-xs text-indigo-200 font-bold tracking-tight">
                    {nextSchedule ? `${nextSchedule.name} (${nextSchedule.time})` : 'No Schedule'}
                  </span>
                </div>
              </div>

              {/* QUICK TOGGLE ACTIVE TABS */}
              <nav className="flex bg-black/25 p-1 rounded-xl border border-white/5">
                <button
                  onClick={() => setActiveTab('dashboard')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    activeTab === 'dashboard' 
                      ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20' 
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Dashboard Panel
                </button>
                <button
                  onClick={() => setActiveTab('monitoring')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    activeTab === 'monitoring' 
                      ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20' 
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Telemetry & Telematics
                </button>
                <button
                  onClick={() => setActiveTab('blueprints')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                    activeTab === 'blueprints' 
                      ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20' 
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Code className="w-3.5 h-3.5" />
                  Code Blueprints
                </button>
              </nav>

            </div>

          </div>
        </header>

        {/* SUB-NAV ACADEMIC CATEGORY STATUS BAR */}
        <section className="bg-white/2 backdrop-blur-md border-b border-white/5 py-2">
          <div className="max-w-7xl mx-auto px-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3">
              <span className="text-slate-400 font-medium">Kalender Aktif:</span>
              <div className="flex gap-1">
                {['Reguler', 'Ramadhan', 'Ujian', 'PPDB'].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => {
                      setSelectedCategory(cat);
                      addLog('SYSTEM', 'Kalender Bel Diubah', `Kategori bel aktif digeser ke kalender '${cat}'.`, 'SUCCESS');
                    }}
                    className={`px-2.5 py-1 rounded-md font-semibold transition ${
                      selectedCategory === cat 
                        ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30' 
                        : 'text-slate-500 hover:text-slate-400 hover:bg-white/5'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-4 text-slate-400">
              <span className="flex items-center gap-1.5">
                <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                <span className="font-mono text-[11px] text-slate-300">IoT Broker: connected (Mosquitto)</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-indigo-400" />
                <span className="font-mono text-[11px] text-slate-300">Edge Sync: 100% offline-ready</span>
              </span>
            </div>
          </div>
        </section>

        {/* MAIN CONTAINER */}
        <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        
        {activeTab === 'dashboard' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            {/* COLUMN LEFT: CLOCK, COUNTER, QUICK TEST, BGM, & MICROPHONE BROADCASTER */}
            <div className="lg:col-span-4 space-y-6">
              
              {/* LARGE DYNAMIC DETECTABLE WALL CLOCK CARD */}
              <div className="relative overflow-hidden bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-6 shadow-xl">
                <div className="absolute top-[-10%] right-[-10%] w-36 h-36 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
                <div className="absolute bottom-[-10%] left-[-10%] w-24 h-24 bg-blue-500/5 rounded-full blur-2xl pointer-events-none" />
                
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Deterministic Scheduler Heartbeat</h3>
                
                <div className="flex items-baseline justify-between mt-1">
                  <div className="font-mono text-4xl sm:text-5xl font-black tracking-widest text-white drop-shadow">
                    {currentTime.toLocaleTimeString('id-ID')}
                  </div>
                  <span className="text-xs font-mono font-bold bg-white/5 text-slate-300 px-2 py-1 rounded border border-white/10">
                    UTC +07
                  </span>
                </div>

                <div className="mt-4 pt-4 border-t border-white/10 flex items-center justify-between">
                  <div>
                    <span className="block text-[11px] text-slate-400">Next Automatic Trigger in:</span>
                    <span className="font-mono text-xl font-bold text-indigo-400">{countdownString}</span>
                  </div>
                  {nextSchedule && (
                    <div className="text-right">
                      <span className="block text-[11px] text-slate-400">Target Bel:</span>
                      <span className="text-xs font-semibold text-slate-200 block truncate max-w-[120px]">{nextSchedule.name}</span>
                      <span className="text-[10px] font-mono text-indigo-400/80">{nextSchedule.time}</span>
                    </div>
                  )}
                </div>

                {/* CURRENT PLAYING CHIME WAVE INDICATOR */}
                {isPlayingSound && (
                  <div className="mt-4 p-3 bg-indigo-500/20 border border-indigo-500/30 rounded-xl flex items-center gap-3 animate-pulse">
                    <Volume2 className="w-5 h-5 text-indigo-400 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <span className="block text-[9px] text-indigo-300 uppercase font-bold tracking-widest">Active Sound Channel</span>
                      <p className="text-xs font-semibold text-indigo-200 truncate">{activeSoundName}</p>
                    </div>
                    {/* Tiny visual animated soundbar waves */}
                    <div className="flex items-end gap-1.5 h-6">
                      <div className="w-1 bg-indigo-400 rounded-full h-full animate-bounce" style={{ animationDelay: '0.1s' }} />
                      <div className="w-1 bg-indigo-400 rounded-full h-4 animate-bounce" style={{ animationDelay: '0.3s' }} />
                      <div className="w-1 bg-indigo-400 rounded-full h-full animate-bounce" style={{ animationDelay: '0.5s' }} />
                    </div>
                  </div>
                )}
              </div>

              {/* MIC BROADCASTER & VOICE BROADCAST SIMULATION */}
              <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-6 shadow-xl">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Mic className="w-5 h-5 text-indigo-400" />
                    <h3 className="font-bold text-sm text-slate-200">Live Mic & Announcement Station</h3>
                  </div>
                  <span className={`h-2.5 w-2.5 rounded-full ${isMicActive ? 'bg-red-500 animate-ping' : 'bg-slate-700'}`} />
                </div>

                <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                  Fungsi siaran langsung operator sekolah. Hubungkan mic perangkat Anda atau simulasikan pemancaran sinyal audio IP ke seluruh speaker.
                </p>

                {/* Simulated Oscilloscope Waveform Canvas */}
                <div className="relative h-20 bg-black/35 rounded-xl border border-white/5 mb-4 overflow-hidden">
                  <canvas 
                    ref={canvasRef} 
                    width={400} 
                    height={80} 
                    className="w-full h-full block"
                  />
                  {!isMicActive && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                      <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">Microphone Offline</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-4">
                  <button
                    onClick={toggleMicrophone}
                    className={`flex-1 flex items-center justify-center gap-2 py-2 px-4 rounded-xl font-bold text-xs transition-all ${
                      isMicActive 
                        ? 'bg-red-600 text-white shadow-lg shadow-red-600/20 hover:bg-red-500' 
                        : 'bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10'
                    }`}
                  >
                    {isMicActive ? (
                      <>
                        <MicOff className="w-4 h-4" />
                        Matikan Siaran
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4 text-indigo-400" />
                        Aktifkan Siaran
                      </>
                    )}
                  </button>

                  <div className="w-24">
                    <label className="text-[10px] font-mono text-slate-400 block mb-1 text-right">Volume: {micVolume}%</label>
                    <input 
                      type="range" 
                      min="0" 
                      max="100" 
                      value={micVolume}
                      onChange={(e) => setMicVolume(Number(e.target.value))}
                      className="w-full accent-indigo-400 h-1 bg-white/10 rounded-lg appearance-none cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* BACKGROUND MUSIC & PLAYLIST INTEGRATION (MIXER) */}
              <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-6 shadow-xl">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Music className="w-5 h-5 text-indigo-400" />
                    <h3 className="font-bold text-sm text-slate-200">BGM & Ambient Player</h3>
                  </div>
                  <span className={`h-2.5 w-2.5 rounded-full ${isBgmActive ? 'bg-emerald-500' : 'bg-slate-700'}`} />
                </div>

                <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                  Putar musik latar instrumental/lagu wajib sebelum jam masuk sekolah, istirahat, atau relaksasi. BGM otomatis ter-duck (mengecil) secara halus saat bel berbunyi.
                </p>

                <div className="p-3 bg-black/20 rounded-xl border border-white/5 mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ListMusic className="w-4.5 h-4.5 text-slate-400" />
                    <div>
                      <span className="text-[10px] text-slate-500 block uppercase font-mono">Looping Playlist</span>
                      <span className="text-xs text-slate-300 font-semibold">Instrumental Relaksasi</span>
                    </div>
                  </div>
                  {isBgmActive && (
                    <span className="text-[10px] font-mono bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded border border-indigo-500/30">
                      Playing
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-4">
                  <button
                    onClick={toggleBgm}
                    className={`flex-1 flex items-center justify-center gap-2 py-2 px-4 rounded-xl font-bold text-xs transition ${
                      isBgmActive 
                        ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20' 
                        : 'bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10'
                    }`}
                  >
                    {isBgmActive ? (
                      <>
                        <Square className="w-3.5 h-3.5" />
                        Stop Background Music
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 text-indigo-400" />
                        Play Background Music
                      </>
                    )}
                  </button>

                  <div className="w-24">
                    <label className="text-[10px] font-mono text-slate-400 block mb-1 text-right">Volume: {bgmVolume}%</label>
                    <input 
                      type="range" 
                      min="0" 
                      max="100" 
                      value={bgmVolume}
                      onChange={handleBgmVolumeChange}
                      className="w-full accent-indigo-400 h-1 bg-white/10 rounded-lg appearance-none cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* EMERGENCY TRIGGER SYSTEM (SAFETY BLOCK) */}
              <div className="bg-red-500/10 backdrop-blur-xl border border-red-500/20 rounded-3xl p-6 shadow-xl">
                <div className="flex items-center gap-2 mb-3">
                  <ShieldAlert className="w-5 h-5 text-red-400" />
                  <h3 className="font-bold text-sm text-red-400">Emergency Override Desk</h3>
                </div>
                <p className="text-xs text-red-300/80 mb-4 leading-relaxed">
                  Aktivasi tombol darurat otomatis mematikan seluruh alunan audio, mengaktifkan semua relay area, dan membunyikan sirine siaga evakuasi.
                </p>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => triggerEmergency('kebakaran')}
                    className={`py-2 px-1 rounded-xl text-[10px] font-bold transition border ${
                      isEmergencyActive && emergencyType === 'kebakaran'
                        ? 'bg-red-600 text-white border-red-500 shadow-lg shadow-red-600/50'
                        : 'bg-red-500/10 text-red-400 border-red-500/20 hover:bg-red-500/20'
                    }`}
                  >
                    🔥 KEBAKARAN
                  </button>
                  <button
                    onClick={() => triggerEmergency('gempa')}
                    className={`py-2 px-1 rounded-xl text-[10px] font-bold transition border ${
                      isEmergencyActive && emergencyType === 'gempa'
                        ? 'bg-red-600 text-white border-red-500 shadow-lg shadow-red-600/50'
                        : 'bg-red-500/10 text-red-400 border-red-500/20 hover:bg-red-500/20'
                    }`}
                  >
                    🌋 GEMPA BUMI
                  </button>
                  <button
                    onClick={() => triggerEmergency('evakuasi')}
                    className={`py-2 px-1 rounded-xl text-[10px] font-bold transition border ${
                      isEmergencyActive && emergencyType === 'evakuasi'
                        ? 'bg-red-600 text-white border-red-500 shadow-lg shadow-red-600/50'
                        : 'bg-red-500/10 text-red-400 border-red-500/20 hover:bg-red-500/20'
                    }`}
                  >
                    🚨 EVAKUASI
                  </button>
                </div>
              </div>

            </div>

            {/* COLUMN MIDDLE: BELL SCHEDULER & ZONE MATRIX */}
            <div className="lg:col-span-8 space-y-6">
              
              {/* SCHEDULER TABLE INTERACTIVE CARD */}
              <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-6 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                  <div>
                    <h3 className="font-bold text-base text-slate-100 flex items-center gap-2">
                      <Bell className="w-5 h-5 text-indigo-400" />
                      Deterministic Offline Bell Scheduler
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">Semua bel terdaftar akan berbunyi tepat waktu di latar belakang tanpa akses internet.</p>
                  </div>
                  
                  <button
                    onClick={() => setShowAddForm(!showAddForm)}
                    className="flex items-center justify-center gap-1.5 py-1.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition shrink-0 shadow-lg shadow-indigo-600/20"
                  >
                    <Plus className="w-4 h-4" />
                    Tambah Jadwal
                  </button>
                </div>

                {/* ADD SCHEDULE FORM BLOCK */}
                {showAddForm && (
                  <form onSubmit={handleCreateSchedule} className="bg-black/30 p-4 rounded-xl border border-white/10 mb-6 space-y-4 animate-fadeIn">
                    <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-2">
                      <span className="text-xs font-bold text-indigo-400">Jadwal Bel Baru (Kategori {selectedCategory})</span>
                      <button type="button" onClick={() => setShowAddForm(false)} className="text-slate-500 hover:text-slate-400">
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-[10px] font-mono text-slate-400 block mb-1">Nama Jadwal / Kegiatan</label>
                        <input 
                          type="text" 
                          required 
                          placeholder="Contoh: Bel Masuk Kelas" 
                          value={formName}
                          onChange={(e) => setFormName(e.target.value)}
                          className="w-full bg-black/25 border border-white/10 rounded-lg p-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-mono text-slate-400 block mb-1">Jam Pemicu (HH:MM)</label>
                          <input 
                            type="time" 
                            required 
                            value={formTime}
                            onChange={(e) => setFormTime(e.target.value)}
                            className="w-full bg-black/25 border border-white/10 rounded-lg p-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-mono text-slate-400 block mb-1">Nada Bel (Chime)</label>
                          <select 
                            value={formChime}
                            onChange={(e) => setFormChime(e.target.value)}
                            className="w-full bg-black/25 border border-white/10 rounded-lg p-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                          >
                            {CHIMES.map(c => (
                              <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-[10px] font-mono text-slate-400 block mb-1">Teks Suara Pengumuman AI TTS (Opsional)</label>
                        <input 
                          type="text" 
                          placeholder="Disuarakan otomatis pasca chime bel" 
                          value={formTts}
                          onChange={(e) => setFormTts(e.target.value)}
                          className="w-full bg-black/25 border border-white/10 rounded-lg p-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-mono text-slate-400 block mb-1">Distribusi Zona Audio</label>
                        <div className="flex gap-2 flex-wrap pt-1">
                          {zones.map(z => (
                            <button
                              key={z.id}
                              type="button"
                              onClick={() => {
                                setFormSelectedZones(prev => 
                                  prev.includes(z.id) ? prev.filter(id => id !== z.id) : [...prev, z.id]
                                );
                              }}
                              className={`px-2 py-1 rounded text-[10px] font-semibold border transition ${
                                formSelectedZones.includes(z.id)
                                  ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500'
                                  : 'bg-black/20 text-slate-400 border-white/5 hover:bg-white/5'
                              }`}
                            >
                              {z.name.replace('Zone ', '')}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                      <div className="flex-1">
                        <label className="text-[10px] font-mono text-slate-400 block mb-1">Volume Output Speaker: {formVolume}%</label>
                        <input 
                          type="range" 
                          min="10" 
                          max="100" 
                          value={formVolume}
                          onChange={(e) => setFormVolume(Number(e.target.value))}
                          className="w-full accent-indigo-400 h-1 bg-black/25 rounded appearance-none"
                        />
                      </div>

                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowAddForm(false)}
                          className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-white/5 hover:bg-white/10 text-slate-400 border border-white/10"
                        >
                          Batal
                        </button>
                        <button
                          type="submit"
                          className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20"
                        >
                          Simpan Jadwal
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {/* SCHEDULE LIST TABLE */}
                <div className="overflow-x-auto rounded-2xl border border-white/10 bg-black/10">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-white/5 border-b border-white/10 text-slate-400 font-mono">
                        <th className="py-2.5 px-4 font-semibold text-[10px] uppercase">Waktu</th>
                        <th className="py-2.5 px-4 font-semibold text-[10px] uppercase">Nama Kegiatan</th>
                        <th className="py-2.5 px-4 font-semibold text-[10px] uppercase">Nada Bel</th>
                        <th className="py-2.5 px-4 font-semibold text-[10px] uppercase">Distribusi Area</th>
                        <th className="py-2.5 px-4 font-semibold text-[10px] uppercase text-center">Volume</th>
                        <th className="py-2.5 px-4 font-semibold text-[10px] uppercase text-center">Status</th>
                        <th className="py-2.5 px-4 font-semibold text-[10px] uppercase text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {schedules.filter(s => s.category === selectedCategory).length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-slate-500 font-medium">
                            Belum ada jadwal yang dikonfigurasi untuk kalender {selectedCategory}.
                          </td>
                        </tr>
                      ) : (
                        schedules
                          .filter(s => s.category === selectedCategory)
                          .sort((a,b) => a.time.localeCompare(b.time))
                          .map((s) => {
                            const isCurrentlyPlaying = activeZoneAudioIds.length > 0 && activeZoneAudioIds.some(id => s.zones.includes(id));
                            return (
                              <tr 
                                key={s.id} 
                                className={`transition group hover:bg-white/5 ${
                                  !s.enabled ? 'opacity-50' : ''
                                } ${isCurrentlyPlaying ? 'bg-indigo-500/10' : ''}`}
                              >
                                <td className="py-3 px-4 font-mono font-bold text-white text-sm whitespace-nowrap">
                                  {s.time}
                                </td>
                                <td className="py-3 px-4 font-semibold text-slate-200">
                                  <div>
                                    <span className="block">{s.name}</span>
                                    {s.announcementText && (
                                      <span className="block text-[10px] text-indigo-400 font-normal italic truncate max-w-[180px]">
                                        📢 Voice announcement active
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-3 px-4 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                                  {s.chimeType === 'westminster' && '🔔 Westminster'}
                                  {s.chimeType === 'deng_dong' && '🔔 Deng-Dong'}
                                  {s.chimeType === 'three_tone' && '🔔 Arpeggio'}
                                  {s.chimeType === 'classic' && '🔔 Classic Bell'}
                                  {s.chimeType === 'gong' && '🔔 Digital Gong'}
                                </td>
                                <td className="py-3 px-4">
                                  <div className="flex flex-wrap gap-1">
                                    {s.zones.map(zId => {
                                      const zoneName = zones.find(z => z.id === zId)?.name.replace('Zone ', '') || zId;
                                      return (
                                        <span key={zId} className="bg-white/5 text-slate-300 px-1.5 py-0.5 rounded text-[9px] font-semibold font-mono border border-white/5">
                                          {zoneName}
                                        </span>
                                      );
                                    })}
                                  </div>
                                </td>
                                <td className="py-3 px-4 text-center font-mono font-bold text-indigo-400">
                                  {s.volume}%
                                </td>
                                <td className="py-3 px-4 text-center">
                                  <button
                                    onClick={() => handleToggleSchedule(s.id)}
                                    className={`mx-auto flex items-center justify-center h-5 w-10 rounded-full transition-all border ${
                                      s.enabled 
                                        ? 'bg-indigo-950 border-indigo-600 text-indigo-400' 
                                        : 'bg-black/20 border-white/10 text-slate-600'
                                    }`}
                                  >
                                    <span className={`block h-3 w-3 rounded-full transition-all ${
                                      s.enabled ? 'bg-indigo-400 translate-x-2' : 'bg-slate-600 -translate-x-2'
                                    }`} />
                                  </button>
                                </td>
                                <td className="py-3 px-4 text-right whitespace-nowrap">
                                  <div className="flex items-center justify-end gap-1.5 opacity-80 group-hover:opacity-100">
                                    <button
                                      title="Trigger / Uji Bunyi Bel"
                                      onClick={() => triggerScheduleAutomated(s)}
                                      className="p-1 text-emerald-400 hover:bg-emerald-950/60 rounded border border-transparent hover:border-emerald-900 transition"
                                    >
                                      <Play className="w-4.5 h-4.5" />
                                    </button>
                                    <button
                                      title="Hapus Jadwal"
                                      onClick={() => handleDeleteSchedule(s.id, s.name)}
                                      className="p-1 text-rose-400 hover:bg-rose-950/60 rounded border border-transparent hover:border-rose-900 transition"
                                    >
                                      <Trash2 className="w-4.5 h-4.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* INTEGRASI AUDIO CHIMES & SOUND LIBRARY */}
              <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-6 shadow-xl">
                <h3 className="font-bold text-sm text-slate-200 mb-3 flex items-center gap-2">
                  <Volume2 className="w-5 h-5 text-indigo-400" />
                  SmartBell Built-In Sound Library & Chimes
                </h3>
                <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                  Uji coba library suara bawaan yang tertanam langsung di sistem. Anda dapat memicu manual dan mendengar nadanya di browser.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                  {CHIMES.map(chime => {
                    const isCurrentlyThisPlaying = isPlayingSound && activeSoundName.includes(chime.id);
                    return (
                      <div 
                        key={chime.id}
                        className={`bg-black/30 border rounded-xl p-3 flex flex-col justify-between transition ${
                          isCurrentlyThisPlaying ? 'border-indigo-500 shadow-lg shadow-indigo-500/10' : 'border-white/5'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-bold text-slate-200">{chime.name}</span>
                            <span className="text-[9px] font-mono text-slate-500">{chime.duration}</span>
                          </div>
                          <p className="text-[10px] text-slate-400 leading-normal line-clamp-2">{chime.description}</p>
                        </div>

                        <button
                          onClick={() => handleTestChimeOnDemand(chime.id)}
                          className="mt-3 py-1 bg-white/5 hover:bg-white/10 text-slate-300 font-bold text-[10px] rounded border border-white/10 flex items-center justify-center gap-1.5 transition"
                        >
                          <Play className="w-3 h-3 text-indigo-400" />
                          Uji Chime
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* AUTOMATED TEXT TO SPEECH & ANNOUNCEMENT MIXER STATION */}
              <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-6 shadow-xl">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-sm text-slate-200 flex items-center gap-2">
                    <Laptop className="w-5 h-5 text-indigo-400" />
                    On-Demand AI Text-To-Speech (TTS) Generator
                  </h3>
                  <span className="text-[10px] bg-indigo-950 text-indigo-400 font-bold px-2 py-0.5 rounded border border-indigo-900">
                    Dual Voice Synthesizer
                  </span>
                </div>
                <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                  Tulis teks pengumuman yang diinginkan. Sistem secara cerdas akan me-duck musik latar belakang secara halus, membunyikan nada Intro Chime, lalu membacakan pengumuman dengan suara natural AI.
                </p>

                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] font-mono text-slate-400 block mb-1">Teks Pengumuman Suara (TTS)</label>
                    <textarea
                      rows={2}
                      value={ttsText}
                      onChange={(e) => setTtsText(e.target.value)}
                      placeholder="Masukkan teks pengumuman di sini..."
                      className="w-full bg-black/25 border border-white/10 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-indigo-500 resize-none leading-relaxed"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[10px] font-mono text-slate-400 block mb-1">Chime Intro Pembuka</label>
                      <select
                        value={ttsIntroChime}
                        onChange={(e) => setTtsIntroChime(e.target.value)}
                        className="w-full bg-black/25 border border-white/10 rounded-lg p-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
                      >
                        {CHIMES.map(c => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] font-mono text-slate-400 block mb-1">Karakter Pengisi Suara (AI)</label>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setTtsGender('female')}
                          className={`py-2 rounded-lg text-xs font-semibold border transition ${
                            ttsGender === 'female'
                              ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500'
                              : 'bg-black/20 text-slate-400 border-white/5 hover:bg-white/5'
                          }`}
                        >
                          Guru Wanita
                        </button>
                        <button
                          type="button"
                          onClick={() => setTtsGender('male')}
                          className={`py-2 rounded-lg text-xs font-semibold border transition ${
                            ttsGender === 'male'
                              ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500'
                              : 'bg-black/20 text-slate-400 border-white/5 hover:bg-white/5'
                          }`}
                        >
                          Guru Pria
                        </button>
                      </div>
                    </div>

                    <div className="flex items-end">
                      <button
                        onClick={handleTTSBroadcast}
                        disabled={isTtsBroadcasting || !ttsText.trim()}
                        className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/20 transition flex items-center justify-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Siarkan Pengumuman AI
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* MULTI ZONE AUDIO SPEAKER MATRIX ROUTING GRID */}
              <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-6 shadow-xl">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-bold text-sm text-slate-200 flex items-center gap-2">
                    <Settings className="w-5 h-5 text-indigo-400" />
                    Multi-Zone Speaker Matrix Routing
                  </h3>
                  <span className="text-[10px] text-slate-400 font-mono">Analog Relay & IP Audio</span>
                </div>
                <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                  Pemetaan distribusi audio per wilayah sekolah. Centang zona untuk memfokuskan pemutaran manual, atau lihat deteksi visual gelombang audio yang memancar saat bel otomatis berbunyi.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  {zones.map(z => {
                    const isZoneCurrentlyPlaying = activeZoneAudioIds.includes(z.id);
                    return (
                      <div 
                        key={z.id}
                        onClick={() => toggleZoneManual(z.id)}
                        className={`border rounded-xl p-3 cursor-pointer transition flex flex-col justify-between relative overflow-hidden ${
                          isZoneCurrentlyPlaying 
                            ? 'bg-indigo-950/20 border-indigo-500 shadow-md shadow-indigo-500/10' 
                            : z.active
                              ? 'bg-black/25 border-white/10'
                              : 'bg-black/10 border-white/5 opacity-60'
                        }`}
                      >
                        {/* Audio Wave Glow Rings */}
                        {isZoneCurrentlyPlaying && (
                          <div className="absolute -right-6 -bottom-6 w-16 h-16 bg-indigo-500/20 rounded-full blur-xl animate-pulse" />
                        )}

                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-xs font-bold text-slate-100">{z.name}</span>
                            <div className="flex items-center gap-1">
                              {isZoneCurrentlyPlaying ? (
                                <div className="flex gap-0.5 items-end h-3">
                                  <div className="w-0.5 bg-indigo-400 h-full animate-bounce" style={{ animationDelay: '0.1s' }} />
                                  <div className="w-0.5 bg-indigo-400 h-2.5 animate-bounce" style={{ animationDelay: '0.4s' }} />
                                  <div className="w-0.5 bg-indigo-400 h-full animate-bounce" style={{ animationDelay: '0.2s' }} />
                                </div>
                              ) : (
                                <div className={`w-1.5 h-1.5 rounded-full ${z.active ? 'bg-indigo-400' : 'bg-slate-600'}`} />
                              )}
                            </div>
                          </div>
                          <p className="text-[10px] text-slate-400 leading-normal">{z.description}</p>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-white/5 flex items-center justify-between text-[9px] font-mono text-slate-500">
                          <span>GPIO channel: {z.id.replace('z_','CH_')}</span>
                          <span className={z.active ? 'text-indigo-400 font-bold' : ''}>
                            {z.active ? 'ROUTED' : 'MUTED'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>

          </div>
        )}

        {/* TELEMETRY & DIAGNOSTICS MONITOR TAB */}
        {activeTab === 'monitoring' && (
          <div className="space-y-6 animate-fadeIn">
            
            {/* GRID 3 COLUMNS: LIVE METRICS, DEVICE STATUS, MQTT STREAM */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              
              {/* LIVE EDGE SYSTEM HEALTH TELEMETRY */}
              <div className="lg:col-span-4 bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-6 shadow-xl">
                <h3 className="font-bold text-base text-slate-100 mb-4 flex items-center gap-2">
                  <Cpu className="w-5 h-5 text-indigo-400" />
                  Edge Controller Telemetry (Live)
                </h3>

                <div className="space-y-4">
                  {/* CPU Usage Gauge */}
                  <div>
                    <div className="flex justify-between text-xs font-mono mb-1">
                      <span className="text-slate-400">CPU Usage (Raspberry Pi Node)</span>
                      <span className="text-white font-bold">{telemetry.cpu}%</span>
                    </div>
                    <div className="h-2 bg-black/25 rounded-full overflow-hidden border border-white/5">
                      <div 
                        className="h-full bg-gradient-to-r from-indigo-500 to-indigo-600 transition-all duration-1000"
                        style={{ width: `${telemetry.cpu}%` }}
                      />
                    </div>
                  </div>

                  {/* RAM Usage Gauge */}
                  <div>
                    <div className="flex justify-between text-xs font-mono mb-1">
                      <span className="text-slate-400">RAM Allocation (DDR4 Cache)</span>
                      <span className="text-white font-bold">{telemetry.ram}%</span>
                    </div>
                    <div className="h-2 bg-black/25 rounded-full overflow-hidden border border-white/5">
                      <div 
                        className="h-full bg-gradient-to-r from-indigo-500 to-purple-600 transition-all duration-1000"
                        style={{ width: `${telemetry.ram}%` }}
                      />
                    </div>
                  </div>

                  {/* System Temp Gauge */}
                  <div>
                    <div className="flex justify-between text-xs font-mono mb-1">
                      <span className="text-slate-400">Core temperature</span>
                      <span className="text-white font-bold">42.8 °C</span>
                    </div>
                    <div className="h-2 bg-black/25 rounded-full overflow-hidden border border-white/5">
                      <div 
                        className="h-full bg-emerald-500"
                        style={{ width: '42%' }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-4 border-t border-white/10">
                    <div className="p-3 bg-black/20 rounded-xl border border-white/5 text-center">
                      <span className="text-[10px] text-slate-500 block uppercase font-mono mb-0.5">UPS Battery State</span>
                      <span className="text-xs font-bold text-slate-200">100% (AC Mains OK)</span>
                    </div>
                    <div className="p-3 bg-black/20 rounded-xl border border-white/5 text-center">
                      <span className="text-[10px] text-slate-500 block uppercase font-mono mb-0.5">Network Latency</span>
                      <span className="text-xs font-bold text-indigo-400 font-mono">{telemetry.networkLatency} ms</span>
                    </div>
                  </div>

                  <div className="p-3 bg-black/20 border border-white/5 rounded-xl">
                    <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5 font-mono">
                      <span>Total Speakers:</span>
                      <span className="text-slate-200 font-bold">{telemetry.totalSpeakers} Node</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5 font-mono">
                      <span>Speakers Active:</span>
                      <span className="text-emerald-400 font-bold">{telemetry.activeSpeakers} Connected</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                      <span>Failed speaker nodes:</span>
                      <span className="text-rose-400 font-bold">0 Node</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* INDUSTRIAL HARDWARE RELAY BOARD SIMULATION */}
              <div className="lg:col-span-4 bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-6 shadow-xl">
                <h3 className="font-bold text-base text-slate-100 mb-4 flex items-center gap-2">
                  <Settings className="w-5 h-5 text-indigo-400" />
                  GPIO Hardware Relay Panel
                </h3>
                <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                  Pemicuan analog saklar amplifier sekolah terhubung ke Raspberry Pi pin BCM. Sinyal ON mengaktifkan tegangan speaker di koridor yang ditentukan.
                </p>

                <div className="space-y-3">
                  {zones.map((z, idx) => {
                    const isRelayOn = activeZoneAudioIds.includes(z.id);
                    return (
                      <div 
                        key={z.id}
                        className="bg-black/30 p-3 rounded-xl border border-white/5 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-lg font-mono text-xs font-bold ${
                            isRelayOn 
                              ? 'bg-amber-500/10 text-amber-500' 
                              : 'bg-black/20 text-slate-500'
                          }`}>
                            R-{idx + 1}
                          </div>
                          <div>
                            <span className="text-xs font-bold text-slate-200 block">{z.name}</span>
                            <span className="text-[10px] text-slate-500 font-mono">BCM Pin: {z.id === 'z_1' ? 21 : z.id === 'z_2' ? 20 : z.id === 'z_3' ? 16 : 12}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                            isRelayOn 
                              ? 'bg-amber-950 text-amber-400 animate-pulse border border-amber-800' 
                              : 'bg-black/20 text-slate-600 border border-white/5'
                          }`}>
                            {isRelayOn ? 'RELAY_CLOSED (ON)' : 'RELAY_OPEN (OFF)'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* MQTT BRIDGE LIVE REALTIME TERMINAL CONSOLE */}
              <div className="lg:col-span-4 bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-6 shadow-xl flex flex-col h-[380px]">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-bold text-base text-slate-100 flex items-center gap-2">
                    <Terminal className="w-5 h-5 text-emerald-400" />
                    MQTT IoT Bridge Monitor
                  </h3>
                  <button 
                    onClick={() => setMqttMessages([])}
                    className="text-[10px] text-slate-500 hover:text-slate-400 uppercase font-mono"
                  >
                    Clear
                  </button>
                </div>
                <p className="text-xs text-slate-400 mb-4 leading-relaxed">
                  Log stream data bus MQTT Mosquitto secara realtime. Menunjukkan payload pertukaran data sinkronisasi relay fisik ESP32.
                </p>

                <div className="flex-1 bg-black/40 rounded-xl p-4 border border-white/5 font-mono text-[10px] overflow-y-auto text-emerald-400 space-y-2 select-text">
                  {mqttMessages.length === 0 ? (
                    <span className="text-slate-600 block italic">Waiting for telemetry and scheduled events...</span>
                  ) : (
                    mqttMessages.map((msg, i) => (
                      <div key={i} className="leading-relaxed border-b border-white/5 pb-1.5 last:border-0">
                        {msg}
                      </div>
                    ))
                  )}
                </div>
              </div>

            </div>

            {/* AUDIT LOG REPORTING AND HISTORY */}
            <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-6 shadow-xl">
              
              <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-4">
                <div>
                  <h3 className="font-bold text-sm text-slate-200">Pencatatan Audit Trail & Log Kinerja</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Semua latensi, pemicu bel, dan aktivitas darurat tercatat aman di SQLite lokal.</p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
                  
                  {/* Search */}
                  <div className="relative flex-1 sm:flex-initial">
                    <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                    <input 
                      type="text" 
                      placeholder="Cari log..."
                      value={logSearch}
                      onChange={(e) => setLogSearch(e.target.value)}
                      className="bg-black/25 border border-white/10 text-xs rounded-xl pl-9 pr-4 py-2 text-white focus:outline-none focus:border-indigo-500 w-full"
                    />
                  </div>

                  {/* Filter Select */}
                  <select
                    value={logFilter}
                    onChange={(e) => setLogFilter(e.target.value)}
                    className="bg-black/25 border border-white/10 text-xs rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-indigo-500 font-semibold"
                  >
                    <option value="ALL">Semua Event</option>
                    <option value="SCHEDULER">Automatic Bel</option>
                    <option value="MANUAL">Manual Trigger</option>
                    <option value="TTS">AI Broadcaster</option>
                    <option value="EMERGENCY">Keadaan Darurat</option>
                    <option value="SYSTEM">Sistem Core</option>
                    <option value="SYNC">Sinkronisasi Cloud</option>
                  </select>

                  <button
                    onClick={handleExportCSV}
                    className="flex items-center justify-center gap-1.5 py-2 px-3.5 bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 font-bold text-xs rounded-xl transition cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Ekspor CSV
                  </button>

                </div>
              </div>

              {/* TABLE AUDIT TRAILS */}
              <div className="overflow-x-auto rounded-2xl border border-white/10 bg-black/10">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-white/5 border-b border-white/10 text-slate-400 font-mono">
                      <th className="py-2 px-4 font-semibold text-[10px] uppercase">Waktu Stempel</th>
                      <th className="py-2 px-4 font-semibold text-[10px] uppercase text-center">Modul Event</th>
                      <th className="py-2 px-4 font-semibold text-[10px] uppercase">Judul Log</th>
                      <th className="py-2 px-4 font-semibold text-[10px] uppercase">Rincian Detil</th>
                      <th className="py-2 px-4 font-semibold text-[10px] uppercase text-center">Latensi</th>
                      <th className="py-2 px-4 font-semibold text-[10px] uppercase text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 font-mono text-[11px]">
                    {filteredLogs.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-600 italic">
                          Tidak ditemukan rekaman log audit yang cocok.
                        </td>
                      </tr>
                    ) : (
                      filteredLogs.map(l => (
                        <tr key={l.id} className="hover:bg-white/5 transition">
                          <td className="py-2.5 px-4 text-slate-400 whitespace-nowrap">{l.timestamp}</td>
                          <td className="py-2.5 px-4 text-center">
                            <span className={`px-2 py-0.5 rounded-[4px] text-[9px] font-bold ${
                              l.eventType === 'EMERGENCY' ? 'bg-rose-950 text-rose-400 border border-rose-900' :
                              l.eventType === 'SCHEDULER' ? 'bg-indigo-950 text-indigo-400 border border-indigo-900' :
                              l.eventType === 'TTS' ? 'bg-indigo-950 text-indigo-400 border border-indigo-900' :
                              l.eventType === 'SYSTEM' ? 'bg-white/5 text-slate-400 border border-white/10' :
                              'bg-amber-950 text-amber-400 border border-amber-900'
                            }`}>
                              {l.eventType}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 font-bold text-slate-200">{l.message}</td>
                          <td className="py-2.5 px-4 text-slate-400 max-w-[320px] truncate" title={l.details}>
                            {l.details}
                          </td>
                          <td className="py-2.5 px-4 text-center font-bold text-slate-300">
                            {l.latencyMs > 0 ? `${l.latencyMs}ms` : '-'}
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <span className={`inline-flex items-center gap-1 font-bold ${
                              l.status === 'SUCCESS' ? 'text-emerald-400' : 'text-rose-500'
                            }`}>
                              {l.status === 'SUCCESS' ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                              {l.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

            </div>

          </div>
        )}

        {/* ENTERPRISE CODE BLUEPRINT EXPLORER TAB */}
        {activeTab === 'blueprints' && (
          <div className="space-y-6 animate-fadeIn">
            
            <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-6 shadow-xl">
              <h2 className="text-base font-bold text-slate-100 flex items-center gap-2 mb-2">
                <Code className="w-5 h-5 text-indigo-400" />
                Enterprise Architecture Blueprints
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Aplikasi SmartBell menggunakan arsitektur modular multi-layer untuk kestabilan 99.99%. Di bawah ini adalah modul file kode Flutter, Python, Laravel, dan SQL lengkap yang siap pakai dalam tahap produksi sesuai pedoman rancang bangun Anda.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              
              {/* SIDE NAVIGATION FILE TREE */}
              <div className="lg:col-span-4 bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-4 shadow-xl space-y-4">
                <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block border-b border-white/10 pb-2 px-1">
                  Blueprint File Navigation Tree
                </span>

                <div className="space-y-1">
                  {BLUEPRINT_FILES.map((file, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedBlueprint(idx)}
                      className={`w-full text-left p-3 rounded-xl flex items-start gap-3 transition cursor-pointer ${
                        selectedBlueprint === idx 
                          ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30' 
                          : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                      }`}
                    >
                      <FileText className="w-4 h-4 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="block font-bold text-xs">{file.name}</span>
                        <span className="block text-[10px] font-mono text-slate-500 truncate">{file.path}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* IDE CODE VIEWER DISPLAY */}
              <div className="lg:col-span-8 bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl overflow-hidden shadow-xl flex flex-col h-[650px]">
                
                {/* IDE Window bar */}
                <div className="bg-black/30 px-4 py-3 border-b border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-rose-500" />
                    <span className="w-3 h-3 rounded-full bg-amber-500" />
                    <span className="w-3 h-3 rounded-full bg-emerald-500" />
                    <span className="ml-3 font-mono text-[11px] text-slate-400">
                      {BLUEPRINT_FILES[selectedBlueprint].path}
                    </span>
                  </div>

                  <button
                    onClick={() => copyToClipboard(BLUEPRINT_FILES[selectedBlueprint].code, selectedBlueprint)}
                    className="flex items-center justify-center gap-1.5 py-1 px-3 bg-white/5 hover:bg-white/10 text-slate-300 font-bold text-xs rounded border border-white/10 transition cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedIndex === selectedBlueprint ? 'Copied!' : 'Copy Code'}
                  </button>
                </div>

                {/* Main Code block wrapper */}
                <div className="flex-1 overflow-y-auto bg-black/40 p-5 font-mono text-[11px] leading-relaxed text-slate-300 select-text">
                  <pre className="whitespace-pre overflow-x-auto">
                    <code>
                      {BLUEPRINT_FILES[selectedBlueprint].code}
                    </code>
                  </pre>
                </div>

              </div>

            </div>

          </div>
        )}

      </main>

      {/* FOOTER METADATA */}
      <footer className="border-t border-white/10 bg-black/20 py-5 mt-12 text-center text-xs text-slate-500 relative z-10">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© 2026 SmartBell School Enterprise Edition. All rights reserved.</p>
          <div className="flex items-center gap-4">
            <span>Powered by Flutter (Clean Architecture) & Laravel 12 Backend</span>
            <span className="h-4 w-px bg-white/10" />
            <span className="flex items-center gap-1 text-indigo-400">
              <Laptop className="w-3.5 h-3.5" />
              Offline-First Core Engine Active
            </span>
          </div>
        </div>
      </footer>

    </div>
  </div>
  );
}
