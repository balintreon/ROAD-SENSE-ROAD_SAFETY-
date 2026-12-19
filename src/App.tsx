import { Suspense, lazy } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import PublicLayout from './layouts/PublicLayout';
import { ProtectedLayout } from './layouts/AppLayout';
import { LoadingState } from './components/States';
import Home from './pages/Home';
import About from './pages/About';
import Login from './pages/Login';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const LiveMonitor = lazy(() => import('./pages/LiveMonitor'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Reports = lazy(() => import('./pages/Reports'));
const ReportDetail = lazy(() => import('./pages/ReportDetail'));
const Devices = lazy(() => import('./pages/Devices'));
const Calibration = lazy(() => import('./pages/Calibration'));

function NotFound() {
  return (
    <div className="mx-auto max-w-lg px-5 py-24 text-center">
      <div className="mono text-6xl font-semibold text-burgundy">404</div>
      <h1 className="mt-4 font-display text-3xl font-semibold">This road doesn't exist</h1>
      <Link to="/" className="btn-primary mt-6">Back to home</Link>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<LoadingState className="min-h-[50vh]" />}>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/" element={<Home />} />
              <Route path="/about" element={<About />} />
              <Route path="*" element={<NotFound />} />
            </Route>
            <Route path="/login" element={<Login />} />
            <Route element={<ProtectedLayout />}>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/live" element={<LiveMonitor />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="/reports/:eventId" element={<ReportDetail />} />
              <Route path="/devices" element={<Devices />} />
              <Route path="/calibration" element={<Calibration />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}
