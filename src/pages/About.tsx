import { Ban, Camera, MapPinOff } from 'lucide-react';

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 border-b border-sand/60 py-10 last:border-0">
      <h2 className="font-display text-2xl font-semibold text-burgundy">{title}</h2>
      <div className="mt-4 space-y-3 text-charcoal-500">{children}</div>
    </section>
  );
}

const pins = [
  ['MPU6050 SDA', 'GPIO 21'], ['MPU6050 SCL', 'GPIO 22'], ['MPU6050 address', '0x68'], ['MPU6050 VCC / GND', '3.3 V / GND'],
  ['SW-420 DO', 'GPIO 27'], ['SW-420 VCC / GND', '3.3 V / GND'],
];

export default function About() {
  return (
    <div className="mx-auto max-w-4xl px-5 py-14">
      <div className="eyebrow">About Road Sense</div>
      <h1 className="mt-2 font-display text-5xl font-semibold">A sensor-based IoT solution for road damage</h1>
      <div className="mt-6 flex flex-wrap gap-2">
        {[{ i: Camera, t: 'No camera' }, { i: Ban, t: 'No computer vision' }, { i: MapPinOff, t: 'No GPS in this version' }].map(({ i: I, t }) => (
          <span key={t} className="inline-flex items-center gap-2 rounded-full border border-burgundy/20 bg-burgundy-50 px-3 py-1 text-sm font-medium text-burgundy"><I className="h-4 w-4" /> {t}</span>
        ))}
      </div>

      <Section id="intro" title="Project introduction">
        <p>Road Sense is an Internet-of-Things system that detects potholes and abnormal road conditions using physical sensors mounted on a vehicle. An ESP32 reads an MPU6050 accelerometer and an SW-420 vibration sensor, sends the readings over Wi-Fi to a Node.js backend, and a React dashboard shows live values, classified events and reports.</p>
      </Section>
      <Section id="problem" title="Problem statement">
        <p>Damaged roads are usually reported manually and late. Without objective, continuous data, maintenance teams cannot see where and how often road surfaces are failing.</p>
      </Section>
      <Section id="solution" title="Proposed solution">
        <p>Use the vehicle itself as a measuring instrument. Every significant jolt is captured as a short window of acceleration data, analysed by a transparent rule-based classifier, and stored as a detection event that an administrator can review.</p>
      </Section>
      <Section id="hardware" title="Hardware architecture">
        <p>The ESP32 (ESP-WROOM-32) powers both sensors from its 3.3 V rail. Acceleration is converted from raw values by dividing by 16384 (±2 g range), and magnitude is √(X² + Y² + Z²). SW-420 output HIGH means vibration detected.</p>
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <tbody>
              {pins.map(([a, b]) => (
                <tr key={a} className="border-b border-sand/60 last:border-0"><td className="px-4 py-2.5">{a}</td><td className="mono px-4 py-2.5 text-right text-burgundy">{b}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      <Section id="software" title="Software architecture">
        <p className="font-mono text-sm text-charcoal">Physical sensors → ESP32 → Wi-Fi (HTTPS) → Express API → MongoDB Atlas → Socket.IO → React dashboard</p>
        <ul className="list-disc space-y-1 pl-5">
          <li><b>Firmware:</b> a FreeRTOS sampling task at 100 Hz on one core and a network task on the other, so slow requests never interrupt sampling. Events are queued while offline and retried with unique event IDs so nothing is stored twice.</li>
          <li><b>Backend:</b> Express REST API with device-key authentication, JWT admin sessions, validation, rate limiting, and Socket.IO broadcasting.</li>
          <li><b>Database:</b> routine readings and detection events are stored in separate MongoDB collections. Location fields are reserved for a future GPS module.</li>
          <li><b>Frontend:</b> React, TypeScript, Tailwind CSS and Recharts.</li>
        </ul>
      </Section>
      <Section id="detection" title="How the detection process works">
        <ol className="list-decimal space-y-1 pl-5">
          <li>The SW-420 goes HIGH, or acceleration deviates sharply from rest, which triggers an event.</li>
          <li>The ESP32 keeps 300 ms of readings from before the trigger and records 700 ms after it.</li>
          <li>The server works out the resting baseline, the peak rise, the dip toward free fall, their order, and how long the motion lasts.</li>
          <li>A short, sharp event with a drop before the impact suggests a <b>potential pothole</b>. A longer, smoother rise-then-fall suggests a <b>speed breaker</b>. Small deviations are <b>normal vibration</b>. Anything else is <b>uncertain</b>, never forced into the pothole class.</li>
          <li>Thresholds are configurable and tuned using labelled calibration samples. The only accuracy figure shown is measured on those samples.</li>
        </ol>
      </Section>
      <Section id="future" title="Future scope">
        <ul className="list-disc space-y-1 pl-5">
          <li>NEO-6M GPS to geotag events and map damaged stretches (the database already reserves location fields).</li>
          <li>Gyroscope features and speed awareness to improve classification.</li>
          <li>Fleet deployment with multiple devices and municipal dashboards.</li>
          <li>Clustering repeated events at the same location to confirm damage.</li>
        </ul>
      </Section>
    </div>
  );
}
