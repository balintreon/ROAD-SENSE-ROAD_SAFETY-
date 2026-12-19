import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { Activity, BarChart3, Cpu, FileText, FlaskConical, Gauge, Home, LogOut, Menu, SlidersHorizontal, X } from 'lucide-react';
import Logo from '../components/Logo';
import { DeviceStatusPill, SocketPill } from '../components/StatusIndicator';
import { LoadingState } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { RealtimeProvider, useRealtime } from '../context/RealtimeContext';
import { CLASS_META } from '../utils/format';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: Gauge },
  { to: '/live', label: 'Live monitoring', icon: Activity },
  { to: '/analytics', label: 'Detection analytics', icon: BarChart3 },
  { to: '/reports', label: 'Detection reports', icon: FileText },
  { to: '/devices', label: 'Device management', icon: Cpu },
  { to: '/calibration', label: 'Calibration & thresholds', icon: SlidersHorizontal },
];

export function ProtectedLayout() {
  const { user, checking } = useAuth();
  const loc = useLocation();
  if (checking) return <LoadingState label="Checking your session…" className="min-h-screen" />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  return (
    <RealtimeProvider>
      <AppShell />
    </RealtimeProvider>
  );
}

function SourceSwitch() {
  const { source, setSource, health } = useRealtime();
  if (!health?.simulationEnabled && source === 'hardware') return null;
  return (
    <div className="inline-flex rounded-xl border border-sand bg-cream-50 p-0.5 text-xs font-semibold" role="group" aria-label="Data source">
      {(['hardware', 'simulated'] as const).map((s) => (
        <button key={s} onClick={() => setSource(s)}
          className={`rounded-lg px-3 py-1.5 transition ${source === s ? (s === 'hardware' ? 'bg-burgundy text-cream' : 'bg-gold text-cream') : 'text-charcoal-500 hover:bg-sand/40'}`}>
          {s === 'hardware' ? 'Hardware' : 'Simulated'}
        </button>
      ))}
    </div>
  );
}

function EventToast() {
  const { lastEvent } = useRealtime();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!lastEvent || lastEvent.classification === 'normal_vibration' || lastEvent.calibrationLabel) return;
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 6000);
    return () => clearTimeout(t);
  }, [lastEvent]);
  if (!visible || !lastEvent) return null;
  const m = CLASS_META[lastEvent.classification];
  return (
    <Link to={`/reports/${encodeURIComponent(lastEvent.eventId)}`} role="status"
      className="fixed bottom-5 right-5 z-50 flex max-w-sm animate-fadeUp items-start gap-3 rounded-2xl border border-burgundy/20 bg-cream-50 p-4 shadow-lift">
      <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: m.color }} />
      <span>
        <span className="block text-sm font-semibold text-burgundy">New detection: {m.label}</span>
        <span className="block font-mono text-xs text-charcoal-400">{lastEvent.eventId} · peak {lastEvent.peakMagnitude?.toFixed(2)} g</span>
      </span>
    </Link>
  );
}

function AppShell() {
  const { user, logout } = useAuth();
  const { socketState, primaryDevice, source } = useRealtime();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="px-5 py-5"><Logo to="/dashboard" light /></div>
      <nav className="flex-1 space-y-1 px-3">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to}
            className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              isActive ? 'bg-cream text-burgundy shadow-card' : 'text-cream/80 hover:bg-white/10 hover:text-cream'}`}>
            <Icon className="h-[18px] w-[18px]" /> {label}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-1 border-t border-white/10 px-3 py-4">
        <Link to="/" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-cream/70 hover:bg-white/10 hover:text-cream"><Home className="h-4 w-4" /> Public site</Link>
        <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-cream/70 hover:bg-white/10 hover:text-cream"><LogOut className="h-4 w-4" /> Log out</button>
        <div className="px-3 pt-2 text-xs text-cream/50">Signed in as <span className="font-semibold text-cream/80">{user?.username}</span></div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 bg-burgundy lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-charcoal/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-burgundy shadow-lift">
            <button className="absolute right-3 top-5 text-cream" onClick={() => setOpen(false)} aria-label="Close menu"><X /></button>
            {sidebar}
          </aside>
        </div>
      )}
      <header className="sticky top-0 z-30 border-b border-sand/60 bg-cream/90 backdrop-blur">
        <div className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <button className="btn-ghost px-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu /></button>
          <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
            <SourceSwitch />
            <SocketPill state={socketState} />
            <DeviceStatusPill device={primaryDevice} />
          </div>
        </div>
        {source === 'simulated' && (
          <div className="flex items-center gap-2 border-t border-dashed border-gold bg-gold-100 px-6 py-2 text-xs font-semibold text-gold-700">
            <FlaskConical className="h-4 w-4" /> SIMULATION MODE – you are viewing development data from the simulator, not the physical ESP32.
          </div>
        )}
      </header>
      <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-8"><Outlet /></main>
      <EventToast />
    </div>
  );
}
