import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import Logo from '../components/Logo';
import { useAuth } from '../context/AuthContext';

const links = [
  { to: '/', label: 'Home', end: true },
  { to: '/about', label: 'About' },
];

export default function PublicLayout() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-sand/60 bg-cream/85 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5">
          <Logo />
          <div className="hidden items-center gap-1 md:flex">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end}
                className={({ isActive }) => `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'text-burgundy' : 'text-charcoal-500 hover:text-burgundy'}`}>
                {l.label}
              </NavLink>
            ))}
            <a href="/#how-it-works" className="rounded-lg px-3 py-2 text-sm font-medium text-charcoal-500 hover:text-burgundy">How it works</a>
            <Link to={user ? '/dashboard' : '/login'} className="btn-primary ml-3">{user ? 'Open dashboard' : 'Admin login'}</Link>
          </div>
          <button className="btn-ghost md:hidden" onClick={() => setOpen(!open)} aria-label="Toggle menu">{open ? <X /> : <Menu />}</button>
        </nav>
        {open && (
          <div className="border-t border-sand/60 px-5 py-3 md:hidden">
            {links.map((l) => <Link key={l.to} to={l.to} onClick={() => setOpen(false)} className="block py-2 text-sm font-medium">{l.label}</Link>)}
            <Link to={user ? '/dashboard' : '/login'} onClick={() => setOpen(false)} className="btn-primary mt-2 w-full">{user ? 'Open dashboard' : 'Admin login'}</Link>
          </div>
        )}
      </header>
      <main className="flex-1"><Outlet /></main>
      <Footer />
    </div>
  );
}

export function Footer() {
  return (
    <footer className="bg-burgundy-800 text-cream/80">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 md:grid-cols-3">
        <div>
          <Logo light />
          <p className="mt-4 max-w-xs text-sm">Sensor-based road damage detection using an ESP32, an MPU6050 accelerometer and an SW-420 vibration sensor. No cameras, no computer vision.</p>
        </div>
        <div>
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-gold-300">Explore</h4>
          <ul className="space-y-2 text-sm">
            <li><Link to="/" className="hover:text-cream">Home</Link></li>
            <li><Link to="/about" className="hover:text-cream">About Road Sense</Link></li>
            <li><Link to="/dashboard" className="hover:text-cream">Admin dashboard</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-gold-300">Hardware</h4>
          <ul className="space-y-2 font-mono text-xs">
            <li>ESP32 · ESP-WROOM-32</li>
            <li>MPU6050 · I²C 0x68 · SDA 21 / SCL 22</li>
            <li>SW-420 · GPIO 27</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-cream/10 py-4 text-center text-xs text-cream/50">© {new Date().getFullYear()} Road Sense · Smarter Roads. Safer Journeys.</div>
    </footer>
  );
}
