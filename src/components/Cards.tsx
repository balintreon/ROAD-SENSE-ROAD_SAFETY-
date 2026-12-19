import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

export function StatCard({ label, value, hint, icon: Icon, accent = 'cream' }: {
  label: string; value: ReactNode; hint?: ReactNode; icon?: LucideIcon; accent?: 'cream' | 'burgundy' | 'gold';
}) {
  const styles = {
    cream: 'bg-cream-50 text-charcoal',
    burgundy: 'bg-burgundy text-cream-50 border-burgundy',
    gold: 'bg-gold-100 text-charcoal',
  }[accent];
  return (
    <div className={`card card-pad animate-fadeUp ${styles}`}>
      <div className="flex items-start justify-between gap-3">
        <span className={`text-xs font-semibold uppercase tracking-wider ${accent === 'burgundy' ? 'text-gold-300' : 'text-charcoal-400'}`}>{label}</span>
        {Icon && <Icon className={`h-5 w-5 ${accent === 'burgundy' ? 'text-gold-300' : 'text-gold'}`} />}
      </div>
      <div className="mt-3 font-mono text-3xl font-semibold tabular-nums">{value}</div>
      {hint && <div className={`mt-1 text-xs ${accent === 'burgundy' ? 'text-cream/70' : 'text-charcoal-400'}`}>{hint}</div>}
    </div>
  );
}

export function SensorCard({ label, value, unit = 'g', sub, highlight = false, stale = false }: {
  label: string; value: string; unit?: string; sub?: ReactNode; highlight?: boolean; stale?: boolean;
}) {
  return (
    <div className={`card card-pad ${highlight ? 'border-burgundy/40 bg-burgundy text-cream-50' : ''} ${stale ? 'opacity-60' : ''}`}>
      <div className={`text-xs font-semibold uppercase tracking-wider ${highlight ? 'text-gold-300' : 'text-charcoal-400'}`}>{label}</div>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className="font-mono text-3xl font-semibold tabular-nums sm:text-4xl">{value}</span>
        <span className={`font-mono text-sm ${highlight ? 'text-cream/70' : 'text-charcoal-400'}`}>{unit}</span>
      </div>
      {sub && <div className={`mt-1 text-xs ${highlight ? 'text-cream/70' : 'text-charcoal-400'}`}>{sub}</div>}
    </div>
  );
}

export function ChartCard({ title, subtitle, actions, children, className = '' }: {
  title: string; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <section className={`card card-pad min-w-0 ${className}`}>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="section-title">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-charcoal-400">{subtitle}</p>}
        </div>
        {actions}
      </header>
      {children}
    </section>
  );
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}
        <h1 className="font-display text-3xl font-semibold text-charcoal sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-charcoal-400">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
