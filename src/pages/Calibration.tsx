import { useEffect, useState } from 'react';
import { CircleStop, FlaskConical, Loader2, Play, RotateCcw, Save, Trash2 } from 'lucide-react';
import { ChartCard, PageHeader } from '../components/Cards';
import { ErrorState, LoadingState } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { useRealtime } from '../context/RealtimeContext';
import { useApi, useNow } from '../hooks/useApi';
import { api } from '../services/api';
import type { Classification } from '../types';
import { CLASS_META, fmtDateTime, timeAgo } from '../utils/format';

type Label = 'stationary' | 'gentle_tap' | 'strong_impact' | 'speed_breaker' | 'pothole';
const LABELS: Record<Label, { title: string; how: string }> = {
  stationary: { title: 'Stationary', how: 'Leave the prototype completely still for 30–60 s to measure sensor noise.' },
  gentle_tap: { title: 'Gentle taps', how: 'Lightly tap the mounting surface. These should be classified as normal vibration.' },
  strong_impact: { title: 'Strong impacts', how: 'Firm knocks. Recorded for reference; not scored, because the correct class is ambiguous.' },
  speed_breaker: { title: 'Speed-breaker-like', how: 'Lift the unit smoothly over ~0.5 s and lower it again, or drive slowly over a real speed breaker.' },
  pothole: { title: 'Pothole-like', how: 'Let the unit drop briefly then stop sharply, or drive over a real pothole carefully.' },
};

interface CalState { active: { activeLabel: Label; deviceId: string | null; startedAt: string; startedBy: string } | null; counts: Record<Label, number>; expected: Record<Label, Classification | null> }
interface Stat { n: number; min: number; max: number; mean: number }
interface Summary { summary: Record<Label, { count: number; peakDeviationG?: Stat | null; activeDurationMs?: Stat | null; peakDipG?: Stat | null; dipBeforeRiseRatio?: number | null; maxDeviationG?: Stat | null; stdMagnitudeG?: Stat | null }> }
interface Evaluation { evaluatedSamples: number; scoredSamples: number; agreement: number | null; matrix: Record<string, Record<Classification, number>>; note: string }
interface Thresholds { thresholds: Record<string, number>; defaults: Record<string, number>; limits: Record<string, [number, number]> }
interface Sample { _id: string; label: Label; kind: string; eventId?: string; createdAt: string; features?: Record<string, number | boolean> }

const TH_INFO: Record<string, string> = {
  activeDeviationG: 'Deviation from rest (g) counted as active motion when measuring duration',
  normalMaxPeakG: 'Below this peak deviation (g) an event is normal vibration',
  potholeMinPeakG: 'Minimum peak deviation (g) for a potential pothole',
  potholeMaxDurationMs: 'Maximum active duration (ms) for a potential pothole',
  potholeMinDipG: 'Minimum dip toward free fall (g) before the spike',
  potholeStrongPeakG: 'Peak rise (g) treated as pothole-like even without a dip',
  speedBreakerMinDurationMs: 'Minimum active duration (ms) for a speed breaker',
  speedBreakerMaxPeakG: 'Maximum peak deviation (g) for a speed breaker',
  severityMediumG: 'Peak deviation (g) from which severity is medium',
  severityHighG: 'Peak deviation (g) from which severity is high',
  triggerDeviationG: 'Reference only: the firmware has its own compile-time trigger',
};

function fmtStat(s?: Stat | null, unit = 'g') { return s ? `${s.min}–${s.max} ${unit} (avg ${s.mean})` : '—'; }

export default function Calibration() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const { devices, eventVersion } = useRealtime();
  const now = useNow(1000);
  const state = useApi<CalState>('/api/calibration');
  const summary = useApi<Summary>('/api/calibration/summary');
  const evaluation = useApi<Evaluation>('/api/calibration/evaluate');
  const samples = useApi<{ samples: Sample[] }>('/api/calibration/samples');
  const th = useApi<Thresholds>('/api/settings/thresholds');
  const [label, setLabel] = useState<Label>('gentle_tap');
  const [deviceId, setDeviceId] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});

  useEffect(() => { if (th.data) setDraft(Object.fromEntries(Object.entries(th.data.thresholds).map(([k, v]) => [k, String(v)]))); }, [th.data]);
  useEffect(() => {
    if (!eventVersion) return;
    state.refetch(true); summary.refetch(true); samples.refetch(true); evaluation.refetch(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventVersion]);

  const refreshAll = () => { state.refetch(true); summary.refetch(true); evaluation.refetch(true); samples.refetch(true); };

  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true); setMsg(null);
    try { await fn(); setMsg(ok); refreshAll(); } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  }

  if (state.loading && !state.data) return <LoadingState />;
  if (state.error) return <ErrorState message={state.error} onRetry={() => state.refetch()} />;
  const active = state.data?.active;

  return (
    <div>
      <PageHeader eyebrow="Calibration & testing" title="Tune the detection algorithm"
        description="Record labelled samples on your own prototype, compare their measured features, and adjust thresholds. The agreement figure below is measured on your samples only, not a claim about real roads." />

      <div className="grid gap-6 xl:grid-cols-3">
        <ChartCard title="Calibration session" subtitle="While a session runs, captured events are stored with the label and kept out of dashboard statistics and email alerts.">
          {active ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-dashed border-gold bg-gold-100 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-gold-700"><FlaskConical className="h-4 w-4" /> Recording: {LABELS[active.activeLabel].title}</div>
                <p className="mt-1 text-sm text-charcoal-500">{LABELS[active.activeLabel].how}</p>
                <p className="mono mt-2 text-xs text-charcoal-400">started {timeAgo(active.startedAt, now)} · {active.deviceId || 'any device'} · {state.data?.counts[active.activeLabel]} samples for this label</p>
              </div>
              {isAdmin && <button className="btn-primary w-full" disabled={busy} onClick={() => run(() => api('/api/calibration/stop', { method: 'POST' }), 'Session stopped')}><CircleStop className="h-4 w-4" /> Stop session</button>}
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="label" htmlFor="lbl">Sample type</label>
                <select id="lbl" className="input" value={label} onChange={(e) => setLabel(e.target.value as Label)}>
                  {(Object.keys(LABELS) as Label[]).map((l) => <option key={l} value={l}>{LABELS[l].title} ({state.data?.counts[l] ?? 0})</option>)}
                </select>
                <p className="mt-1.5 text-xs text-charcoal-400">{LABELS[label].how}</p>
              </div>
              <div>
                <label className="label" htmlFor="dev">Device</label>
                <select id="dev" className="input" value={deviceId} onChange={(e) => setDeviceId(e.target.value)}>
                  <option value="">Any device</option>
                  {devices.map((d) => <option key={d.deviceId} value={d.deviceId}>{d.name} ({d.deviceId})</option>)}
                </select>
              </div>
              {isAdmin ? <button className="btn-primary w-full" disabled={busy} onClick={() => run(() => api('/api/calibration/start', { method: 'POST', body: { label, deviceId: deviceId || undefined } }), 'Session started')}><Play className="h-4 w-4" /> Start recording</button>
                : <p className="text-sm text-charcoal-400">Only admins can run calibration sessions.</p>}
            </div>
          )}
          {msg && <p className="mt-3 text-sm text-burgundy">{msg}</p>}
        </ChartCard>

        <ChartCard className="xl:col-span-2" title="Measured features per label">
          {summary.data ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-sm">
                <thead className="text-left text-xs uppercase tracking-wider text-charcoal-400"><tr><th className="py-2">Label</th><th>n</th><th>Peak deviation</th><th>Active duration</th><th>Dip</th><th>Dip first</th></tr></thead>
                <tbody>
                  {(Object.keys(LABELS) as Label[]).map((l) => {
                    const s = summary.data!.summary[l];
                    return (
                      <tr key={l} className="border-t border-sand/60">
                        <td className="py-2.5 font-medium">{LABELS[l].title}</td>
                        <td className="mono">{s.count}</td>
                        {l === 'stationary'
                          ? <td colSpan={4} className="mono text-xs">noise max dev {fmtStat(s.maxDeviationG)} · σ {fmtStat(s.stdMagnitudeG)}</td>
                          : <>
                            <td className="mono text-xs">{fmtStat(s.peakDeviationG)}</td>
                            <td className="mono text-xs">{fmtStat(s.activeDurationMs, 'ms')}</td>
                            <td className="mono text-xs">{fmtStat(s.peakDipG)}</td>
                            <td className="mono text-xs">{s.dipBeforeRiseRatio === null || s.dipBeforeRiseRatio === undefined ? '—' : `${Math.round(s.dipBeforeRiseRatio * 100)}%`}</td>
                          </>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : <LoadingState />}
        </ChartCard>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <ChartCard title="Measured agreement" subtitle="Current thresholds re-applied to all labelled samples">
          {evaluation.data ? (
            evaluation.data.scoredSamples === 0 ? <p className="text-sm text-charcoal-400">No scored samples yet. Record gentle taps, speed-breaker-like and pothole-like samples first.</p> : (
              <div>
                <div className="mono text-5xl font-semibold text-burgundy">{Math.round((evaluation.data.agreement || 0) * 100)}%</div>
                <p className="mt-1 text-sm text-charcoal-400">{evaluation.data.scoredSamples} scored samples ({evaluation.data.evaluatedSamples} total)</p>
                <p className="mt-3 rounded-lg bg-gold-100 p-2 text-xs text-gold-700">{evaluation.data.note}</p>
                <table className="mt-4 w-full text-xs">
                  <thead><tr className="text-charcoal-400"><th className="text-left">Label → predicted</th>{(['potential_pothole', 'speed_breaker', 'normal_vibration', 'uncertain'] as Classification[]).map((c) => <th key={c} className="px-1 text-right">{CLASS_META[c].short}</th>)}</tr></thead>
                  <tbody>{Object.entries(evaluation.data.matrix).map(([l, row]) => (
                    <tr key={l} className="border-t border-sand/60"><td className="py-1.5">{LABELS[l as Label]?.title || l}</td>{(Object.keys(row) as Classification[]).map((c) => <td key={c} className={`mono px-1 text-right ${state.data?.expected[l as Label] === c ? 'font-bold text-burgundy' : ''}`}>{row[c]}</td>)}</tr>
                  ))}</tbody>
                </table>
              </div>
            )
          ) : <LoadingState />}
        </ChartCard>

        <ChartCard className="xl:col-span-2" title="Classification thresholds" subtitle="Saved to the database and applied to new events immediately"
          actions={isAdmin && th.data ? <div className="flex gap-2">
            <button className="btn-ghost py-2" disabled={busy} onClick={() => run(() => api('/api/settings/thresholds/reset', { method: 'POST' }).then(() => th.refetch()), 'Thresholds reset to defaults')}><RotateCcw className="h-4 w-4" /> Defaults</button>
            <button className="btn-primary py-2" disabled={busy} onClick={() => run(() => api('/api/settings/thresholds', { method: 'PUT', body: { thresholds: Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, Number(v)])) } }).then(() => th.refetch()), 'Thresholds saved')}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save</button>
          </div> : undefined}>
          {th.data ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {Object.keys(th.data.thresholds).map((k) => (
                <label key={k} className="block rounded-xl bg-cream-100 p-3">
                  <span className="mono text-xs font-semibold text-burgundy">{k}</span>
                  <span className="block text-xs text-charcoal-400">{TH_INFO[k]}</span>
                  <input type="number" step="0.01" className="input mono mt-2 py-1.5" value={draft[k] ?? ''} disabled={!isAdmin}
                    min={th.data!.limits[k]?.[0]} max={th.data!.limits[k]?.[1]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} />
                  <span className="mono mt-1 block text-[10px] text-charcoal-400">default {th.data!.defaults[k]} · range {th.data!.limits[k]?.join('–')}</span>
                </label>
              ))}
            </div>
          ) : th.error ? <ErrorState message={th.error} /> : <LoadingState />}
        </ChartCard>
      </div>

      <ChartCard className="mt-6" title="Recorded samples" subtitle="Most recent first">
        {samples.data?.samples.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm">
              <thead className="text-left text-xs uppercase tracking-wider text-charcoal-400"><tr><th className="py-2">When</th><th>Label</th><th>Event</th><th>Peak dev.</th><th>Duration</th><th /></tr></thead>
              <tbody>{samples.data.samples.map((s) => (
                <tr key={s._id} className="border-t border-sand/60">
                  <td className="py-2">{fmtDateTime(s.createdAt)}</td><td>{LABELS[s.label].title}</td>
                  <td className="mono text-xs">{s.eventId || `${s.features?.readingCount ?? ''} readings`}</td>
                  <td className="mono">{s.features?.peakDeviationG !== undefined ? `${s.features.peakDeviationG} g` : s.features?.maxDeviationG !== undefined ? `${s.features.maxDeviationG} g` : '—'}</td>
                  <td className="mono">{s.features?.activeDurationMs !== undefined ? `${s.features.activeDurationMs} ms` : '—'}</td>
                  <td className="text-right">{isAdmin && <button className="btn-ghost px-2 py-1 text-burgundy" aria-label="Delete sample" onClick={() => run(() => api(`/api/calibration/samples/${s._id}`, { method: 'DELETE' }), 'Sample deleted')}><Trash2 className="h-4 w-4" /></button>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="text-sm text-charcoal-400">No calibration samples recorded yet.</p>}
      </ChartCard>
    </div>
  );
}
