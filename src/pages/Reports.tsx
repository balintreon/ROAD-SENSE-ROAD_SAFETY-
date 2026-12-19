import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowDown, ArrowUp, FileText, Search, X } from 'lucide-react';
import { PageHeader } from '../components/Cards';
import { ClassBadge, ReviewBadge, SeverityText, SimulatedTag } from '../components/Badges';
import Pagination from '../components/Pagination';
import { EmptyState, ErrorState, LoadingState } from '../components/States';
import { useRealtime } from '../context/RealtimeContext';
import { useApi } from '../hooks/useApi';
import type { DetectionEvent } from '../types';
import { CLASS_META, CLASS_ORDER, REVIEW_META, fmtDate, fmtTime, g } from '../utils/format';

interface Page { items: DetectionEvent[]; total: number; page: number; limit: number; pages: number }

export default function Reports() {
  const { source, eventVersion } = useRealtime();
  const [params, setParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(params.get('search') || '');
  const q = {
    source,
    page: params.get('page') || '1',
    limit: 20,
    sort: params.get('sort') || '-timestamp',
    search: params.get('search') || undefined,
    classification: params.get('classification') || undefined,
    severity: params.get('severity') || undefined,
    reviewStatus: params.get('reviewStatus') || undefined,
    from: params.get('from') || undefined,
    to: params.get('to') || undefined,
  };
  const { data, error, loading, refetch } = useApi<Page>('/api/events', q);
  useEffect(() => { if (eventVersion) refetch(true); }, [eventVersion, refetch]);

  // Debounced search
  useEffect(() => {
    const t = setTimeout(() => { if ((params.get('search') || '') !== searchInput) set('search', searchInput); }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  function set(key: string, value: string | undefined) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  }
  const sortBy = (field: string) => set('sort', q.sort === `-${field}` ? field : `-${field}`);
  const SortIcon = ({ field }: { field: string }) => q.sort === field ? <ArrowUp className="inline h-3 w-3" /> : q.sort === `-${field}` ? <ArrowDown className="inline h-3 w-3" /> : null;
  const filtersActive = ['search', 'classification', 'severity', 'reviewStatus', 'from', 'to'].some((k) => params.get(k));

  return (
    <div>
      <PageHeader eyebrow="Records" title="Detection reports" description="One row per captured event that met the trigger criteria (SW-420 HIGH or a sharp acceleration change), with its classification." />

      <div className="card card-pad mb-4 grid gap-3 md:grid-cols-2 xl:grid-cols-6">
        <div className="relative xl:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-400" />
          <input className="input pl-9" placeholder="Search event ID or device ID" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} aria-label="Search" />
        </div>
        <select className="input" value={q.classification || ''} onChange={(e) => set('classification', e.target.value)} aria-label="Classification">
          <option value="">All classifications</option>
          {CLASS_ORDER.map((c) => <option key={c} value={c}>{CLASS_META[c].label}</option>)}
        </select>
        <select className="input" value={q.severity || ''} onChange={(e) => set('severity', e.target.value)} aria-label="Severity">
          <option value="">All severities</option>
          {['high', 'medium', 'low', 'none'].map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
        </select>
        <select className="input" value={q.reviewStatus || ''} onChange={(e) => set('reviewStatus', e.target.value)} aria-label="Review status">
          <option value="">Any review status</option>
          {Object.entries(REVIEW_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <div className="flex gap-2">
          <input type="date" className="input" value={q.from?.slice(0, 10) || ''} onChange={(e) => set('from', e.target.value ? new Date(e.target.value).toISOString() : undefined)} aria-label="From date" />
          <input type="date" className="input" value={q.to?.slice(0, 10) || ''} onChange={(e) => set('to', e.target.value ? new Date(e.target.value + 'T23:59:59').toISOString() : undefined)} aria-label="To date" />
        </div>
        {filtersActive && <button className="btn-ghost justify-start text-burgundy" onClick={() => { setSearchInput(''); setParams(new URLSearchParams(), { replace: true }); }}><X className="h-4 w-4" /> Clear filters</button>}
      </div>

      <div className="card overflow-hidden">
        {loading && !data ? <LoadingState /> : error && !data ? <div className="p-4"><ErrorState message={error} onRetry={() => refetch()} /></div> : !data?.items.length ? (
          <EmptyState title={filtersActive ? 'No events match these filters' : 'No detection reports yet'} icon={<FileText className="h-6 w-6" />}>
            {filtersActive ? 'Try removing a filter.' : 'Reports are created only when a captured event meets the detection criteria.'}
          </EmptyState>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-sm">
                <thead className="bg-cream-100 text-left text-xs uppercase tracking-wider text-charcoal-400">
                  <tr>
                    <th className="px-4 py-3">Event ID</th>
                    <th className="cursor-pointer px-3" onClick={() => sortBy('timestamp')}>Date <SortIcon field="timestamp" /></th>
                    <th className="px-3">Time</th>
                    <th className="px-3 text-right">Accel X</th><th className="px-3 text-right">Accel Y</th><th className="px-3 text-right">Accel Z</th>
                    <th className="cursor-pointer px-3 text-right" onClick={() => sortBy('magnitude')}>Magnitude <SortIcon field="magnitude" /></th>
                    <th className="px-3">SW-420</th>
                    <th className="px-3">Classification</th>
                    <th className="cursor-pointer px-3" onClick={() => sortBy('severity')}>Severity <SortIcon field="severity" /></th>
                    <th className="px-3">Review</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((e) => (
                    <tr key={e.eventId} className="border-t border-sand/60 hover:bg-cream-100">
                      <td className="px-4 py-3">
                        <Link className="mono text-xs font-medium text-burgundy hover:underline" to={`/reports/${encodeURIComponent(e.eventId)}`}>{e.eventId}</Link>
                        {e.source === 'simulated' && <span className="ml-2"><SimulatedTag /></span>}
                      </td>
                      <td className="px-3">{fmtDate(e.timestamp)}</td>
                      <td className="mono px-3 text-xs">{fmtTime(e.timestamp)}</td>
                      <td className="mono px-3 text-right">{g(e.peakAccelX)}</td>
                      <td className="mono px-3 text-right">{g(e.peakAccelY)}</td>
                      <td className="mono px-3 text-right">{g(e.peakAccelZ)}</td>
                      <td className="mono px-3 text-right font-semibold">{g(e.peakMagnitude)}</td>
                      <td className="px-3 text-xs">{(e.features?.vibrationSamples ?? 0) > 0 ? <span className="font-semibold text-burgundy">HIGH</span> : <span className="text-charcoal-400">LOW</span>}</td>
                      <td className="px-3"><ClassBadge value={e.classification} /></td>
                      <td className="px-3"><SeverityText value={e.severity} /></td>
                      <td className="px-3"><ReviewBadge value={e.reviewStatus} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} pages={data.pages} total={data.total} limit={data.limit} onPage={(p) => set('page', String(p))} />
          </>
        )}
      </div>
      <p className="mt-3 text-xs text-charcoal-400">Acceleration columns show each axis's peak (largest absolute value) within the event window, in g. SW-420 shows HIGH if vibration was detected at any point in the window.</p>
    </div>
  );
}
