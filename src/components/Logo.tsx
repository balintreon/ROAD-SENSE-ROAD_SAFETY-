import { Link } from 'react-router-dom';

export function LogoMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="14" fill="#641F35" />
      <path d="M14 46 L26 18 h12 L50 46" fill="none" stroke="#F5EBDD" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M32 22v4M32 30v4M32 38v5" stroke="#A77B53" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export default function Logo({ to = '/', light = false }: { to?: string; light?: boolean }) {
  return (
    <Link to={to} className="flex items-center gap-2.5" aria-label="Road Sense home">
      <LogoMark />
      <span className="leading-none">
        <span className={`block font-display text-lg font-semibold tracking-tight ${light ? 'text-cream' : 'text-burgundy'}`}>Road Sense</span>
        <span className={`block text-[10px] font-semibold uppercase tracking-[0.2em] ${light ? 'text-gold-300' : 'text-gold-700'}`}>Smart road monitoring</span>
      </span>
    </Link>
  );
}
