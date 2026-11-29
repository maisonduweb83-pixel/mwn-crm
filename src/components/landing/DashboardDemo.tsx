import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useReducedMotion } from 'motion/react';
import { BarChart3, TrendingUp, Users } from 'lucide-react';
import { SectionHeading, Counter } from './ui';

gsap.registerPlugin(ScrollTrigger);

export default function DashboardDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const bars = [38, 52, 46, 68, 60, 84, 72];

  useEffect(() => {
    if (reduce || !ref.current) return;
    const ctx = gsap.context(() => {
      gsap.from('[data-dash-bar]', { scaleY: 0, transformOrigin: 'bottom', duration: 0.8, stagger: 0.06, ease: 'power2.out', scrollTrigger: { trigger: ref.current, start: 'top 75%', once: true } });
      gsap.from('[data-dash-row]', { x: 16, opacity: 0, duration: 0.5, stagger: 0.08, ease: 'power2.out', scrollTrigger: { trigger: ref.current, start: 'top 75%', once: true } });
    }, ref);
    return () => ctx.revert();
  }, [reduce]);

  const kpis = [
    { l: 'Commerciaux actifs', v: 12 }, { l: 'Portes toquées', v: 248 }, { l: 'Prospects générés', v: 86 }, { l: 'Rendez-vous obtenus', v: 34 },
    { l: 'Simulations réalisées', v: 57 }, { l: 'Devis envoyés', v: 29 }, { l: 'Ventes signées', v: 14 },
  ];

  return (
    <section id="pilotage" className="scroll-mt-24 border-t border-white/[0.06] py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading eyebrow="Démonstration du pilotage" title="Un tableau de bord vivant pour piloter la performance" subtitle="Exemple visuel de pilotage : indicateurs de démonstration fictifs, présentés pour illustrer l’interface." />
        <div ref={ref} className="mt-10 grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="rounded-[28px] border border-white/[0.08] bg-[#0A1020]/80 p-5 backdrop-blur-xl sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#7DD3FC]">Direction commerciale</p>
                <p className="mt-1 text-lg font-bold text-white">Vue performance équipe</p>
              </div>
              <span className="rounded-full border border-amber-300/25 bg-amber-300/[0.08] px-2.5 py-1 text-[10px] font-semibold text-amber-200">Données de démonstration</span>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {kpis.slice(0, 4).map((k) => (
                <div key={k.l} data-reveal className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{k.l}</p>
                  <p className="mt-2 text-2xl font-black tabular-nums text-white"><Counter value={k.v} /></p>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
              <div className="flex items-center justify-between"><p className="text-sm font-semibold text-white">Activité hebdomadaire</p><span className="inline-flex items-center gap-1 text-xs text-emerald-300"><TrendingUp className="h-3.5 w-3.5" /> +18%</span></div>
              <div className="mt-4 flex h-36 items-end gap-2 sm:gap-3" aria-hidden>
                {bars.map((b, i) => (
                  <div key={i} className="flex flex-1 flex-col items-center gap-2">
                    <div className="flex h-28 w-full items-end rounded-md bg-white/[0.03] p-1"><div data-dash-bar className="w-full rounded-sm bg-gradient-to-t from-[#008CFF] to-[#00E5FF]" style={{ height: `${b}%` }} /></div>
                    <span className="text-[10px] text-slate-500">{['L', 'M', 'M', 'J', 'V', 'S', 'D'][i]}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="rounded-[28px] border border-white/[0.08] bg-[#0A1020]/80 p-5 backdrop-blur-xl sm:p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-white"><BarChart3 className="h-4 w-4 text-[#7DD3FC]" /> Pipeline commercial</div>
            <div className="mt-4 space-y-3">
              {kpis.slice(3).map((k, i) => (
                <div key={k.l} data-dash-row className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3">
                  <div className="flex items-center justify-between text-sm"><span className="text-slate-300">{k.l}</span><span className="font-bold tabular-nums text-white"><Counter value={k.v} /></span></div>
                  <div className="mt-2 h-1.5 rounded-full bg-white/10"><div className="h-1.5 rounded-full bg-gradient-to-r from-[#008CFF] to-[#00E5FF]" style={{ width: `${[55, 72, 48, 28][i]}%` }} /></div>
                </div>
              ))}
              <div data-dash-row className="rounded-2xl border border-[#00E5FF]/15 bg-[#00E5FF]/[0.05] p-3">
                <div className="flex items-center justify-between text-sm"><span className="text-slate-200">Taux de conversion</span><span className="font-bold tabular-nums text-[#7DD3FC]"><Counter value={24} suffix="%" /></span></div>
                <p className="mt-1 text-[11px] text-slate-500">Indicateur fictif pour démonstration visuelle.</p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3 text-xs text-slate-400"><Users className="h-4 w-4 text-[#7DD3FC]" /> Données fictives — aucune statistique client réelle affichée.</div>
          </div>
        </div>
      </div>
    </section>
  );
}
