import { AlertTriangle, Inbox, Loader2, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';

export function LoadingState({ label = 'Loading…', className = '' }: { label?: string; className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-3 py-12 text-sm text-charcoal-400 ${className}`} role="status">
      <Loader2 className="h-5 w-5 animate-spin text-burgundy" /> {label}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card card-pad flex flex-col items-start gap-3 border-burgundy/25 bg-burgundy-50/60 sm:flex-row sm:items-center" role="alert">
      <AlertTriangle className="h-5 w-5 shrink-0 text-burgundy" />
      <p className="flex-1 text-sm text-burgundy-800">{message}</p>
      {onRetry && (
        <button className="btn-secondary py-1.5" onClick={onRetry}><RefreshCw className="h-4 w-4" /> Retry</button>
      )}
    </div>
  );
}

export function EmptyState({ title, children, icon, action }: { title: string; children?: ReactNode; icon?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-sand/40 text-burgundy">
        {icon || <Inbox className="h-6 w-6" />}
      </div>
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      {children && <div className="mt-1.5 max-w-md text-sm text-charcoal-400">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-sand/40 ${className}`} />;
}
