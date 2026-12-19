import { useState } from 'react';
import { Cpu, Pencil, Save, Wifi } from 'lucide-react';
import { ChartCard, PageHeader } from '../components/Cards';
import { EmptyState } from '../components/States';
import { DeviceStatusPill, SensorHealth } from '../components/StatusIndicator';
import { useAuth } from '../context/AuthContext';
import { deviceIsOnline, useRealtime } from '../context/RealtimeContext';
import { useNow } from '../hooks/useApi';
import { api } from '../services/api';
import type { Device } from '../types';
import { fmtDateTime, fmtUptime, timeAgo } from '../utils/format';

function healthLabel(d: Device, online: boolean) {
  if (!online) return { t: d.lastSeen ? 'Offline' : 'Never connected', c: 'text-burgundy' };
  return {
    healthy: { t: 'Healthy', c: 'text-emerald-800' },
    warning: { t: 'Warning – weak Wi-Fi or queued events', c: 'text-gold-700' },
    degraded: { t: 'Degraded – a sensor is not responding', c: 'text-burgundy' },
    offline: { t: 'Offline', c: 'text-burgundy' },
    unknown: { t: 'Unknown', c: 'text-charcoal-400' },
  }[d.health];
}

function rssiText(rssi?: number) {
  if (typeof rssi !== 'number') return 'Not reported';
  const q = rssi >= -60 ? 'excellent' : rssi >= -70 ? 'good' : rssi >= -80 ? 'fair' : 'weak';
  return `${rssi} dBm (${q})`;
}

function DeviceCard({ d }: { d: Device }) {
  const { user } = useAuth();
  const { refreshDevices } = useRealtime();
  const now = useNow(1000);
  const online = deviceIsOnline(d, now);
  const h = healthLabel(d, online);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(d.name);
  const [err, setErr] = useState<string | null>(null);

  async function save() {
    try { await api(`/api/devices/${encodeURIComponent(d.deviceId)}`, { method: 'PATCH', body: { name } }); setEditing(false); refreshDevices(); }
    catch (e) { setErr((e as Error).message); }
  }

  const rows: [string, React.ReactNode][] = [
    ['Device ID', <span key="id" className="mono">{d.deviceId}</span>],
    ['Last communication', <span key="lc">{fmtDateTime(d.lastSeen)} <span className="text-charcoal-400">({timeAgo(d.lastSeen, now)})</span></span>],
    ['Last reading', fmtDateTime(d.lastReadingAt)],
    ['Last event', fmtDateTime(d.lastEventAt)],
    ['Wi-Fi signal', rssiText(d.wifi?.rssi)],
    ['Wi-Fi network', d.wifi?.ssid || 'Not reported'],
    ['IP address', <span key="ip" className="mono">{d.wifi?.ip || 'Not reported'}</span>],
    ['Firmware', d.firmwareVersion || 'Not reported'],
    ['Uptime at last report', fmtUptime(d.uptimeMs)],
    ['Free heap', typeof d.freeHeap === 'number' ? `${(d.freeHeap / 1024).toFixed(0)} KB` : 'Not reported'],
    ['Queued events on device', typeof d.queueDepth === 'number' ? String(d.queueDepth) : 'Not reported'],
    ['Events dropped (queue full)', typeof d.droppedEvents === 'number' ? String(d.droppedEvents) : 'Not reported'],
    ['Clock synced (NTP)', d.timeSynced === undefined ? 'Not reported' : d.timeSynced ? 'Yes' : 'No – server time used'],
  ];

  return (
    <ChartCard title={d.name} subtitle={<span className={h.c}>{h.t}</span>}
      actions={<DeviceStatusPill device={d} compact />}>
      {user?.role === 'admin' && (
        <div className="mb-4 flex items-center gap-2">
          {editing ? (
            <>
              <input className="input max-w-xs" value={name} maxLength={64} onChange={(e) => setName(e.target.value)} aria-label="Device name" />
              <button className="btn-primary py-2" onClick={save}><Save className="h-4 w-4" /> Save</button>
              <button className="btn-ghost py-2" onClick={() => { setEditing(false); setName(d.name); }}>Cancel</button>
            </>
          ) : <button className="btn-ghost -ml-2 py-1.5 text-burgundy" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" /> Rename</button>}
          {err && <span className="text-sm text-burgundy">{err}</span>}
        </div>
      )}
      <div className="mb-4 flex flex-wrap gap-x-6 gap-y-2">
        <SensorHealth ok={d.sensorStatus?.mpu6050} label="MPU6050" />
        <SensorHealth ok={d.sensorStatus?.sw420} label="SW-420" />
      </div>
      <dl className="divide-y divide-sand/60 text-sm">
        {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="text-charcoal-400">{k}</dt><dd className="text-right">{v}</dd></div>)}
      </dl>
    </ChartCard>
  );
}

export default function Devices() {
  const { devices, health } = useRealtime();
  return (
    <div>
      <PageHeader eyebrow="Hardware" title="Device management"
        description={`A device is shown online only while it keeps sending data. If nothing arrives for ${Math.round((health?.offlineTimeoutMs || 15000) / 1000)} s it is marked offline. The timeout is set by DEVICE_OFFLINE_TIMEOUT_MS on the server.`} />
      {devices.length ? (
        <div className="grid gap-6 xl:grid-cols-2">{devices.map((d) => <DeviceCard key={d.deviceId} d={d} />)}</div>
      ) : (
        <div className="card">
          <EmptyState title="No ESP32 has connected yet" icon={<Cpu className="h-6 w-6" />}>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-left">
              <li>Copy <span className="mono">firmware/RoadSense/secrets.example.h</span> to <span className="mono">secrets.h</span>.</li>
              <li>Set your Wi-Fi SSID and password, the API URL and the device key (one of <span className="mono">DEVICE_API_KEYS</span>).</li>
              <li>Flash the ESP32 and open the Serial Monitor at 115200 baud.</li>
              <li>The device appears here after its first successful request.</li>
            </ol>
          </EmptyState>
        </div>
      )}
      <p className="mt-4 flex items-center gap-2 text-xs text-charcoal-400"><Wifi className="h-3.5 w-3.5" /> Wi-Fi values are shown only when the firmware reports them.</p>
    </div>
  );
}
