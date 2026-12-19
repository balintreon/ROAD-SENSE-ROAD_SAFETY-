/**
 * Real-time state shared by all dashboard pages:
 *  - Socket.IO connection (authenticated with the admin JWT)
 *  - live readings buffer for the selected data source
 *  - device presence (online/offline derived from lastSeen, never assumed)
 *  - a version counter that bumps when events arrive so pages can refetch
 *  - the selected data source (hardware / simulated). Simulated data is only
 *    selectable when the server has simulation enabled, and is always labelled.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { io, type Socket } from 'socket.io-client';
import { API_URL, api } from '../services/api';
import { useAuth } from './AuthContext';
import type { DataSource, DetectionEvent, Device, Health, SensorReading } from '../types';

export type SocketState = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';
const MAX_LIVE = 600;

interface RealtimeState {
  socketState: SocketState;
  source: DataSource;
  setSource: (s: DataSource) => void;
  health: Health | null;
  liveReadings: SensorReading[];
  liveLoaded: boolean;
  devices: Device[];
  primaryDevice: Device | null;
  eventVersion: number;
  lastEvent: DetectionEvent | null;
  refreshDevices: () => void;
}

const Ctx = createContext<RealtimeState | null>(null);

export function deviceIsOnline(d: Device | null | undefined, now = Date.now()) {
  if (!d?.lastSeen) return false;
  return now - new Date(d.lastSeen).getTime() <= (d.offlineTimeoutMs || 15000);
}

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const [socketState, setSocketState] = useState<SocketState>('connecting');
  const [health, setHealth] = useState<Health | null>(null);
  const [source, setSourceState] = useState<DataSource>(() => {
    try { return (sessionStorage.getItem('roadsense.source') as DataSource) || 'hardware'; } catch { return 'hardware'; }
  });
  const [liveReadings, setLive] = useState<SensorReading[]>([]);
  const [liveLoaded, setLiveLoaded] = useState(false);
  const [devices, setDevices] = useState<Device[]>([]);
  const [eventVersion, setEventVersion] = useState(0);
  const [lastEvent, setLastEvent] = useState<DetectionEvent | null>(null);
  const sourceRef = useRef(source);
  sourceRef.current = source;

  const setSource = useCallback((s: DataSource) => {
    setSourceState(s);
    try { sessionStorage.setItem('roadsense.source', s); } catch { /* ignore */ }
  }, []);

  // Server health (tells us whether simulation is enabled at all)
  useEffect(() => {
    let alive = true;
    const load = () => api<Health>('/api/health').then((h) => alive && setHealth(h)).catch(() => alive && setHealth(null));
    load();
    const id = setInterval(load, 30000);
    return () => { alive = false; clearInterval(id); };
  }, []);
  useEffect(() => { if (health && !health.simulationEnabled && source === 'simulated') setSource('hardware'); }, [health, source, setSource]);

  const refreshDevices = useCallback(() => {
    api<{ devices: Device[] }>('/api/device/status', { query: { source: sourceRef.current } })
      .then((r) => setDevices(r.devices)).catch(() => {});
  }, []);

  // Seed live buffer + devices whenever the source changes
  useEffect(() => {
    if (!token) return;
    setLive([]); setLiveLoaded(false); setDevices([]);
    api<{ readings: SensorReading[] }>('/api/sensors/history', { query: { source, limit: 300 } })
      .then((r) => setLive(r.readings)).catch(() => {}).finally(() => setLiveLoaded(true));
    refreshDevices();
  }, [token, source, refreshDevices]);

  // Socket.IO connection
  useEffect(() => {
    if (!token) return;
    const socket: Socket = io(API_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 8000,
    });
    setSocketState('connecting');
    socket.on('connect', () => { setSocketState('connected'); refreshDevices(); });
    socket.on('disconnect', () => setSocketState('reconnecting'));
    socket.io.on('reconnect_attempt', () => setSocketState('reconnecting'));
    socket.io.on('reconnect_failed', () => setSocketState('disconnected'));
    socket.on('connect_error', () => setSocketState('reconnecting'));

    socket.on('reading:new', (p: { deviceId: string; source: DataSource; readings: SensorReading[] }) => {
      if (p.source !== sourceRef.current) return;
      setLive((prev) => {
        const next = prev.concat(p.readings.map((r) => ({ ...r, deviceId: p.deviceId, source: p.source })));
        return next.length > MAX_LIVE ? next.slice(next.length - MAX_LIVE) : next;
      });
    });
    socket.on('device:status', (d: Device) => {
      if (d.source !== sourceRef.current) return;
      setDevices((prev) => {
        const i = prev.findIndex((x) => x.deviceId === d.deviceId);
        if (i === -1) return [d, ...prev];
        const copy = prev.slice(); copy[i] = d; return copy;
      });
    });
    socket.on('event:new', (e: DetectionEvent) => {
      if (e.source !== sourceRef.current) return;
      setLastEvent(e);
      setEventVersion((v) => v + 1);
    });
    socket.on('event:updated', () => setEventVersion((v) => v + 1));
    return () => { socket.close(); };
  }, [token, refreshDevices]);

  const primaryDevice = useMemo(() => {
    if (!devices.length) return null;
    return [...devices].sort((a, b) => new Date(b.lastSeen || 0).getTime() - new Date(a.lastSeen || 0).getTime())[0];
  }, [devices]);

  const value = useMemo(
    () => ({ socketState, source, setSource, health, liveReadings, liveLoaded, devices, primaryDevice, eventVersion, lastEvent, refreshDevices }),
    [socketState, source, setSource, health, liveReadings, liveLoaded, devices, primaryDevice, eventVersion, lastEvent, refreshDevices]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useRealtime() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useRealtime must be used inside RealtimeProvider');
  return ctx;
}
