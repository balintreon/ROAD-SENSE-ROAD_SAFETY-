import { useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from 'recharts';
import { ChartCard, PageHeader, StatCard } from '../components/Cards';
import { CHART, tooltipStyle } from '../components/Charts';
import { EmptyState, ErrorState, LoadingState } from '../components/States';
import { useRealtime } from '../context/RealtimeContext';
import { useApi } from '../hooks/useApi';
import type { Classification } from '../types';
import { CLASS_META, CLASS_ORDER, fmtDate, fmtTime, g, nf } from '../utils/format';

interface Analytics {
  range: string; unit: 'hour' | 'day'; total: number;
  timeline: ({ bucket: string } & Record<Classification, number>)[];
  distribution: { classification: Classification; count: number }[];
  classStats: { classification: Classification; avgPeakDeviation: number; maxPeakDeviation: number; avgDuration: number; avgMagnitude: number; count: number }[];
  severity: { severity: string; count: number }[];
  scatter: { eventId: string; classification: Classification; duration: number; peakDeviation: number | null; peakMagnitude: number }[];
}

const RANGES = [{ k: '24h', l: 'Last 24 h' }, { k: '7d', l: '7 days' }, { k: '30d', l: '30 days' }, { k: 'all', l: 'All time' }];

export default function Analytics() {
  const { source, eventVersion } = useRealtime();
  const [range, setRange] = useState('7d');
  const { data, error, loading, refetch } = useApi<Analytics>('/api/analytics', { source, range });
  useEffect(() => { if (eventVersion) refetch(true); }, [eventVersion, refetch]);

  const count = (c: Classification) => data?.distribution.find((d) => d.classification === c)?.count || 0;
  const timeline = (data?.timeline || []).map((b) => ({ ...b, label: data?.unit === 'hour' ? fmtTime(b.bucket).slice(0, 5) : fmtDate(b.bucket).slice(0, 6) }));

  return (
    <div>
      <PageHeader eyebrow="Analysis" title="Detection analytics"
        description="Patterns across recorded events. Not every vibration is a pothole: events are split by the classifier and you can review each one."
        actions={
          <div className="inline-flex rounded-xl border border-sand bg-cream-50 p-0.5 text-xs font-semibold">
            {RANGES.map((r) => <button key={r.k} onClick={() => setRange(r.k)} className={`rounded-lg px-3 py-1.5 ${range === r.k ? 'bg-burgundy text-cream' : 'text-charcoal-500 hover:bg-sand/40'}`}>{r.l}</button>)}
          </div>
        } />
      {loading && !data ? <LoadingState /> : error && !data ? <ErrorState message={error} onRetry={() => refetch()} /> : !data ? null : data.total === 0 ? (
        <div className="card"><EmptyState title="No events in this period" icon={<BarChart3 className="h-6 w-6" />}>Analytics appear once the ESP32 has captured events. Try a wider time range.</EmptyState></div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard label="Total events" value={nf(data.total)} accent="burgundy" />
            <StatCard label="Potential potholes" value={nf(count('potential_pothole'))} />
            <StatCard label="Speed breakers" value={nf(count('speed_breaker'))} />
            <StatCard label="Normal bumps" value={nf(count('normal_vibration'))} />
            <StatCard label="Uncertain" value={nf(count('uncertain'))} />
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <ChartCard className="xl:col-span-2" title="Event frequency" subtitle={`Events per ${data.unit}, by classification`}>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={timeline} margin={{ left: -20, right: 5 }}>
                  <CartesianGrid stroke={CHART.grid} vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="label" minTickGap={10} /><YAxis allowDecimals={false} />
                  <Tooltip {...tooltipStyle} /><Legend />
                  {CLASS_ORDER.map((c) => <Bar key={c} dataKey={c} name={CLASS_META[c].short} stackId="a" fill={CLASS_META[c].color} />)}
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
            <ChartCard title="Detection distribution">
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie data={data.distribution.map((d) => ({ name: CLASS_META[d.classification].short, value: d.count, color: CLASS_META[d.classification].color }))}
                    dataKey="value" nameKey="name" innerRadius={60} outerRadius={100} paddingAngle={2} stroke="#FBF7F1" label={({ value }) => value}>
                    {data.distribution.map((d) => <Cell key={d.classification} fill={CLASS_META[d.classification].color} />)}
                  </Pie>
                  <Tooltip {...tooltipStyle} /><Legend />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <ChartCard className="xl:col-span-2" title="Acceleration patterns" subtitle="Each point is one event: peak deviation from rest vs. active duration">
              <ResponsiveContainer width="100%" height={320}>
                <ScatterChart margin={{ left: -5, right: 10, bottom: 10 }}>
                  <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" />
                  <XAxis type="number" dataKey="duration" name="Duration" unit=" ms" />
                  <YAxis type="number" dataKey="peakDeviation" name="Peak deviation" unit=" g" width={60} />
                  <ZAxis range={[40, 40]} />
                  <Tooltip {...tooltipStyle} cursor={{ strokeDasharray: '3 3' }} />
                  <Legend />
                  {CLASS_ORDER.map((c) => (
                    <Scatter key={c} name={CLASS_META[c].short} fill={CLASS_META[c].color} fillOpacity={0.8}
                      data={data.scatter.filter((s) => s.classification === c && s.peakDeviation !== null)} />
                  ))}
                </ScatterChart>
              </ResponsiveContainer>
            </ChartCard>
            <ChartCard title="Per-class averages">
              <div className="space-y-3">
                {data.classStats.sort((a, b) => CLASS_ORDER.indexOf(a.classification) - CLASS_ORDER.indexOf(b.classification)).map((s) => (
                  <div key={s.classification} className="rounded-xl bg-cream-100 p-3">
                    <div className="flex items-center justify-between text-sm font-semibold"><span style={{ color: CLASS_META[s.classification].color }}>{CLASS_META[s.classification].label}</span><span className="mono">{s.count}</span></div>
                    <dl className="mono mt-2 grid grid-cols-3 gap-2 text-xs text-charcoal-500">
                      <div><dt className="font-sans text-charcoal-400">avg peak</dt><dd>{g(s.avgPeakDeviation, 2)} g</dd></div>
                      <div><dt className="font-sans text-charcoal-400">max peak</dt><dd>{g(s.maxPeakDeviation, 2)} g</dd></div>
                      <div><dt className="font-sans text-charcoal-400">avg dur.</dt><dd>{Math.round(s.avgDuration)} ms</dd></div>
                    </dl>
                  </div>
                ))}
              </div>
            </ChartCard>
          </div>
        </>
      )}
    </div>
  );
}
