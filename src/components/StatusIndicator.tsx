import { Activity, Cpu, Radio, WifiOff } from 'lucide-react';
import { deviceIsOnline, type SocketState } from '../context/RealtimeContext';
import { useNow } from '../hooks/useApi';
import type { Device } from '../types';
import { timeAgo } from '../utils/format';

export function Dot({ tone, pulse = false }: { tone: 'online' | 'offline' | 'warn' | 'idle'; pulse?: boolean }) {
  const color = { online: 'bg-emerald-600', offline: 'bg-burgundy', warn: 'bg-gold', idle: 'bg-sand-500' }[tone];
  return (
    <span className="relative inline-flex h-2.5 w-2.5">
      {pulse && <span className={`absolute inset-0 rounded-full ${color} animate-pulseRing`} />}
      <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${color}`} />
    </span>
  );
}

/** Device presence pill – online only while data keeps arriving within the timeout. */
export function DeviceStatusPill({ device, compact = false }: { device: Device | null; compact?: boolean }) {
  const now = useNow(1000);
  const online = deviceIsOnline(device, now);
  const never = !device?.lastSeen;
  const label = never ? 'No device yet' : online ? 'Device online' : 'Device offline';
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${
        online ? 'border-emerald-700/20 bg-emerald-50 text-emerald-800' : 'border-burgundy/20 bg-burgundy-50 text-burgundy'
      }`}
      title={device?.lastSeen ? `Last data ${timeAgo(device.lastSeen, now)}` : 'The ESP32 has never sent data'}
    >
      <Dot tone={online ? 'online' : never ? 'idle' : 'offline'} pulse={online} />
      {label}
      {!compact && device?.lastSeen && <span className="font-normal opacity-75">· {timeAgo(device.lastSeen, now)}</span>}
    </span>
  );
}

export function SocketPill({ state }: { state: SocketState }) {
  const meta = {
    connected: { label: 'Live link', tone: 'online' as const, icon: Radio },
    connecting: { label: 'Connecting…', tone: 'warn' as const, icon: Activity },
    reconnecting: { label: 'Reconnecting…', tone: 'warn' as const, icon: Activity },
    disconnected: { label: 'Server unreachable', tone: 'offline' as const, icon: WifiOff },
  }[state];
  const Icon = meta.icon;
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-sand bg-cream-50 px-3 py-1 text-xs font-medium text-charcoal-500" title="Connection between this browser and the Road Sense server">
      <Dot tone={meta.tone} pulse={state === 'connected'} />
      <Icon className="h-3.5 w-3.5" /> {meta.label}
    </span>
  );
}

export function VibrationIndicator({ active, stale }: { active: boolean | undefined; stale?: boolean }) {
  const on = !!active && !stale;
  return (
    <div className="flex items-center gap-3">
      <div className={`relative flex h-12 w-12 items-center justify-center rounded-full transition ${on ? 'bg-burgundy text-cream' : 'bg-sand/50 text-charcoal-400'}`}>
        {on && <span className="absolute inset-0 rounded-full bg-burgundy/60 animate-pulseRing" />}
        <Activity className="relative h-6 w-6" />
      </div>
      <div>
        <div className={`font-mono text-lg font-semibold ${on ? 'text-burgundy' : 'text-charcoal-500'}`}>{active === undefined || stale ? '—' : active ? 'HIGH' : 'LOW'}</div>
        <div className="text-xs text-charcoal-400">{stale ? 'No live data' : on ? 'Vibration detected' : 'No vibration'}</div>
      </div>
    </div>
  );
}

export function SensorHealth({ ok, label }: { ok: boolean | null | undefined; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <Cpu className="h-4 w-4 text-gold-700" /> {label}:
      <span className={ok === true ? 'font-semibold text-emerald-800' : ok === false ? 'font-semibold text-burgundy' : 'text-charcoal-400'}>
        {ok === true ? 'OK' : ok === false ? 'Not responding' : 'Not reported'}
      </span>
    </span>
  );
}
