import { useMemo, useState } from 'react';
import { Pause, Play, WifiOff } from 'lucide-react';
import { ChartCard, PageHeader, SensorCard } from '../components/Cards';
import { AxesChart, MagnitudeChart } from '../components/Charts';
import { LoadingState } from '../components/States';
import { DeviceStatusPill, SensorHealth, SocketPill, VibrationIndicator } from '../components/StatusIndicator';
import { deviceIsOnline, useRealtime } from '../context/RealtimeContext';
import { useNow } from '../hooks/useApi';
import { fmtDateTime, fmtTime, g, timeAgo } from '../utils/format';

const WINDOWS = [{ label: '15 s', n: 150 }, { label: '30 s', n: 300 }, { label: '60 s', n: 600 }];

export default function LiveMonitor() {
  const { liveReadings, liveLoaded, primaryDevice, socketState, devices } = useRealtime();
  const now = useNow(500);
  const [win, setWin] = useState(WINDOWS[1]);
  const [paused, setPaused] = useState<typeof liveReadings | null>(null);

  const online = deviceIsOnline(primaryDevice, now);
  const readings = paused ?? liveReadings;
  const series = useMemo(() => readings.slice(-win.n), [readings, win]);
  const latest = readings[readings.length - 1];
  const vibCount = series.filter((r) => r.vibration).length;

  if (!liveLoaded) return <LoadingState label="Connecting to live data…" />;

  return (
    <div>
      <PageHeader eyebrow="Real-time" title="Live sensor monitoring"
        description="Values stream from the physical ESP32 through the backend over Socket.IO. Nothing on this page is generated in the browser."
        actions={<>
          <SocketPill state={socketState} />
          <DeviceStatusPill device={primaryDevice} />
        </>} />

      {!online && (
        <div className="card card-pad mb-6 flex items-start gap-4 border-burgundy/30 bg-burgundy-50/70" role="status">
          <WifiOff className="mt-0.5 h-6 w-6 shrink-0 text-burgundy" />
          <div>
            <h2 className="font-display text-xl font-semibold text-burgundy">Device Offline</h2>
            <p className="mt-1 text-sm text-burgundy-800">
              {primaryDevice
                ? <>No data has arrived from <b>{primaryDevice.name}</b> for more than {Math.round((primaryDevice.offlineTimeoutMs || 15000) / 1000)} seconds (last seen {timeAgo(primaryDevice.lastSeen, now)}). Live readings are unavailable. Values below are the last ones received.</>
                : <>No ESP32 has connected yet, so live readings are unavailable. Power on the device, make sure it is on Wi-Fi, and check that its API URL and device key match the server.</>}
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <SensorCard label="Acceleration X" value={g(latest?.accelX)} stale={!online} />
        <SensorCard label="Acceleration Y" value={g(latest?.accelY)} stale={!online} />
        <SensorCard label="Acceleration Z" value={g(latest?.accelZ)} stale={!online} />
        <SensorCard label="Magnitude" value={g(latest?.magnitude)} highlight stale={!online} sub="√(X² + Y² + Z²)" />
        <div className="card card-pad">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-charcoal-400">SW-420 status</div>
          <VibrationIndicator active={latest?.vibration} stale={!online} />
        </div>
        <div className="card card-pad">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-charcoal-400">Latest reading</div>
          <div className="mono text-lg font-semibold">{latest ? fmtTime(latest.timestamp, true) : '—'}</div>
          <div className="text-xs text-charcoal-400">{latest ? timeAgo(latest.timestamp, now) : 'nothing received'}</div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-sand bg-cream-50 p-0.5 text-xs font-semibold">
          {WINDOWS.map((w) => (
            <button key={w.label} onClick={() => setWin(w)} className={`rounded-lg px-3 py-1.5 ${win.label === w.label ? 'bg-burgundy text-cream' : 'text-charcoal-500 hover:bg-sand/40'}`}>{w.label}</button>
          ))}
        </div>
        <button className="btn-secondary py-2" onClick={() => setPaused(paused ? null : liveReadings.slice())}>
          {paused ? <><Play className="h-4 w-4" /> Resume</> : <><Pause className="h-4 w-4" /> Pause charts</>}
        </button>
      </div>

      <div className="mt-4 grid gap-6">
        <ChartCard title="Acceleration on X, Y, Z" subtitle={`${series.length} readings · ~10 per second from the device`}>
          {series.length ? <AxesChart readings={series} height={300} /> : <p className="py-16 text-center text-sm text-charcoal-400">Waiting for the first reading from the ESP32…</p>}
        </ChartCard>
        <ChartCard title="Magnitude and vibration" subtitle={`${vibCount} SW-420 HIGH readings in this window`}>
          {series.length ? <MagnitudeChart readings={series} height={260} /> : <p className="py-16 text-center text-sm text-charcoal-400">Waiting for data…</p>}
        </ChartCard>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <ChartCard title="Device connectivity">
          {devices.length ? devices.map((d) => (
            <div key={d.deviceId} className="flex flex-wrap items-center justify-between gap-2 border-b border-sand/60 py-3 last:border-0">
              <div>
                <div className="font-semibold">{d.name}</div>
                <div className="mono text-xs text-charcoal-400">{d.deviceId} · last {fmtDateTime(d.lastSeen)}</div>
              </div>
              <DeviceStatusPill device={d} compact />
            </div>
          )) : <p className="text-sm text-charcoal-400">No device has connected yet.</p>}
        </ChartCard>
        <ChartCard title="Sensor availability" subtitle="As reported by the firmware">
          <div className="flex flex-col gap-3">
            <SensorHealth ok={primaryDevice?.sensorStatus?.mpu6050} label="MPU6050 accelerometer" />
            <SensorHealth ok={primaryDevice?.sensorStatus?.sw420} label="SW-420 vibration sensor" />
            <p className="text-xs text-charcoal-400">Wi-Fi signal: {typeof primaryDevice?.wifi?.rssi === 'number' ? <span className="mono">{primaryDevice.wifi.rssi} dBm</span> : 'not reported'}</p>
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
