import { useEffect, useState, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Activity, ArrowUpRight, Target, TrendingUp, Users } from 'lucide-react';

/**
 * Widget patterns adapted from HorizonX Bloom Widgets (analytics/core helpers).
 * Source: bloom-widgets-1.0.2.zip, copied by a HorizonX member.
 * Commercial license per member subscription; not for resale/redistribution as standalone source/template.
 * https://horizonx.so/terms
 */

const fmt = (n: number, decimals = 0) => {
  const neg = n < 0;
  const [int, dec] = Math.abs(n).toFixed(decimals).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return (neg ? '-' : '') + grouped + (dec ? ',' + dec : '');
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function smoothPath(pts: [number, number][]) {
  if (pts.length < 2) return '';
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
  }
  return d;
}

function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const a = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

function arcPath(cx: number, cy: number, r: number, from: number, to: number) {
  const [x1, y1] = polar(cx, cy, r, from);
  const [x2, y2] = polar(cx, cy, r, to);
  const large = Math.abs(to - from) > 180 ? 1 : 0;
  const sweep = to > from ? 1 : 0;
  return `M${x1},${y1} A${r},${r} 0 ${large} ${sweep} ${x2},${y2}`;
}

function useLive(callback: () => void, ms: number, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const id = window.setInterval(callback, ms);
    return () => window.clearInterval(id);
  }, [callback, ms, enabled]);
}

function WidgetShell({ title, icon, right, children, className = '' }: { title: string; icon?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <article className={`rounded-[28px] border border-white/[0.08] bg-[#0A1020]/80 p-5 backdrop-blur-xl sm:p-6 ${className}`}>
      <header className="mb-4 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
          {icon && <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#008CFF]/10 text-[#7DD3FC]">{icon}</span>}
          {title}
        </h3>
        {right}
      </header>
      {children}
    </article>
  );
}

export function ActivityWidget({
  title = 'Activité hebdomadaire',
  subtitle = 'Portes touchées / interactions terrain',
  labels = ['L', 'M', 'M', 'J', 'V', 'S', 'D'],
  values = [38, 52, 46, 68, 60, 84, 72],
  totalLabel = 'Total semaine',
  trend = '+18%',
}: {
  title?: string;
  subtitle?: string;
  labels?: string[];
  values?: number[];
  totalLabel?: string;
  trend?: string;
}) {
  const reduce = useReducedMotion();
  const [sel, setSel] = useState(Math.max(0, values.length - 1));
  const max = Math.max(...values, 1) * 1.15;
  const W = 320;
  const H = 150;
  const bw = 28;
  const gap = (W - bw * values.length) / Math.max(1, values.length - 1);
  const tops = values.map((v, i) => [i * (bw + gap) + bw / 2, H - (v / max) * H] as [number, number]);
  const total = values.reduce((a, b) => a + b, 0);

  return (
    <WidgetShell
      title={title}
      icon={<TrendingUp className="h-4 w-4" />}
      right={<span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300"><ArrowUpRight className="h-3.5 w-3.5" />{trend}</span>}
    >
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{totalLabel}</p>
          <p className="mt-1 text-3xl font-black tabular-nums text-white">{fmt(total)}</p>
          <p className="mt-1 text-xs text-slate-400">{subtitle}</p>
        </div>
        <div className="text-right">
          <p className="text-[11px] text-slate-500">{labels[sel]}</p>
          <p className="text-sm font-bold tabular-nums text-[#7DD3FC]">{fmt(values[sel])}</p>
        </div>
      </div>
      <div className="relative mt-5">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-[150px] w-full overflow-visible" aria-hidden="true">
          {[0.25, 0.5, 0.75].map((g) => <line key={g} x1="0" x2={W} y1={H * g} y2={H * g} stroke="#fff" strokeOpacity=".08" strokeDasharray="2 6" />)}
          {values.map((v, i) => {
            const h = (v / max) * H;
            return (
              <motion.rect
                key={i}
                x={i * (bw + gap)}
                width={bw}
                rx={bw / 2}
                initial={reduce ? false : { y: H, height: 0 }}
                animate={{ y: H - h, height: h }}
                transition={{ type: 'spring', stiffness: 140, damping: 18, delay: i * 0.03 }}
                fill={i === sel ? 'url(#mw-bar)' : 'rgba(255,255,255,0.14)'}
              />
            );
          })}
          <motion.path d={smoothPath(tops)} fill="none" stroke="rgba(125,211,252,0.7)" strokeWidth="1.5" initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9 }} />
          <defs><linearGradient id="mw-bar" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#00E5FF" /><stop offset="100%" stopColor="#008CFF" /></linearGradient></defs>
        </svg>
        <div className="absolute inset-0 flex justify-between">
          {values.map((_, i) => (
            <button key={i} type="button" aria-label={`${labels[i]}: ${values[i]}`} onMouseEnter={() => setSel(i)} onFocus={() => setSel(i)} onClick={() => setSel(i)} className="h-full rounded-full" style={{ width: `${(bw / W) * 100}%` }} />
          ))}
        </div>
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-slate-500">
        {labels.map((l, i) => <span key={`${l}-${i}`} className={i === sel ? 'text-slate-200' : ''} style={{ width: `${(bw / W) * 100}%`, textAlign: 'center' }}>{l}</span>)}
      </div>
    </WidgetShell>
  );
}

export function GoalWidget({
  title = 'Objectif mensuel',
  current = 78,
  targetLabel = '62 000 €',
  currentLabel,
}: {
  title?: string;
  current?: number;
  targetLabel?: string;
  currentLabel?: string;
}) {
  const reduce = useReducedMotion();
  const [v, setV] = useState(clamp(current, 0, 100));
  useEffect(() => { setV(clamp(current, 0, 100)); }, [current]);
  const ang = -90 + (v / 100) * 180;
  const [kx, ky] = polar(110, 104, 84, ang);
  return (
    <WidgetShell title={title} icon={<Target className="h-4 w-4" />} right={<span className="text-[11px] text-slate-400">Cible {targetLabel}</span>}>
      <div className="relative mx-auto mt-2 w-full max-w-[240px]">
        <svg viewBox="0 0 220 120" className="w-full overflow-visible" aria-hidden="true">
          <defs>
            <linearGradient id="mw-goal" x1="0" x2="1">
              <stop offset="0%" stopColor="#008CFF" />
              <stop offset="60%" stopColor="#00E5FF" />
              <stop offset="100%" stopColor="#00E5FF" />
            </linearGradient>
          </defs>
          <path d={arcPath(110, 104, 84, -90, 90)} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="18" strokeLinecap="round" />
          <motion.path d={arcPath(110, 104, 84, -90, ang)} fill="none" stroke="url(#mw-goal)" strokeWidth="18" strokeLinecap="round" initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} />
          <circle cx={kx} cy={ky} r="10" fill="#fff" stroke="rgba(0,0,0,0.2)" strokeWidth="2" />
        </svg>
        <div className="absolute inset-x-0 bottom-1 text-center">
          <p className="text-3xl font-black tabular-nums text-white">{v}%</p>
          <p className="text-[11px] text-slate-400">{currentLabel ?? 'progression objectif'}</p>
        </div>
        <input type="range" className="absolute inset-x-0 bottom-0 h-20 w-full cursor-pointer opacity-0" min={0} max={100} value={v} onChange={(e) => setV(Number(e.target.value))} aria-label="Progression objectif" />
      </div>
    </WidgetShell>
  );
}

export function ConversionFunnelWidget({
  title = 'Conversion commerciale',
  steps = [
    { name: 'Portes touchées', value: 248 },
    { name: 'Prospects', value: 86 },
    { name: 'RDV obtenus', value: 34 },
    { name: 'Ventes', value: 14 },
  ],
}: {
  title?: string;
  steps?: Array<{ name: string; value: number }>;
}) {
  const reduce = useReducedMotion();
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(steps[0]?.value ?? 0, 1);
  const first = steps[0]?.value ?? 0;
  const last = steps[steps.length - 1]?.value ?? 0;
  const conv = first > 0 ? (last / first) * 100 : 0;
  return (
    <WidgetShell title={title} icon={<Activity className="h-4 w-4" />} right={<span className="text-[11px] font-semibold text-[#7DD3FC]">Conv. {fmt(Math.min(conv, 999), 1)}%</span>}>
      <ul className="mt-1 space-y-3" onMouseLeave={() => setHover(null)}>
        {steps.map((s, i) => {
          const pct = Math.min(100, Math.max(0, (s.value / max) * 100));
          const prev = i > 0 ? steps[i - 1].value : s.value;
          const drop = prev > 0 ? Math.round((1 - s.value / prev) * 100) : 0;
          const dim = hover !== null && hover !== i;
          const barW = pct > 0 ? Math.max(4, pct) : 0;
          return (
            <li key={s.name}>
              <button type="button" className="w-full text-left" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className={`font-medium transition-colors ${dim ? 'text-slate-500' : 'text-slate-200'}`}>{s.name}</span>
                  <span className="tabular-nums text-slate-400">{hover === i && i > 0 ? <span className="text-sky-300">-{Math.max(0, drop)}%</span> : fmt(s.value)}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-white/10">
                  <motion.div className="h-2 rounded-full" style={{ background: i === steps.length - 1 ? 'linear-gradient(90deg,#00E5FF,#7DD3FC)' : 'linear-gradient(90deg,#008CFF,#00E5FF)' }} initial={reduce ? false : { width: 0 }} whileInView={{ width: `${barW}%` }} viewport={{ once: true }} transition={{ duration: 0.8, delay: i * 0.08 }} />
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </WidgetShell>
  );
}

export function LiveTeamWidget({
  title = 'Équipe terrain en direct',
  active = 12,
  stats = [
    { label: 'RDV obtenus', value: '34' },
    { label: 'Prospects', value: '86' },
    { label: 'Ventes', value: '14' },
  ],
}: {
  title?: string;
  active?: number;
  stats?: Array<{ label: string; value: string }>;
}) {
  const reduce = useReducedMotion();
  const [pulse, setPulse] = useState(active);
  useLive(() => setPulse((p) => clamp(p + Math.round((Math.random() - 0.45) * 2), Math.max(0, active - 2), active + 3)), 2500, !reduce);

  return (
    <WidgetShell
      title={title}
      icon={<Users className="h-4 w-4" />}
      right={<span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-300"><span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" /></span>Live</span>}
    >
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Commerciaux actifs</p>
          <p className="mt-1 text-4xl font-black tabular-nums text-white">{fmt(pulse)}</p>
        </div>
        <div className="rounded-2xl border border-[#00E5FF]/15 bg-[#00E5FF]/[0.05] px-3 py-2 text-right">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Statut</p>
          <p className="text-sm font-semibold text-[#7DD3FC]">Terrain synchronisé</p>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-3 gap-2">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3">
            <p className="text-[10px] uppercase tracking-wider text-slate-500">{s.label}</p>
            <p className="mt-1 text-lg font-black tabular-nums text-white">{s.value}</p>
          </div>
        ))}
      </div>
    </WidgetShell>
  );
}

export function Revenue({
  title = 'Revenus',
  total = 0,
  delta = 0,
  labels = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'],
  values = [0, 0, 0, 0, 0, 0, 0],
  valuePrefix = '',
  valueSuffix = '',
}: {
  title?: string;
  total?: number;
  delta?: number;
  labels?: string[];
  values?: number[];
  valuePrefix?: string;
  valueSuffix?: string;
}) {
  const reduce = useReducedMotion();
  const [sel, setSel] = useState(Math.max(0, values.length - 1));
  const max = Math.max(...values, 1) * 1.15;
  const W = 320; const H = 160; const bw = 28;
  const gap = (W - bw * values.length) / Math.max(1, values.length - 1);
  const tops = values.map((v, i) => [i * (bw + gap) + bw / 2, H - (v / max) * H] as [number, number]);
  const valueOf = (v: number) => `${valuePrefix}${fmt(v, 1)} ${valueSuffix}`.trim();
  return (
    <WidgetShell title={title} icon={<TrendingUp className="h-4 w-4" />} right={<span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${delta === 0 ? 'border-white/10 bg-white/[0.04] text-slate-300' : 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300'}`}><ArrowUpRight className="h-3.5 w-3.5" />{fmt(delta, 1)}%</span>}>
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-3xl font-black tabular-nums text-white">{total.toLocaleString('fr-FR')} €</p>
          <p className="mt-1 text-xs text-slate-400">{labels[sel]} · {valueOf(values[sel])}</p>
        </div>
        <div className="text-right text-[11px] text-slate-500">{total === 0 && values.every((v) => v === 0) ? 'Aucune donnée' : 'Période'}</div>
      </div>
      <div className="relative mt-5">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-[160px] w-full overflow-visible" aria-hidden="true">
          {[0.25, 0.5, 0.75].map((g) => <line key={g} x1="0" x2={W} y1={H * g} y2={H * g} stroke="#fff" strokeOpacity=".08" strokeDasharray="2 6" />)}
          {values.map((v, i) => {
            const h = (v / max) * H;
            return <motion.rect key={i} x={i * (bw + gap)} width={bw} rx={bw / 2} initial={reduce ? false : { y: H, height: 0 }} animate={{ y: H - h, height: h }} transition={{ type: 'spring', stiffness: 140, damping: 18, delay: i * 0.03 }} fill={i === sel ? 'url(#mw-rev)' : 'rgba(255,255,255,0.14)'} />;
          })}
          <motion.path d={smoothPath(tops)} fill="none" stroke="rgba(125,211,252,0.7)" strokeWidth="1.5" initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9 }} />
          <defs><linearGradient id="mw-rev" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#00E5FF" /><stop offset="100%" stopColor="#008CFF" /></linearGradient></defs>
        </svg>
        <div className="absolute inset-0 flex justify-between">
          {values.map((_, i) => <button key={i} type="button" aria-label={`${labels[i]}: ${valueOf(values[i])}`} onMouseEnter={() => setSel(i)} onFocus={() => setSel(i)} onClick={() => setSel(i)} className="h-full rounded-full" style={{ width: `${(bw / W) * 100}%` }} />)}
        </div>
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-slate-500">{labels.map((l, i) => <span key={`${l}-${i}`} className={i === sel ? 'text-slate-200' : ''} style={{ width: `${(bw / W) * 100}%`, textAlign: 'center' }}>{l}</span>)}</div>
    </WidgetShell>
  );
}

export function LiveUsers({
  title = 'Utilisateurs actifs',
  value = 1284,
  label = 'actifs maintenant',
  history = [1180, 1204, 1196, 1231, 1252, 1240, 1268, 1259, 1277, 1284, 1271, 1290, 1302, 1284],
  simulate = true,
}: {
  title?: string;
  value?: number;
  label?: string;
  history?: number[];
  simulate?: boolean;
}) {
  const reduce = useReducedMotion();
  const [hist, setHist] = useState<number[]>(history);
  useEffect(() => { setHist(history); }, [history.join(',')]);
  useLive(() => setHist((h) => [...h.slice(1), clamp(h[h.length - 1] + Math.round((Math.random() - 0.45) * 18), Math.max(0, value - 120), value + 140)]), 1800, simulate && !reduce && value > 0);
  const cur = hist[hist.length - 1] ?? value;
  const min = Math.min(...hist) - 10;
  const max = Math.max(...hist) + 10;
  return (
    <WidgetShell title={title} icon={<Users className="h-4 w-4" />} right={<span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-300"><span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" /></span>Live</span>}>
      <div className="mt-auto">
        <p className="text-4xl font-black tabular-nums text-white">{fmt(cur)}</p>
        <p className="mt-1 text-xs text-slate-400">{label}</p>
      </div>
      <div className="mt-4 flex h-[34px] items-end gap-[4px]" aria-hidden="true">
        {hist.map((v, i) => {
          const n = Math.max(1, Math.round(((v - min) / Math.max(1, max - min)) * 5));
          return (
            <div key={i} className="flex flex-1 flex-col-reverse gap-[2px]">
              {Array.from({ length: n }, (_, k) => <span key={k} className="h-[3px] rounded-full" style={{ background: i === hist.length - 1 ? '#00E5FF' : `rgba(255,255,255,${0.2 + (i / hist.length) * 0.55})` }} />)}
            </div>
          );
        })}
      </div>
    </WidgetShell>
  );
}

export function Funnel(props: { title?: string; steps?: Array<{ name: string; value: number }> }) {
  return <ConversionFunnelWidget {...props} />;
}

export function GoalGauge(props: { title?: string; current?: number; targetLabel?: string; currentLabel?: string }) {
  return <GoalWidget {...props} />;
}

export function PerformanceWidget({
  title = 'Simulateur & performance',
  simulations = 0,
  conversion = 0,
  avgValue = 0,
}: {
  title?: string;
  simulations?: number;
  conversion?: number;
  avgValue?: number;
}) {
  const reduce = useReducedMotion();
  const bars = [42, 55, 48, 63, 58, 72, 67];
  const max = Math.max(...bars, 1);
  return (
    <WidgetShell title={title} icon={<Activity className="h-4 w-4" />} right={<span className="text-[11px] text-slate-400">Aperçu performance</span>}>
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Simulations</p>
          <p className="mt-1 text-xl font-black tabular-nums text-white">{fmt(simulations)}</p>
        </div>
        <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Conversion</p>
          <p className="mt-1 text-xl font-black tabular-nums text-[#7DD3FC]">{fmt(conversion, 0)}%</p>
        </div>
        <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3">
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Valeur moy.</p>
          <p className="mt-1 text-xl font-black tabular-nums text-white">{fmt(avgValue)} €</p>
        </div>
      </div>
      <div className="mt-4 flex h-20 items-end gap-2" aria-hidden="true">
        {bars.map((b, i) => (
          <motion.div key={i} className="flex-1 rounded-md bg-gradient-to-t from-[#008CFF] to-[#00E5FF]" initial={reduce ? false : { height: 0 }} whileInView={{ height: `${(b / max) * 100}%` }} viewport={{ once: true }} transition={{ duration: 0.5, delay: i * 0.04 }} />
        ))}
      </div>
      <p className="mt-2 text-[11px] text-slate-500">Tendance hebdomadaire des simulations / performance commerciale.</p>
    </WidgetShell>
  );
}
