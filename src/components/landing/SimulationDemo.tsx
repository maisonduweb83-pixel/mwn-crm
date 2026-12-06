import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Calculator, CheckCircle2, FileText, SlidersHorizontal } from 'lucide-react';
import { SectionHeading, SpotlightCard } from './ui';

type Mode = 'energie' | 'b2b' | 'b2c' | 'services';

const MODES: Array<{ id: Mode; label: string; hint: string }> = [
  { id: 'energie', label: 'Énergie', hint: 'Exemple illustratif : estimation projet' },
  { id: 'b2b', label: 'B2B', hint: 'Exemple illustratif : tarification par volume' },
  { id: 'b2c', label: 'B2C', hint: 'Exemple illustratif : prestation & mensualités' },
  { id: 'services', label: 'Services', hint: 'Exemple illustratif : estimation intervention' },
];

function eur(n: number) { return `${Math.round(n).toLocaleString('fr-FR')} €`; }

export default function SimulationDemo() {
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<Mode>('energie');
  // energie
  const [kwh, setKwh] = useState(4500);
  const [kwc, setKwc] = useState(6);
  // b2b
  const [users, setUsers] = useState(12);
  const [months, setMonths] = useState(12);
  const [discount, setDiscount] = useState(10);
  // b2c
  const [price, setPrice] = useState(3200);
  const [options, setOptions] = useState(2);
  const [split, setSplit] = useState(24);
  // services
  const [qty, setQty] = useState(120);
  const [unit, setUnit] = useState(45);
  const [hours, setHours] = useState(8);

  const result = useMemo(() => {
    if (mode === 'energie') {
      const prod = kwc * 1350;
      const savings = Math.min(prod, kwh) * 0.22;
      const budget = kwc * 2100;
      return {
        rows: [
          ['Production estimée', `${Math.round(prod).toLocaleString('fr-FR')} kWh/an`],
          ['Économie estimative', `${eur(savings)} / an`],
          ['Budget indicatif', eur(budget)],
        ],
        note: 'Simulation pédagogique, non contractuelle. Résultats à confirmer selon étude réelle.',
      };
    }
    if (mode === 'b2b') {
      const base = users * 69 * months;
      const rem = base * (discount / 100);
      const total = base - rem;
      return {
        rows: [
          ['Coût brut', eur(base)],
          ['Remise commerciale', `- ${eur(rem)}`],
          ['Total estimatif', eur(total)],
        ],
        note: 'Exemple de configurateur B2B. Les règles tarifaires sont personnalisables dans la plateforme.',
      };
    }
    if (mode === 'b2c') {
      const total = price + options * 250;
      const monthly = total / Math.max(1, split);
      return {
        rows: [
          ['Total prestation', eur(total)],
          ['Mensualité indicative', `${eur(monthly)} / mois`],
          ['Durée', `${split} mois`],
        ],
        note: 'Mensualité indicative hors financement réel. Exemple de simulation commerciale instantanée.',
      };
    }
    const total = qty * unit + hours * 65;
    return {
      rows: [
        ['Main d’œuvre estimée', eur(hours * 65)],
        ['Matériel / volume', eur(qty * unit)],
        ['Estimation finale', eur(total)],
      ],
      note: 'Exemple de calcul de prestation. Les formules s’adaptent à votre activité.',
    };
  }, [mode, kwh, kwc, users, months, discount, price, options, split, qty, unit, hours]);

  const inputCls = 'w-full rounded-xl border border-white/10 bg-[#050811] px-3 py-2 text-sm font-semibold text-white focus:border-[#00E5FF]/60 focus:outline-none focus:ring-2 focus:ring-[#00E5FF]/20';

  return (
    <section id="simulation" className="scroll-mt-24 border-t border-white/[0.06] py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="Simulation en direct"
          title="Votre commercial réalise sa simulation directement devant son client. En quelques instants."
          subtitle="Renseignez le besoin, sélectionnez l’offre, obtenez un résultat immédiat et poursuivez le parcours commercial sans changer d’outil. Démonstration interactive illustrative."
        />

        <div className="mt-10 grid gap-4 md:grid-cols-4">
          {[{ i: SlidersHorizontal, t: '1. Renseigner le besoin' }, { i: Calculator, t: '2. Sélectionner l’offre' }, { i: CheckCircle2, t: '3. Calcul immédiat' }, { i: FileText, t: '4. Proposer / devis' }].map((s, idx) => {
            const I = s.i;
            return (
              <div key={s.t} data-reveal className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
                <div className="flex items-center gap-2 text-[#7DD3FC]"><I className="h-4 w-4" /><span className="text-xs font-bold uppercase tracking-wider">Étape {idx + 1}</span></div>
                <p className="mt-2 text-sm font-semibold text-white">{s.t.replace(/^\d\.\s/, '')}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
          <SpotlightCard className="rounded-[28px] border border-white/[0.08] bg-[#0A1020]/80 p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#7DD3FC]">Tester une simulation en direct</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {MODES.map((m) => (
                <button key={m.id} type="button" onClick={() => setMode(m.id)} className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${mode === m.id ? 'bg-[#00E5FF]/15 text-[#7DD3FC] border border-[#00E5FF]/30' : 'border border-white/10 text-slate-300 hover:bg-white/[0.04]'}`}>
                  {m.label}
                </button>
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-400">{MODES.find((m) => m.id === mode)?.hint}</p>

            <div className="mt-5 space-y-4">
              {mode === 'energie' && (
                <>
                  <label className="block"><span className="mb-1 block text-xs text-slate-400">Consommation annuelle (kWh)</span><input className={inputCls} type="number" value={kwh} onChange={(e) => setKwh(Number(e.target.value || 0))} /></label>
                  <label className="block"><span className="mb-1 block text-xs text-slate-400">Puissance (kWc)</span><input className={inputCls} type="number" value={kwc} onChange={(e) => setKwc(Number(e.target.value || 0))} /></label>
                </>
              )}
              {mode === 'b2b' && (
                <>
                  <label className="block"><span className="mb-1 block text-xs text-slate-400">Nombre d’utilisateurs / sièges</span><input className={inputCls} type="number" value={users} onChange={(e) => setUsers(Number(e.target.value || 0))} /></label>
                  <label className="block"><span className="mb-1 block text-xs text-slate-400">Durée (mois)</span><input className={inputCls} type="number" value={months} onChange={(e) => setMonths(Number(e.target.value || 0))} /></label>
                  <label className="block"><span className="mb-1 block text-xs text-slate-400">Remise (%)</span><input className={inputCls} type="number" value={discount} onChange={(e) => setDiscount(Number(e.target.value || 0))} /></label>
                </>
              )}
              {mode === 'b2c' && (
                <>
                  <label className="block"><span className="mb-1 block text-xs text-slate-400">Prix de base (€)</span><input className={inputCls} type="number" value={price} onChange={(e) => setPrice(Number(e.target.value || 0))} /></label>
                  <label className="block"><span className="mb-1 block text-xs text-slate-400">Options</span><input className={inputCls} type="number" value={options} onChange={(e) => setOptions(Number(e.target.value || 0))} /></label>
                  <label className="block"><span className="mb-1 block text-xs text-slate-400">Mensualités (mois)</span><input className={inputCls} type="number" value={split} onChange={(e) => setSplit(Number(e.target.value || 1))} /></label>
                </>
              )}
              {mode === 'services' && (
                <>
                  <label className="block"><span className="mb-1 block text-xs text-slate-400">Quantité / surface</span><input className={inputCls} type="number" value={qty} onChange={(e) => setQty(Number(e.target.value || 0))} /></label>
                  <label className="block"><span className="mb-1 block text-xs text-slate-400">Prix unitaire (€)</span><input className={inputCls} type="number" value={unit} onChange={(e) => setUnit(Number(e.target.value || 0))} /></label>
                  <label className="block"><span className="mb-1 block text-xs text-slate-400">Heures d’intervention</span><input className={inputCls} type="number" value={hours} onChange={(e) => setHours(Number(e.target.value || 0))} /></label>
                </>
              )}
            </div>
          </SpotlightCard>

          <SpotlightCard className="rounded-[28px] border border-[#00E5FF]/15 bg-[#0A1020]/80 p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#7DD3FC]">Résultat instantané</p>
            <motion.div key={mode + JSON.stringify(result.rows)} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 space-y-3">
              {result.rows.map(([k, v]) => (
                <div key={k} className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
                  <span className="text-sm text-slate-400">{k}</span>
                  <span className="text-sm font-bold text-white">{v}</span>
                </div>
              ))}
            </motion.div>
            <div className="mt-5 rounded-xl border border-[#008CFF]/15 bg-[#008CFF]/[0.06] p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#7DD3FC]">Démonstration</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-300">{result.note}</p>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <a href="#demo" onClick={(e) => { e.preventDefault(); document.getElementById('demo')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); }} className="rounded-xl bg-gradient-to-r from-[#008CFF] to-[#00E5FF] px-4 py-2.5 text-sm font-bold text-[#031018]">Voir la démo complète</a>
              <a href="#tarifs" onClick={(e) => { e.preventDefault(); document.getElementById('tarifs')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); }} className="rounded-xl border border-white/15 bg-white/[0.03] px-4 py-2.5 text-sm font-semibold text-white">Calculer mon abonnement</a>
            </div>
          </SpotlightCard>
        </div>
      </div>
    </section>
  );
}
