export interface SchoolSchedule {
  id: string;
  name: string;
  time: string; // "HH:MM"
  chimeType: string; // 'deng_dong' | 'westminster' | 'three_tone' | 'classic' | 'gong'
  zones: string[]; // ids of zones
  days: number[]; // 1 = Monday, 5 = Friday, etc.
  category: string; // "Reguler" | "Ramadhan" | "Ujian" | "PPDB"
  enabled: boolean;
  announcementText?: string;
  volume: number; // 0-100
}

export interface Zone {
  id: string;
  name: string;
  description: string;
  active: boolean;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  eventType: 'SCHEDULER' | 'MANUAL' | 'EMERGENCY' | 'TTS' | 'SYSTEM' | 'SYNC';
  message: string;
  details: string;
  status: 'SUCCESS' | 'WARNING' | 'FAILED';
  latencyMs: number;
}

export interface TelemetryData {
  cpu: number;
  ram: number;
  networkLatency: number;
  mqttStatus: 'CONNECTED' | 'DISCONNECTED' | 'RECONNECTING';
  upsBattery: number;
  activeSpeakers: number;
  totalSpeakers: number;
}

export interface Chime {
  id: string;
  name: string;
  description: string;
  duration: string;
}
