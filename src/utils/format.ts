import type { Classification, ReviewStatus, Severity } from '../types';

export const CLASS_META: Record<Classification, { label: string; short: string; color: string; bg: string }> = {
  potential_pothole: { label: 'Potential pothole', short: 'Pothole', color: '#641F35', bg: 'bg-burgundy/10 text-burgundy border-burgundy/20' },
  speed_breaker: { label: 'Possible speed breaker', short: 'Speed breaker', color: '#A77B53', bg: 'bg-gold/15 text-gold-700 border-gold/30' },
  normal_vibration: { label: 'Normal vibration', short: 'Normal', color: '#8C8079', bg: 'bg-sand/40 text-charcoal-500 border-sand' },
  uncertain: { label: 'Uncertain event', short: 'Uncertain', color: '#C9A27E', bg: 'bg-cream-300/70 text-charcoal-500 border-gold/20' },
};
export const CLASS_ORDER: Classification[] = ['potential_pothole', 'speed_breaker', 'uncertain', 'normal_vibration'];

export const SEVERITY_META: Record<Severity, { label: string; cls: string }> = {
  none: { label: 'None', cls: 'text-charcoal-400' },
  low: { label: 'Low', cls: 'text-gold-700' },
  medium: { label: 'Medium', cls: 'text-burgundy-500' },
  high: { label: 'High', cls: 'text-burgundy-700 font-semibold' },
};

export const REVIEW_META: Record<ReviewStatus, { label: string; cls: string }> = {
  pending: { label: 'Pending', cls: 'bg-gold/15 text-gold-700' },
  confirmed: { label: 'Confirmed', cls: 'bg-burgundy/10 text-burgundy' },
  false_positive: { label: 'False positive', cls: 'bg-sand/50 text-charcoal-500' },
  reviewed: { label: 'Reviewed', cls: 'bg-cream-300 text-charcoal-500' },
};

export const g = (n: number | null | undefined, d = 3) => (typeof n === 'number' && Number.isFinite(n) ? n.toFixed(d) : '—');

export function fmtDate(iso?: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}
export function fmtTime(iso?: string | null, withMs = false) {
  if (!iso) return '—';
  const d = new Date(iso);
  const t = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return withMs ? `${t}.${String(d.getMilliseconds()).padStart(3, '0')}` : t;
}
export const fmtDateTime = (iso?: string | null) => (iso ? `${fmtDate(iso)}, ${fmtTime(iso)}` : '—');

export function timeAgo(iso?: string | null, now = Date.now()) {
  if (!iso) return 'never';
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 5) return 'just now';
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

export function fmtUptime(ms?: number) {
  if (!ms && ms !== 0) return '—';
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}h ${m}m` : m ? `${m}m ${sec}s` : `${sec}s`;
}

export const nf = (n: number | undefined) => (typeof n === 'number' ? n.toLocaleString() : '—');
