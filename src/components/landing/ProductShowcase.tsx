import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCENES = [
  { k: '01', t: 'Le problème', d: 'Outils dispersés, informations perdues, suivi terrain difficile à piloter.', panel: 'Avant : dispersion', lines: ['CRM séparé', 'Simulations manuelles', 'Suivi terrain incomplet', 'Marges difficiles à suivre'], accent: 'from-slate-500/20 to-slate-700/10', progress: 20 },
  { k: '02', t: 'La transformation', d: 'Prospects, simulations, devis et équipes se connectent dans une seule plateforme.', panel: 'Transformation : centralisation', lines: ['Prospects connectés', 'Simulations illimitées', 'Devis & ventes liés', 'Données terrain synchronisées'], accent: 'from-[#008CFF]/20 to-[#00E5FF]/10', progress: 40 },
  { k: '03', t: 'La maîtrise', d: 'Tableaux de bord, fiches clients, simulateurs et statistiques deviennent lisibles.', panel: 'Maîtrise : interface unifiée', lines: ['Tableau de bord direction', 'Fiches clients complètes', 'Simulateur énergétique', 'Statistiques terrain'], accent: 'from-[#00E5FF]/20 to-[#008CFF]/10', progress: 60 },
  { k: '04', t: 'La performance', d: 'Les indicateurs évoluent, les équipes avancent, la direction pilote en temps réel.', panel: 'Performance : pilotage live', lines: ['Objectifs suivis', 'Activité commerciale mesurée', 'Indicateurs en temps réel', 'Décisions rapides'], accent: 'from-[#008CFF]/25 to-[#00E5FF]/10', progress: 80 },
  { k: '05', t: 'La liberté', d: 'Tarifs, produits, équipements, marges et règles s’adaptent à votre entreprise.', panel: 'Liberté : vos règles', lines: ['Produits & tarifs modifiables', 'Marges & aides paramétrables', 'Rôles & accès configurables', 'Évolution sans changer d’offre'], accent: 'from-[#D4AF37]/20 to-[#008CFF]/10', progress: 100 },
];

export default function ProductShowcase() {
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !ref.current) return;
    const ctx = gsap.context(() => {
      if (!window.matchMedia('(min-width: 1024px)').matches) return;
      const steps = gsap.utils.toArray<HTMLElement>(ref.current!.querySelectorAll('[data-story-step]'));
      const panels = gsap.utils.toArray<HTMLElement>(ref.current!.querySelectorAll('[data-story-panel]'));
      gsap.set(panels.slice(1), { opacity: 0, y: 24 });
      const tl = gsap.timeline({ scrollTrigger: { trigger: ref.current, start: 'top top+=72', end: `+=${steps.length * 55}%`, pin: true, scrub: 0.8 } });
      steps.forEach((step, i) => {
        const at = i;
        tl.to(step, { opacity: 1, x: 0, duration: 0.4 }, at)
          .to(step.querySelector('[data-story-bar]'), { scaleX: 1, duration: 0.4, transformOrigin: 'left center' }, at);
        if (i > 0) {
          tl.to(steps[i - 1], { opacity: 0.35, duration: 0.3 }, at)
            .to(panels[i - 1], { opacity: 0, y: -20, duration: 0.35 }, at)
            .to(panels[i], { opacity: 1, y: 0, duration: 0.45 }, at + 0.05);
        } else {
          tl.to(panels[0], { opacity: 1, y: 0, duration: 0.3 }, 0);
        }
      });
    }, ref);
    return () => ctx.revert();
  }, []);

  return (
    <section ref={ref} data-no-auto-reveal className="relative border-t border-white/[0.06] py-16 sm:py-20 lg:py-0">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:grid lg:min-h-[88vh] lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-12 lg:py-20">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#7DD3FC]">Expérience immersive</p>
          <h2 className="mt-3 text-balance text-3xl font-black tracking-[-0.03em] text-white sm:text-4xl lg:text-5xl">Du chaos commercial à la maîtrise totale.</h2>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-400 sm:text-base">Le scroll raconte la transformation : dispersion, centralisation, pilotage, performance, puis liberté de personnalisation.</p>
          <div className="mt-8 space-y-3">
            {SCENES.map((s, i) => (
              <div key={s.k} data-story-step className={`relative rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 ${i === 0 ? 'opacity-100' : 'opacity-70 lg:opacity-35'}`}>
                <div data-story-bar className="absolute inset-x-0 top-0 h-px origin-left scale-x-0 bg-gradient-to-r from-[#00E5FF] to-[#008CFF]" />
                <div className="flex items-start gap-3">
                  <span className="text-xs font-black tracking-wider text-[#7DD3FC]">{s.k}</span>
                  <div><p className="text-sm font-bold text-white">{s.t}</p><p className="mt-1 text-sm leading-relaxed text-slate-400">{s.d}</p></div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="relative mt-10 lg:mt-0 lg:h-[520px]">
          {SCENES.map((p, i) => (
            <div key={p.panel} data-story-panel className={`${i === 0 ? '' : 'lg:absolute lg:inset-0'} rounded-[28px] border border-white/[0.08] bg-gradient-to-br ${p.accent} p-6 backdrop-blur-sm lg:p-8`}>
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#7DD3FC]">Scène {i + 1}</p>
              <h3 className="mt-2 text-2xl font-black text-white">{p.panel}</h3>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {p.lines.map((l) => (
                  <div key={l} className="rounded-2xl border border-white/[0.08] bg-[#050811]/45 p-4">
                    <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#00E5FF] shadow-[0_0_12px_rgba(0,229,255,0.8)]" /><p className="text-sm font-semibold text-white">{l}</p></div>
                  </div>
                ))}
              </div>
              <div className="mt-6 rounded-2xl border border-white/[0.07] bg-[#050811]/35 p-4">
                <div className="flex items-center justify-between text-xs text-slate-400"><span>Progression</span><span>{p.progress}%</span></div>
                <div className="mt-2 h-2 rounded-full bg-white/10"><div className="h-2 rounded-full bg-gradient-to-r from-[#008CFF] to-[#00E5FF]" style={{ width: `${p.progress}%` }} /></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
