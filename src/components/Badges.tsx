import { FlaskConical } from 'lucide-react';
import type { Classification, ReviewStatus, Severity } from '../types';
import { CLASS_META, REVIEW_META, SEVERITY_META } from '../utils/format';

export function ClassBadge({ value }: { value: Classification }) {
  const m = CLASS_META[value];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${m.bg}`}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: m.color }} />
      {m.short}
    </span>
  );
}

export function SeverityText({ value }: { value: Severity }) {
  const m = SEVERITY_META[value];
  return <span className={`text-sm ${m.cls}`}>{m.label}</span>;
}

export function ReviewBadge({ value }: { value: ReviewStatus }) {
  const m = REVIEW_META[value];
  return <span className={`whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ${m.cls}`}>{m.label}</span>;
}

export function SimulatedTag() {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-dashed border-gold bg-gold-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gold-700">
      <FlaskConical className="h-3 w-3" /> Simulated
    </span>
  );
}
