import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Check } from 'lucide-react';
import { SEAT_MAX, SEAT_MIN, SEAT_PRICE, clampSeats, formatEur } from './constants';
import { SectionHeading, SpotlightCard } from './ui';

export default function PricingCalculator({ seats, setSeats, onSignup }: { seats: number; setSeats: (n: number) => void; onSignup: () => void }) {
  const reduce = useReducedMotion();
  const total = seats * SEAT_PRICE;
  const annual = total * 12;
  const totalRef = useRef<HTMLSpanElement>(null);
  const seatsRef = useRef<HTMLSpanElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduce) return;
    const ctx = gsap.context(() => {
      if (totalRef.current) {
        const obj = { v: Number(totalRef.current.dataset.v || 0) };
        gsap.to(obj, { v: total, duration: 0.45, ease: 'power2.out', onUpdate: () => { if (totalRef.current) totalRef.current.textContent = formatEur(Math.round(obj.v)); } });
        totalRef.current.dataset.v = String(total);
      }
      if (seatsRef.current) {
        const obj = { v: Number(seatsRef.current.dataset.v || 0) };
        gsap.to(obj, { v: seats, duration: 0.35, ease: 'power2.out', onUpdate: () => { if (seatsRef.current) seatsRef.current.textContent = String(Math.round(obj.v)); } });
        seatsRef.current.dataset.v = String(seats);
      }
      if (glowRef.current) gsap.to(glowRef.current, { opacity: 0.18 + (seats / SEAT_MAX) * 0.22, duration: 0.4, ease: 'power2.out' });
    });
    return () => ctx.revert();
  }, [seats, total, reduce]);

  const groups = [
    { t: 'Équipes, encadrement & performance terrain', i: ['Gestion des commerciaux et responsables', 'Suivi terrain, secteurs et activités', 'Statistiques générales et tableaux de bord'] },
    { t: 'Cycle commercial & suivi client', i: ['Prospects, rendez-vous, devis et ventes', 'Simulations commerciales en direct', 'CRM complet avec historique client'] },
    { t: 'Catalogue, rentabilité & règles métier', i: ['Gestion des tarifs, produits et prestations', 'Gestion des marges et règles commerciales', 'Paramétrage adapté à votre activité'] },
    { t: 'Mobilité, administration & support', i: ['Interface mobile et usage terrain', 'Export PDF professionnel', 'Gestion des accès, permissions et support'] },
  ];

  return (
    <section id="tarifs" className="scroll-mt-24 border-t border-white/[0.06] py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading eyebrow="Tarification par siège" title="Un prix simple. Une puissance totale." subtitle="69 € par siège / mois. Ajustez le nombre de commerciaux, visualisez le total mensuel et annuel indicatif, sans changer d’offre." />
        <div className="relative mt-12">
          <div ref={glowRef} aria-hidden className="pointer-events-none absolute -inset-8 rounded-[48px] bg-[radial-gradient(ellipse_at_top,rgba(0,140,255,0.28),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(0,229,255,0.14),transparent_45%)] blur-2xl" style={{ opacity: 0.2 }} />
          <div className="relative grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
            <motion.div initial={reduce ? false : { opacity: 0, y: 24 }} whileInView={reduce ? undefined : { opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}>
              <div className="rounded-[30px] p-px bg-gradient-to-br from-[#008CFF]/50 via-white/10 to-[#00E5FF]/30 shadow-[0_30px_120px_-45px_rgba(0,140,255,0.6)]">
                <SpotlightCard className="rounded-[29px] bg-[#0A1020]/95 p-6 backdrop-blur-xl sm:p-8">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#7DD3FC]">Calculateur dynamique</p>
                      <h3 className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl">69 € / siège / mois, <span className="bg-gradient-to-r from-[#00E5FF] to-[#008CFF] bg-clip-text text-transparent">en temps réel</span>.</h3>
                    </div>
                    <span className="hidden h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-[#008CFF] to-[#00E5FF] p-px shadow-[0_0_30px_rgba(0,229,255,0.25)] sm:grid"><span className="grid h-full w-full place-items-center rounded-[15px] bg-[#050811] text-lg font-black text-white">M</span></span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-400">Ajustez le nombre de sièges. Le total se met à jour instantanément. Même offre complète, sans palier fixe ni remise inventée.</p>
                  <div className="mt-7 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
                    <div className="flex flex-wrap items-end gap-4">
                      <div className="min-w-[220px] flex-1">
                        <label htmlFor="seats-range" className="block text-xs font-bold uppercase tracking-wider text-slate-500">Nombre de sièges</label>
                        <div className="relative mt-3">
                          <input id="seats-range" type="range" min={SEAT_MIN} max={SEAT_MAX} value={seats} onChange={(e) => setSeats(clampSeats(Number(e.target.value)))} className="h-2 w-full cursor-pointer appearance-none rounded-full bg-white/10 accent-[#00E5FF]" aria-describedby="seats-hint" />
                          <div aria-hidden className="pointer-events-none absolute -top-1 h-4 rounded-full bg-[#00E5FF]/25 blur-md" style={{ left: `calc(${((seats - SEAT_MIN) / (SEAT_MAX - SEAT_MIN)) * 100}% - 8px)`, width: 16 }} />
                        </div>
                        <div id="seats-hint" className="mt-2 flex justify-between text-[10px] font-semibold text-slate-600"><span>{SEAT_MIN}</span><span>{SEAT_MAX}</span></div>
                      </div>
                      <div className="w-28">
                        <label htmlFor="seats-input" className="block text-xs font-bold uppercase tracking-wider text-slate-500">Sièges</label>
                        <input id="seats-input" type="number" min={SEAT_MIN} max={SEAT_MAX} step={1} value={seats} onChange={(e) => setSeats(clampSeats(Number(e.target.value)))} className="mt-2 w-full rounded-xl border border-white/10 bg-[#050811] px-3 py-2.5 text-lg font-black tabular-nums text-white focus:border-[#00E5FF]/60 focus:outline-none focus:ring-2 focus:ring-[#00E5FF]/20" />
                      </div>
                    </div>
                  </div>
                  <div className="mt-5 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4"><p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Tarif unitaire</p><p className="mt-2 text-2xl font-black text-white">69 €</p><p className="text-xs text-slate-400">/ siège / mois</p></div>
                    <div className="rounded-2xl border border-[#00E5FF]/15 bg-[#00E5FF]/[0.06] p-4"><p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total mensuel</p><p className="mt-2 text-2xl font-black text-[#7DD3FC]"><span ref={totalRef} data-v={total}>{formatEur(total)}</span></p><p className="text-xs text-slate-400"><span ref={seatsRef} data-v={seats}>{seats}</span> × 69 €</p></div>
                    <div className="rounded-2xl border border-[#008CFF]/20 bg-[#008CFF]/[0.08] p-4"><p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Annuel indicatif</p><p className="mt-2 text-2xl font-black text-white">{formatEur(annual)}</p><p className="text-xs text-slate-400">12 mois</p></div>
                  </div>
                  <div className="mt-4 overflow-hidden rounded-2xl border border-white/[0.07]">
                    <table className="w-full text-sm">
                      <thead><tr className="bg-white/[0.03] text-left text-xs text-slate-500"><th className="px-4 py-2">Sièges</th><th className="px-4 py-2">Prix mensuel HT</th></tr></thead>
                      <tbody>
                        {[1,2,5,10].map((n) => (
                          <tr key={n} className="border-t border-white/[0.06]"><td className="px-4 py-2 text-slate-300">{n}</td><td className="px-4 py-2 font-semibold text-white">{formatEur(n * SEAT_PRICE)}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <motion.button type="button" onClick={onSignup} whileHover={reduce ? undefined : { scale: 1.01 }} whileTap={reduce ? undefined : { scale: 0.995 }} className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#008CFF] to-[#00E5FF] px-5 py-4 text-sm font-bold text-[#031018] shadow-[0_14px_40px_-12px_rgba(0,229,255,0.55)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF]/60">
                    Configurer mon équipe de {seats} personne{seats > 1 ? 's' : ''} — {formatEur(total)}/mois <ArrowRight className="h-4 w-4" aria-hidden />
                  </motion.button>
                  <p className="mt-3 text-center text-xs text-slate-500">Minimum {SEAT_MIN} siège · Maximum {SEAT_MAX} · Nombres entiers uniquement · Sans remise inventée</p>
                </SpotlightCard>
              </div>
            </motion.div>
            <motion.div initial={reduce ? false : { opacity: 0, y: 24 }} whileInView={reduce ? undefined : { opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}>
              <SpotlightCard className="h-full rounded-[30px] border border-white/[0.08] bg-[#0A1020]/80 p-6 backdrop-blur-xl sm:p-8">
                <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#7DD3FC]">Offre tout-en-un</p>
                <h3 className="mt-2 text-xl font-black text-white sm:text-2xl">Tout ce qu’il faut pour vendre, piloter et encadrer.</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">Gain de temps, suivi précis sur le terrain, maîtrise des marges, des équipements et des aides, visibilité immédiate et évolutivité sans changer d’offre.</p>
                <div className="mt-6 space-y-4">{groups.map((g) => (
                  <div key={g.t} className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
                    <p className="text-sm font-bold text-white">{g.t}</p>
                    <ul className="mt-2 space-y-1.5">{g.i.map((it) => <li key={it} className="flex items-start gap-2 text-sm text-slate-300"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#00E5FF]" aria-hidden /><span>{it}</span></li>)}</ul>
                  </div>
                ))}</div>
              </SpotlightCard>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
