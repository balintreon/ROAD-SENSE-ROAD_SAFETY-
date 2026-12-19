import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Loader2, MapPinOff } from 'lucide-react';
import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartCard, PageHeader } from '../components/Cards';
import { CHART, tooltipStyle } from '../components/Charts';
import { ClassBadge, ReviewBadge, SeverityText, SimulatedTag } from '../components/Badges';
import { ErrorState, LoadingState } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { useApi } from '../hooks/useApi';
import { api } from '../services/api';
import type { DetectionEvent, ReviewStatus } from '../types';
import { CLASS_META, REVIEW_META, fmtDateTime, g } from '../utils/format';

export default function ReportDetail() {
  const { eventId = '' } = useParams();
  const { user } = useAuth();
  const { data, error, loading, refetch, setData } = useApi<{ event: DetectionEvent }>(`/api/events/${encodeURIComponent(eventId)}`);
  const [status, setStatus] = useState<ReviewStatus | ''>('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  if (loading && !data) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={() => refetch()} />;
  if (!data) return null;
  const e = data.event;
  const f = e.features || {};
  const samples = (e.sensorReadings || []).map((s) => ({ ...s, vb: s.v ? 1 : 0 }));

  async function saveReview() {
    if (!status) return;
    setSaving(true); setMsg(null);
    try {
      const r = await api<{ event: DetectionEvent }>(`/api/events/${encodeURIComponent(eventId)}/review`, { method: 'PATCH', body: { reviewStatus: status, reviewNote: note || undefined } });
      setData({ event: { ...e, ...r.event } });
      setMsg('Review saved');
    } catch (err) { setMsg((err as Error).message); } finally { setSaving(false); }
  }

  return (
    <div>
      <Link to="/reports" className="btn-ghost mb-3 -ml-2 text-burgundy"><ArrowLeft className="h-4 w-4" /> All reports</Link>
      <PageHeader eyebrow="Detection report" title={CLASS_META[e.classification].label}
        description={<span className="mono">{e.eventId}</span>}
        actions={<>{e.source === 'simulated' && <SimulatedTag />}<ClassBadge value={e.classification} /><ReviewBadge value={e.reviewStatus} /></>} />

      <div className="grid gap-6 xl:grid-cols-3">
        <ChartCard className="xl:col-span-2" title="Captured sensor window" subtitle="Time relative to the trigger (0 ms). Readings before 0 are the pre-event buffer.">
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={samples} margin={{ left: -10, right: 10 }}>
              <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="t" type="number" domain={['dataMin', 'dataMax']} unit=" ms" />
              <YAxis unit=" g" width={58} tickFormatter={(v) => v.toFixed(1)} />
              <ReferenceLine x={0} stroke="#A77B53" strokeDasharray="4 4" label={{ value: 'trigger', fill: '#7C5A3B', fontSize: 11, position: 'insideTopLeft' }} />
              <Tooltip {...tooltipStyle} labelFormatter={(t) => `${t} ms`} formatter={(v: number, n: string) => (n === 'SW-420' ? [v ? 'HIGH' : 'LOW', n] : [`${v.toFixed(3)} g`, n])} />
              <Legend />
              <Line dataKey="m" name="Magnitude" stroke={CHART.mag} dot={false} strokeWidth={2.4} isAnimationActive={false} />
              <Line dataKey="x" name="X" stroke={CHART.y} dot={false} strokeWidth={1.2} isAnimationActive={false} />
              <Line dataKey="y" name="Y" stroke="#BFA683" dot={false} strokeWidth={1.2} isAnimationActive={false} />
              <Line dataKey="z" name="Z" stroke={CHART.z} dot={false} strokeWidth={1.2} strokeDasharray="4 3" isAnimationActive={false} />
              <Line dataKey="vb" name="SW-420" type="stepAfter" stroke="#C9A27E" dot={false} strokeWidth={1} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Event summary">
          <dl className="space-y-2.5 text-sm">
            {[
              ['Date & time', fmtDateTime(e.timestamp)],
              ['Time source', e.timeSource === 'device_ntp' ? 'Device clock (NTP)' : e.timeSource === 'uptime_offset' ? 'Derived from device uptime' : 'Server receive time'],
              ['Device', e.deviceId],
              ['Trigger', e.trigger === 'sw420' ? 'SW-420 vibration' : e.trigger === 'accel' ? 'Acceleration change' : 'SW-420 + acceleration'],
              ['Severity', <SeverityText key="s" value={e.severity} />],
              ['Peak X / Y / Z', <span key="p" className="mono">{g(e.peakAccelX)} / {g(e.peakAccelY)} / {g(e.peakAccelZ)} g</span>],
              ['Peak magnitude', <span key="m" className="mono">{g(e.peakMagnitude)} g</span>],
              ['Active duration', <span key="d" className="mono">{e.duration} ms</span>],
              ['Email alert', e.email ? `${e.email.status}${e.email.detail ? ` – ${e.email.detail}` : ''}` : '—'],
              ['Location', <span key="l" className="inline-flex items-center gap-1 text-charcoal-400"><MapPinOff className="h-3.5 w-3.5" /> Unavailable (no GPS)</span>],
            ].map(([k, v]) => (
              <div key={k as string} className="flex justify-between gap-4 border-b border-sand/50 pb-2 last:border-0">
                <dt className="text-charcoal-400">{k}</dt><dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </ChartCard>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <ChartCard title="Why this classification?" subtitle="Rules matched by the classifier">
          <ul className="list-disc space-y-2 pl-5 text-sm text-charcoal-500">{(e.reasons || []).map((r) => <li key={r}>{r}</li>)}</ul>
        </ChartCard>
        <ChartCard title="Measured features">
          <dl className="mono grid grid-cols-2 gap-2 text-xs">
            {[
              ['baseline', `${g(f.baselineG)} g`], ['peak deviation', `${g(f.peakDeviationG)} g`], ['peak rise', `${g(f.peakRiseG)} g`], ['peak dip', `${g(f.peakDipG)} g`],
              ['dip before rise', String(f.dipBeforeRise)], ['rise before dip', String(f.riseBeforeDip)], ['SW-420 samples', String(f.vibrationSamples)], ['samples', String(f.sampleCount)],
              ['window', `${f.windowMs} ms`], ['energy', `${g(f.energyG2s, 4)} g²s`], ['saturated', String(f.saturated)],
            ].map(([k, v]) => <div key={k} className="rounded-lg bg-cream-100 px-2.5 py-2"><dt className="font-sans text-charcoal-400">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
          </dl>
        </ChartCard>
        <ChartCard title="Review">
          <div className="space-y-3">
            <p className="text-sm text-charcoal-400">Current: <ReviewBadge value={e.reviewStatus} /> {e.reviewedBy && <>by <b>{e.reviewedBy}</b></>}</p>
            {e.reviewNote && <p className="rounded-lg bg-cream-100 p-2 text-sm">{e.reviewNote}</p>}
            {user?.role === 'admin' ? (
              <>
                <select className="input" value={status} onChange={(ev) => setStatus(ev.target.value as ReviewStatus)} aria-label="New review status">
                  <option value="">Set review status…</option>
                  {Object.entries(REVIEW_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
                <textarea className="input" rows={2} maxLength={500} placeholder="Optional note (e.g. verified on site)" value={note} onChange={(ev) => setNote(ev.target.value)} />
                <button className="btn-primary w-full" disabled={!status || saving} onClick={saveReview}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Save review</button>
                {msg && <p className="text-sm text-burgundy">{msg}</p>}
              </>
            ) : <p className="text-sm text-charcoal-400">Only admins can change the review status.</p>}
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
