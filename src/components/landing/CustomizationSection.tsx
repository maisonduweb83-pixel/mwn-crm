import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Boxes, Calculator, Database, Settings2, ShieldCheck, Users } from 'lucide-react';
import { SectionHeading, SpotlightCard } from './ui';

gsap.registerPlugin(ScrollTrigger);

const STEPS = [
  { icon: Boxes, title: 'Modification d’un produit', desc: 'Ajoutez ou modifiez un produit, activez la vente et ajustez ses caractéristiques.', rows: [{ k: 'Produit', v: 'Pompe à chaleur 12 kW' }, { k: 'Statut', v: 'Actif · À vendre' }, { k: 'Prix catalogue', v: '8 900 € HT' }] },
  { icon: Calculator, title: 'Changement d’un tarif', desc: 'Adaptez vos prix d’achat, de vente, TVA et paliers selon votre marché.', rows: [{ k: 'Tarif PV 6 kWc', v: '2 150 €/kWc' }, { k: 'TVA', v: '20 %' }, { k: 'Marge cible', v: '28 %' }] },
  { icon: Settings2, title: 'Ajout d’un équipement', desc: 'Créez un équipement, définissez sa catégorie et ses règles commerciales.', rows: [{ k: 'Équipement', v: 'Ballon thermodynamique' }, { k: 'Catégorie', v: 'Chauffe-eau' }, { k: 'Disponibilité', v: 'Catalogue actif' }] },
  { icon: Database, title: 'Modification d’une marge', desc: 'Pilotez la rentabilité par produit, par offre ou par règle commerciale.', rows: [{ k: 'Marge produit', v: '32 %' }, { k: 'Remise max', v: '8 %' }, { k: 'Seuil alerte', v: '< 20 %' }] },
  { icon: Users, title: 'Personnalisation des utilisateurs', desc: 'Gérez commerciaux, responsables, rôles, permissions et accès.', rows: [{ k: 'Rôle', v: 'Responsable secteur' }, { k: 'Accès', v: 'CRM · Tarifs · Équipe' }, { k: 'Secteur', v: 'Var / Alpes-Maritimes' }] },
  { icon: ShieldCheck, title: 'Adaptation des règles commerciales', desc: 'Configurez aides, conditions, workflows et règles métier sans changer d’outil.', rows: [{ k: 'Aide active', v: 'MaPrimeRénov’' }, { k: 'Règle devis', v: 'Validation responsable' }, { k: 'Workflow', v: 'Prospect → Vente' }] },
];

export default function CustomizationSection() {
  const [active, setActive] = useState(0);
  const reduce = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const stepRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (reduce || !rootRef.current || window.matchMedia('(max-width: 1023px)').matches) return;
    const ctx = gsap.context(() => {
      stepRefs.current.forEach((el, i) => {
        if (!el) return;
        ScrollTrigger.create({
          trigger: el,
          start: 'top 70%',
          end: 'bottom 45%',
          onEnter: () => setActive(i),
          onEnterBack: () => setActive(i),
        });
      });
    }, rootRef);
    return () => ctx.revert();
  }, [reduce]);

  const current = STEPS[active];
  const Icon = current.icon;

  return (
    <section id="personnalisation" ref={rootRef} className="scroll-mt-24 border-t border-white/[0.06] py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading eyebrow="Personnalisation totale" title="Votre entreprise évolue. Votre logiciel aussi." subtitle="Ne vous adaptez plus à un logiciel rigide. Configurez votre propre environnement commercial." />
        <div className="mt-10 grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
          <div className="space-y-3">
            {STEPS.map((s, i) => {
              const SIcon = s.icon;
              const on = i === active;
              return (
                <button key={s.title} ref={(el) => { stepRefs.current[i] = el; }} type="button" onClick={() => setActive(i)} className={`w-full rounded-2xl border p-4 text-left transition-all ${on ? 'border-[#00E5FF]/30 bg-[#00E5FF]/[0.06] shadow-[0_0_0_1px_rgba(0,229,255,0.12)]' : 'border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.04]'}`}>
                  <div className="flex items-start gap-3">
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${on ? 'bg-[#008CFF]/20 text-[#7DD3FC]' : 'bg-white/[0.05] text-slate-400'}`}><SIcon className="h-4 w-4" aria-hidden /></span>
                    <div>
                      <p className="text-sm font-bold text-white"><span className="mr-2 text-[#7DD3FC]">{i + 1}.</span>{s.title}</p>
                      <p className="mt-1 text-sm leading-relaxed text-slate-400">{s.desc}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="lg:sticky lg:top-24 lg:self-start">
            <SpotlightCard className="rounded-[28px] border border-white/[0.08] bg-[#0A1020]/80 p-5 backdrop-blur-xl sm:p-6">
              <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#008CFF]/15 text-[#7DD3FC]"><Icon className="h-5 w-5" aria-hidden /></span>
                  <div><p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#7DD3FC]">Interface de configuration</p><p className="text-sm font-semibold text-white">{current.title}</p></div>
                </div>
                <span className="rounded-full border border-[#00E5FF]/20 bg-[#00E5FF]/[0.06] px-2.5 py-1 text-[10px] font-semibold text-[#7DD3FC]">Aperçu produit</span>
              </div>
              <AnimatePresence mode="wait">
                <motion.div key={active} initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? { opacity: 1 } : { opacity: 0, y: -12 }} transition={{ duration: 0.28 }} className="mt-5 space-y-3">
                  {current.rows.map((r) => (
                    <div key={r.k} className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
                      <span className="text-sm text-slate-400">{r.k}</span>
                      <span className="text-sm font-semibold text-white">{r.v}</span>
                    </div>
                  ))}
                  <div className="rounded-xl border border-[#008CFF]/15 bg-[#008CFF]/[0.06] p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#7DD3FC]">Impact</p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-300">{current.desc}</p>
                  </div>
                </motion.div>
              </AnimatePresence>
            </SpotlightCard>
          </div>
        </div>
      </div>
    </section>
  );
}
