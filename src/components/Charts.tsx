import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { SensorReading } from '../types';
import { fmtTime } from '../utils/format';

export const CHART = {
  x: '#641F35',
  y: '#A77B53',
  z: '#4A403C',
  mag: '#641F35',
  grid: '#E3D5C2',
};

export const tooltipStyle = {
  contentStyle: { background: '#FBF7F1', border: '1px solid #D8C6AD', borderRadius: 12, fontSize: 12, fontFamily: 'Inter' },
  labelStyle: { color: '#641F35', fontWeight: 600, marginBottom: 4 },
};

interface Point { ts: number; x: number; y: number; z: number; m: number; v: number }
const toPoints = (rows: SensorReading[]): Point[] =>
  rows.map((r) => ({ ts: new Date(r.timestamp).getTime(), x: r.accelX, y: r.accelY, z: r.accelZ, m: r.magnitude, v: r.vibration ? 1 : 0 }));

const timeTick = (t: number) => fmtTime(new Date(t).toISOString());

export function AxesChart({ readings, height = 280 }: { readings: SensorReading[]; height?: number }) {
  const data = toPoints(readings);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 5, right: 10, left: -12, bottom: 0 }}>
        <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="ts" type="number" domain={['dataMin', 'dataMax']} scale="time" tickFormatter={timeTick} minTickGap={50} />
        <YAxis domain={['auto', 'auto']} tickFormatter={(v) => v.toFixed(1)} unit=" g" width={58} />
        <Tooltip {...tooltipStyle} labelFormatter={(t) => fmtTime(new Date(t as number).toISOString(), true)} formatter={(v: number, n: string) => [`${v.toFixed(3)} g`, n]} />
        <Legend iconType="plainline" />
        <Line type="monotone" dataKey="x" name="Accel X" stroke={CHART.x} dot={false} strokeWidth={1.8} isAnimationActive={false} />
        <Line type="monotone" dataKey="y" name="Accel Y" stroke={CHART.y} dot={false} strokeWidth={1.8} isAnimationActive={false} />
        <Line type="monotone" dataKey="z" name="Accel Z" stroke={CHART.z} dot={false} strokeWidth={1.8} strokeDasharray="5 3" isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function MagnitudeChart({ readings, height = 240 }: { readings: SensorReading[]; height?: number }) {
  const data = toPoints(readings);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 5, right: 10, left: -12, bottom: 0 }}>
        <CartesianGrid stroke={CHART.grid} strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="ts" type="number" domain={['dataMin', 'dataMax']} scale="time" tickFormatter={timeTick} minTickGap={50} />
        <YAxis domain={[0, 'auto']} tickFormatter={(v) => v.toFixed(1)} unit=" g" width={58} />
        <ReferenceLine y={1} stroke="#A77B53" strokeDasharray="4 4" label={{ value: '1 g rest', position: 'insideTopRight', fill: '#7C5A3B', fontSize: 11 }} />
        <Tooltip {...tooltipStyle} labelFormatter={(t) => fmtTime(new Date(t as number).toISOString(), true)}
          formatter={(v: number, n: string) => (n === 'SW-420' ? [v ? 'HIGH' : 'LOW', n] : [`${v.toFixed(3)} g`, n])} />
        <Line type="monotone" dataKey="m" name="Magnitude" stroke={CHART.mag} dot={false} strokeWidth={2.2} isAnimationActive={false} />
        <Line type="stepAfter" dataKey="v" name="SW-420" stroke="#C9A27E" dot={false} strokeWidth={1} strokeOpacity={0.9} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
