import { Link } from 'react-router-dom';
import { Activity, ArrowRight, BellRing, Cpu, Database, Gauge, LineChart, Radio, ShieldCheck, SlidersHorizontal, Waves, Wifi, Wrench } from 'lucide-react';
import RoadIllustration from '../components/RoadIllustration';

const steps = [
  { icon: Waves, title: 'Sense', text: 'The MPU6050 measures acceleration on X, Y and Z while the SW-420 flags vibration on the vehicle.' },
  { icon: Cpu, title: 'Capture', text: 'The ESP32 samples continuously and records a window of readings before, during and after each vibration.' },
  { icon: Wifi, title: 'Transmit', text: 'Readings and event windows travel over Wi-Fi to the Road Sense API, with an offline queue if the link drops.' },
  { icon: SlidersHorizontal, title: 'Classify', text: 'A configurable rule-based algorithm separates potential potholes, speed breakers and ordinary vibration.' },
  { icon: LineChart, title: 'Report', text: 'Events are stored in MongoDB and appear on the dashboard instantly through Socket.IO.' },
];

const features = [
  { icon: Activity, title: 'Live sensor telemetry', text: 'Real MPU6050 and SW-420 values streamed to the browser without refreshing.' },
  { icon: Gauge, title: 'Event classification', text: 'Magnitude, dip-then-spike patterns and duration, not a single threshold on every bump.' },
  { icon: SlidersHorizontal, title: 'Calibration mode', text: 'Record labelled taps, impacts and bumps, then tune thresholds against measured data.' },
  { icon: BellRing, title: 'Targeted email alerts', text: 'EmailJS notifications for qualifying pothole events only, sent securely from the server.' },
  { icon: Radio, title: 'Honest device status', text: 'The ESP32 is shown online only while it is actually sending data.' },
  { icon: ShieldCheck, title: 'Secure by design', text: 'Hashed admin passwords, JWT sessions, device keys and secrets kept in environment variables.' },
];

const hardware = [
  { name: 'ESP32 (ESP-WROOM-32)', role: 'Dual-core Wi-Fi microcontroller: sampling on one core, networking on the other.' },
  { name: 'MPU6050', role: '3-axis accelerometer and gyroscope over I²C (SDA 21, SCL 22, address 0x68), ±2 g range.' },
  { name: 'SW-420', role: 'Digital vibration sensor on GPIO 27: HIGH means vibration detected.' },
  { name: 'Node.js + MongoDB Atlas', role: 'Express API, Socket.IO real-time updates and structured event storage.' },
];

export default function Home() {
  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 md:grid-cols-2 md:py-24">
          <div className="animate-fadeUp">
            <div className="eyebrow mb-4">IoT road condition monitoring</div>
            <h1 className="font-display text-5xl font-semibold leading-[1.05] text-burgundy sm:text-6xl">
              Smarter Roads.<br /><span className="italic text-charcoal">Safer Journeys.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg text-charcoal-500">
              Road Sense detects potholes and abnormal road conditions from a vehicle-mounted ESP32 with an accelerometer and a vibration sensor, then reports them to a live dashboard. It is entirely sensor-based: no cameras, no computer vision.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/dashboard" className="btn-primary px-6 py-3 text-base">Explore Dashboard <ArrowRight className="h-4 w-4" /></Link>
              <Link to="/about" className="btn-secondary px-6 py-3 text-base">How it is built</Link>
            </div>
          </div>
          <RoadIllustration className="w-full drop-shadow-xl" />
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="border-y border-sand/60 bg-cream-50 py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="eyebrow">How it works</div>
          <h2 className="mt-2 font-display text-4xl font-semibold">From a bump on the road to a report on screen</h2>
          <ol className="mt-12 grid gap-5 md:grid-cols-5">
            {steps.map((s, i) => (
              <li key={s.title} className="card card-pad relative">
                <span className="absolute right-5 top-4 font-mono text-sm text-gold">0{i + 1}</span>
                <s.icon className="h-7 w-7 text-burgundy" />
                <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm text-charcoal-400">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Problem & Solution */}
      <section className="mx-auto grid max-w-6xl gap-6 px-5 py-20 md:grid-cols-2">
        <div className="card card-pad md:p-10">
          <div className="eyebrow">The problem</div>
          <h2 className="mt-2 font-display text-3xl font-semibold">Road damage is found late, and found by accident</h2>
          <p className="mt-4 text-charcoal-500">Potholes damage vehicles, cause accidents and worsen quickly in the rain. Most are reported manually, if at all, so repair crews rarely know where the road is failing until complaints pile up.</p>
        </div>
        <div className="card card-pad bg-burgundy text-cream-50 md:p-10">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-300">Proposed solution</div>
          <h2 className="mt-2 font-display text-3xl font-semibold">Let the vehicle feel the road</h2>
          <p className="mt-4 text-cream/80">A low-cost sensor unit rides on the vehicle, measures every jolt, and classifies events by their acceleration signature. Each qualifying event is time-stamped, stored and reported automatically, with no camera and no manual effort.</p>
        </div>
      </section>

      {/* Technology */}
      <section className="bg-cream-50 py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="eyebrow">Technology and hardware</div>
          <h2 className="mt-2 font-display text-4xl font-semibold">A real device, a real data pipeline</h2>
          <p className="mt-3 max-w-2xl text-charcoal-400"><span className="font-mono text-sm">Sensors → ESP32 → Wi-Fi → Express API → MongoDB Atlas → React dashboard</span></p>
          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            {hardware.map((h) => (
              <div key={h.name} className="card card-pad flex gap-4">
                <Database className="mt-1 h-5 w-5 shrink-0 text-gold" />
                <div><h3 className="font-semibold">{h.name}</h3><p className="mt-1 text-sm text-charcoal-400">{h.role}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="eyebrow">Key features</div>
        <h2 className="mt-2 font-display text-4xl font-semibold">Built for clarity, not decoration</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="card card-pad transition hover:-translate-y-0.5 hover:shadow-lift">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-burgundy/10"><f.icon className="h-5 w-5 text-burgundy" /></div>
              <h3 className="mt-4 font-semibold">{f.title}</h3>
              <p className="mt-1.5 text-sm text-charcoal-400">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Impact */}
      <section className="bg-burgundy py-20 text-cream-50">
        <div className="mx-auto max-w-6xl px-5">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-300">Project impact</div>
          <h2 className="mt-2 max-w-3xl font-display text-4xl font-semibold">Turning everyday journeys into road-condition data</h2>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              { icon: Wrench, t: 'Faster maintenance', d: 'Authorities can prioritise repairs from recorded events instead of waiting for complaints.' },
              { icon: ShieldCheck, t: 'Safer travel', d: 'Early detection of dangerous road defects helps reduce vehicle damage and accidents.' },
              { icon: Database, t: 'Low-cost scale', d: 'Inexpensive sensors on many vehicles can cover far more road than manual surveys.' },
            ].map((x) => (
              <div key={x.t} className="rounded-2xl border border-white/10 bg-white/5 p-6">
                <x.icon className="h-6 w-6 text-gold-300" />
                <h3 className="mt-4 font-display text-xl font-semibold">{x.t}</h3>
                <p className="mt-2 text-sm text-cream/75">{x.d}</p>
              </div>
            ))}
          </div>
          <p className="mt-10 text-xs text-cream/60">Classification accuracy depends on calibration with your own vehicle and sensor mounting. Road Sense reports measured agreement on labelled samples; it does not claim untested accuracy.</p>
        </div>
      </section>
    </div>
  );
}
