import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Activity, AlertOctagon, ArrowRight, Cpu, Database, Gauge, Mountain, Waves } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartCard, PageHeader, StatCard } from '../components/Cards';
import { AxesChart, CHART, MagnitudeChart, tooltipStyle } from '../components/Charts';
import { ClassBadge, ReviewBadge, SeverityText } from '../components/Badges';
import { EmptyState, ErrorState, LoadingState } from '../components/States';
import { DeviceStatusPill, SensorHealth } from '../components/StatusIndicator';
import { deviceIsOnline, useRealtime } from '../context/RealtimeContext';
import { useApi, useNow } from '../hooks/useApi';
import type { DashboardStats } from '../types';
import { CLASS_META, CLASS_ORDER, fmtDateTime, fmtTime, g, nf, timeAgo } from '../utils/format';

export default function Dashboard() {
  const { source, liveReadings, primaryDevice, eventVersion, socketState, health } = useRealtime();
  const { data, error, loading, refetch } = useApi<DashboardStats>('/api/dashboard/stats', { source });
  const now = useNow(1000);

  // Refresh stats when new events arrive (debounced) and every 30 s
  useEffect(() => { if (eventVersion) { const t = setTimeout(() => refetch(true), 600); return () => clearTimeout(t); } }, [eventVersion, refetch]);
  useEffect(() => { const id = setInterval(() => refetch(true), 30000); return () => clearInterval(id); }, [refetch]);

  if (loading && !data) return <LoadingState label="Loading dashboard…" />;
  if (error && !data) return <ErrorState message={error} onRetry={() => refetch()} />;
  if (!data) return null;

  const t = data.totals;
  const online = deviceIsOnline(primaryDevice, now);
  const recent = liveReadings.slice(-150);
  const latest = liveReadings[liveReadings.length - 1] || data.latestReading;
  const pie = CLASS_ORDER.map((c) => ({ name: CLASS_META[c].short, value: t[c], color: CLASS_META[c].color })).filter((d) => d.value > 0);
  const hours = data.eventsPerHour.map((h) => ({ label: fmtTime(h.hour).slice(0, 5), count: h.count }));

  return (
    <div>
      <PageHeader eyebrow="Admin dashboard" title="Road condition overview"
        description="Every figure on this page comes from readings and events stored in the database."
        actions={<Link to="/live" className="btn-primary">Live monitoring <ArrowRight className="h-4 w-4" /></Link>} />

      {data.empty ? (
        <div className="card">
          <EmptyState title="No sensor data recorded yet" icon={<Database className="h-6 w-6" />}
            action={<Link to="/devices" className="btn-secondary">Check device setup</Link>}>
            Power on the ESP32 and connect it to Wi-Fi. As soon as it sends its first reading, statistics and charts will appear here automatically.
            {socketState !== 'connected' && <span className="mt-2 block text-burgundy">The live link to the server is not connected yet.</span>}
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard label="Sensor events" value={nf(t.events)} icon={Activity} hint={`${nf(t.readings)} routine readings stored`} />
            <StatCard label="Potential potholes" value={nf(t.potential_pothole)} icon={AlertOctagon} accent="burgundy" hint={`${nf(t.pendingReview)} awaiting review`} />
            <StatCard label="Speed breakers" value={nf(t.speed_breaker)} icon={Mountain} hint="Possible speed breakers" />
            <StatCard label="Normal vibrations" value={nf(t.normal_vibration)} icon={Waves} hint={`${nf(t.uncertain)} uncertain events`} />
            <StatCard label="ESP32 status" value={<span className={online ? 'text-emerald-800' : 'text-burgundy'}>{online ? 'Online' : primaryDevice ? 'Offline' : '—'}</span>}
              icon={Cpu} accent="gold" hint={primaryDevice ? `Last data ${timeAgo(primaryDevice.lastSeen, now)}` : 'No device has connected'} />
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <ChartCard className="xl:col-span-2" title="Acceleration X, Y and Z" subtitle={online ? 'Updating live from the ESP32' : 'Most recent readings received (device not currently sending)'}>
              {recent.length ? <AxesChart readings={recent} /> : <EmptyState title="No recent readings" />}
            </ChartCard>
            <ChartCard title="Latest reading" subtitle={latest ? fmtDateTime(latest.timestamp) : undefined}>
              {latest ? (
                <dl className="grid grid-cols-2 gap-3">
                  {[['Accel X', latest.accelX], ['Accel Y', latest.accelY], ['Accel Z', latest.accelZ], ['Magnitude', latest.magnitude]].map(([k, v]) => (
                    <div key={k as string} className="rounded-xl bg-cream-100 p-3">
                      <dt className="text-xs font-semibold uppercase tracking-wider text-charcoal-400">{k}</dt>
                      <dd className="mono mt-1 text-xl font-semibold">{g(v as number)} <span className="text-xs text-charcoal-400">g</span></dd>
                    </div>
                  ))}
                  <div className="col-span-2 flex items-center justify-between rounded-xl bg-cream-100 p-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-charcoal-400">SW-420</span>
                    <span className={`mono font-semibold ${latest.vibration ? 'text-burgundy' : 'text-charcoal-500'}`}>{latest.vibration ? 'HIGH · vibration' : 'LOW · none'}</span>
                  </div>
                </dl>
              ) : <EmptyState title="No readings yet" />}
              {!online && latest && <p className="mt-3 text-xs text-burgundy">Device offline – this is the last value received, not a live value.</p>}
            </ChartCard>
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <ChartCard className="xl:col-span-2" title="Acceleration magnitude" subtitle="√(X² + Y² + Z²) with SW-420 state">
              {recent.length ? <MagnitudeChart readings={recent} /> : <EmptyState title="No recent readings" />}
            </ChartCard>
            <ChartCard title="Classification distribution" subtitle="All recorded detection events">
              {pie.length ? (
                <div className="flex flex-col items-center">
                  <ResponsiveContainer width="100%" height={190}>
                    <PieChart>
                      <Pie data={pie} dataKey="value" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={2} stroke="#FBF7F1">
                        {pie.map((d) => <Cell key={d.name} fill={d.color} />)}
                      </Pie>
                      <Tooltip {...tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                  <ul className="mt-2 grid w-full grid-cols-2 gap-2 text-sm">
                    {pie.map((d) => <li key={d.name} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />{d.name}<span className="mono ml-auto">{d.value}</span></li>)}
                  </ul>
                </div>
              ) : <EmptyState title="No events yet">Events are created when the SW-420 or a sharp acceleration change triggers a capture.</EmptyState>}
            </ChartCard>
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <ChartCard className="xl:col-span-2" title="Recent detection events" actions={<Link to="/reports" className="btn-ghost text-burgundy">All reports <ArrowRight className="h-4 w-4" /></Link>}>
              {data.recentEvents.length ? (
                <div className="-mx-2 overflow-x-auto">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead><tr className="text-left text-xs uppercase tracking-wider text-charcoal-400">
                      <th className="px-2 py-2">Time</th><th className="px-2">Classification</th><th className="px-2">Severity</th><th className="px-2 text-right">Peak |a|</th><th className="px-2">Review</th>
                    </tr></thead>
                    <tbody>
                      {data.recentEvents.map((e) => (
                        <tr key={e.eventId} className="border-t border-sand/60 hover:bg-cream-100">
                          <td className="px-2 py-2.5"><Link to={`/reports/${encodeURIComponent(e.eventId)}`} className="font-medium text-burgundy hover:underline">{fmtDateTime(e.timestamp)}</Link></td>
                          <td className="px-2"><ClassBadge value={e.classification} /></td>
                          <td className="px-2"><SeverityText value={e.severity} /></td>
                          <td className="mono px-2 text-right">{g(e.peakMagnitude)} g</td>
                          <td className="px-2"><ReviewBadge value={e.reviewStatus} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <EmptyState title="No detection events recorded" />}
            </ChartCard>
            <ChartCard title="Event frequency" subtitle="Events per hour, last 24 h">
              {hours.length ? (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={hours} margin={{ left: -20, right: 5 }}>
                    <CartesianGrid stroke={CHART.grid} vertical={false} strokeDasharray="3 3" />
                    <XAxis dataKey="label" minTickGap={10} /><YAxis allowDecimals={false} />
                    <Tooltip {...tooltipStyle} />
                    <Bar dataKey="count" name="Events" fill="#641F35" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <EmptyState title="No events in the last 24 hours" />}
            </ChartCard>
          </div>
        </>
      )}

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <ChartCard title="Device connectivity">
          {primaryDevice ? (
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between"><span className="font-semibold">{primaryDevice.name}</span><DeviceStatusPill device={primaryDevice} compact /></div>
              <div className="mono text-xs text-charcoal-400">{primaryDevice.deviceId}</div>
              <div className="flex flex-wrap gap-x-6 gap-y-2"><SensorHealth ok={primaryDevice.sensorStatus?.mpu6050} label="MPU6050" /><SensorHealth ok={primaryDevice.sensorStatus?.sw420} label="SW-420" /></div>
              <div>Last data received: <span className="mono">{fmtDateTime(data.lastDataReceivedAt)}</span> ({timeAgo(data.lastDataReceivedAt, now)})</div>
            </div>
          ) : <EmptyState title="No device registered" icon={<Cpu className="h-6 w-6" />}>A device appears here after its first authenticated request.</EmptyState>}
        </ChartCard>
        <ChartCard title="System status">
          <ul className="space-y-2.5 text-sm">
            <li className="flex justify-between"><span>API server</span><span className="font-semibold text-emerald-800">Reachable</span></li>
            <li className="flex justify-between"><span>Database</span><span className={`font-semibold ${health?.database === 'connected' ? 'text-emerald-800' : 'text-burgundy'}`}>{health?.database ?? 'unknown'}</span></li>
            <li className="flex justify-between"><span>Real-time link</span><span className="font-semibold">{socketState}</span></li>
            <li className="flex justify-between"><span>Email alerts (EmailJS)</span><span className="font-semibold">{health?.emailConfigured ? 'Configured' : 'Not configured'}</span></li>
            <li className="flex justify-between"><span>Offline timeout</span><span className="mono">{((health?.offlineTimeoutMs ?? 0) / 1000).toFixed(0)} s</span></li>
            <li className="flex justify-between"><span>Location</span><span className="text-charcoal-400">Unavailable (no GPS fitted)</span></li>
          </ul>
        </ChartCard>
      </div>
      <p className="mt-4 flex items-center gap-2 text-xs text-charcoal-400"><Gauge className="h-3.5 w-3.5" /> Data source: <b>{source}</b></p>
    </div>
  );
}
