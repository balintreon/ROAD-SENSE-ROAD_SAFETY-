export type DataSource = 'hardware' | 'simulated';
export type Classification = 'potential_pothole' | 'speed_breaker' | 'normal_vibration' | 'uncertain';
export type Severity = 'none' | 'low' | 'medium' | 'high';
export type ReviewStatus = 'pending' | 'confirmed' | 'false_positive' | 'reviewed';
export type ConnectionStatus = 'online' | 'offline' | 'never_connected';

export interface SensorReading {
  _id?: string;
  deviceId?: string;
  accelX: number;
  accelY: number;
  accelZ: number;
  magnitude: number;
  vibration: boolean;
  timestamp: string;
  timeSource?: string;
  source?: DataSource;
}

export interface EventSample { t: number; x: number; y: number; z: number; m: number; v: boolean }

export interface EventFeatures {
  sampleCount: number;
  windowMs: number;
  baselineG: number;
  peakRiseG: number;
  peakDipG: number;
  peakDeviationG: number;
  tPeakRiseMs: number;
  tPeakDipMs: number;
  dipBeforeRise: boolean;
  riseBeforeDip: boolean;
  activeDurationMs: number;
  vibrationSamples: number;
  energyG2s: number;
  saturated: boolean;
}

export interface DetectionEvent {
  _id?: string;
  eventId: string;
  deviceId: string;
  classification: Classification;
  severity: Severity;
  trigger?: 'sw420' | 'accel' | 'both';
  duration: number;
  peakAccelX?: number;
  peakAccelY?: number;
  peakAccelZ?: number;
  peakMagnitude?: number;
  timestamp: string;
  timeSource?: string;
  reviewStatus: ReviewStatus;
  reviewNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  source: DataSource;
  calibrationLabel?: string | null;
  email?: { status: string; detail?: string; at?: string };
  features?: Partial<EventFeatures>;
  reasons?: string[];
  sensorReadings?: EventSample[];
  thresholdsUsed?: Record<string, number>;
  receivedAt?: string;
}

export interface Device {
  deviceId: string;
  name: string;
  source: DataSource;
  connectionStatus: ConnectionStatus;
  health: 'healthy' | 'warning' | 'degraded' | 'offline' | 'unknown';
  lastSeen?: string;
  lastReadingAt?: string;
  lastEventAt?: string;
  sensorStatus?: { mpu6050: boolean | null; sw420: boolean | null };
  wifi?: { rssi?: number; ip?: string; ssid?: string };
  firmwareVersion?: string;
  uptimeMs?: number;
  freeHeap?: number;
  queueDepth?: number;
  droppedEvents?: number;
  timeSynced?: boolean;
  offlineTimeoutMs: number;
}

export interface DashboardStats {
  source: DataSource;
  totals: {
    readings: number;
    vibrationReadings: number;
    events: number;
    pendingReview: number;
  } & Record<Classification, number>;
  devices: Device[];
  devicesOnline: number;
  latestReading: SensorReading | null;
  lastDataReceivedAt: string | null;
  recentEvents: DetectionEvent[];
  eventsPerHour: { hour: string; count: number }[];
  empty: boolean;
}

export interface User { id: string; username: string; email: string; role: 'admin' | 'viewer' }

export interface Health {
  status: string;
  database: 'connected' | 'disconnected';
  simulationEnabled: boolean;
  emailConfigured: boolean;
  offlineTimeoutMs: number;
  serverTime: string;
}
