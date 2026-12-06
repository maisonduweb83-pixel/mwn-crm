import { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Building2, DoorOpen, Hammer, ShoppingBag, Store, Wrench, ArrowRight } from 'lucide-react';
import { SectionHeading, SpotlightCard } from './ui';

const SECTORS = [
  {
    id: 'p2p',
    icon: DoorOpen,
    title: 'Porte-à-porte',
    text: 'Gestion des prospects sur le terrain, qualification immédiate, simulation devant le client, prise de rendez-vous et transformation en vente.',
    points: ['Fiche prospect terrain', 'Simulation en direct', 'Prise de RDV', 'Suivi des ventes'],
  },
  {
    id: 'b2b',
    icon: Building2,
    title: 'B2B',
    text: 'Prospection d’entreprises, suivi des contacts professionnels, gestion des opportunités, préparation des rendez-vous, simulations tarifaires et propositions commerciales.',
    points: ['Pipeline opportunités', 'Contacts professionnels', 'Propositions commerciales', 'Suivi des comptes'],
  },
  {
    id: 'b2c',
    icon: ShoppingBag,
    title: 'B2C',
    text: 'Gestion des particuliers, découverte des besoins, présentation des offres, simulations immédiates, devis et suivi des ventes.',
    points: ['Qualification besoin', 'Offre personnalisée', 'Devis rapide', 'Suivi client'],
  },
  {
    id: 'stand',
    icon: Store,
    title: 'Stand & animation commerciale',
    text: 'Capture de prospects, qualification rapide, simulations sur place, prise de coordonnées et suivi des opportunités.',
    points: ['Capture rapide', 'Qualification sur place', 'Simulation instantanée', 'Relance opportunités'],
  },
  {
    id: 'services',
    icon: Wrench,
    title: 'Services & prestations',
    text: 'Estimation de prestations, calcul des tarifs, présentation des offres et transformation des demandes en devis.',
    points: ['Estimation tarifaire', 'Options de prestation', 'Devis', 'Suivi des demandes'],
  },
  {
    id: 'batiment',
    icon: Hammer,
    title: 'Bâtiment & énergie',
    text: 'Simulations de projets, estimations énergétiques, propositions de solutions, devis et suivi des installations.',
    points: ['Simulation projet', 'Estimation énergétique', 'Proposition solution', 'Suivi dossier'],
  },
];

export default function SectorsSection() {
  const [active, setActive] = useState(SECTORS[0].id);
  const reduce = useReducedMotion();
  const current = SECTORS.find((s) => s.id === active) ?? SECTORS[0];
  const Icon = current.icon;

  return (
    <section id="secteurs" className="scroll-mt-24 border-t border-white/[0.06] py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="Multisectoriel"
          title="Une plateforme pensée pour toutes les méthodes de vente"
          subtitle="Porte-à-porte, B2B, B2C, stand, services, bâtiment, énergie et bien d’autres : une même base, configurable selon votre activité."
        />
        <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_1fr]">
          <div className="grid gap-3 sm:grid-cols-2">
            {SECTORS.map((s) => {
              const SIcon = s.icon;
              const on = s.id === active;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActive(s.id)}
                  className={`rounded-2xl border p-4 text-left transition ${on ? 'border-[#00E5FF]/30 bg-[#00E5FF]/[0.06]' : 'border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.04]'}`}
                >
                  <div className="flex items-center gap-3">
                    <span className={`grid h-10 w-10 place-items-center rounded-xl ${on ? 'bg-[#008CFF]/20 text-[#7DD3FC]' : 'bg-white/[0.05] text-slate-400'}`}><SIcon className="h-5 w-5" aria-hidden /></span>
                    <span className="text-sm font-bold text-white">{s.title}</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-400">{s.text}</p>
                </button>
              );
            })}
          </div>
          <div className="lg:sticky lg:top-24 lg:self-start">
            <SpotlightCard className="rounded-[28px] border border-white/[0.08] bg-[#0A1020]/80 p-6 backdrop-blur-xl">
              <AnimatePresence mode="wait">
                <motion.div key={current.id} initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? { opacity: 1 } : { opacity: 0, y: -10 }} transition={{ duration: 0.25 }}>
                  <div className="flex items-center gap-3">
                    <span className="grid h-12 w-12 place-items-center rounded-xl bg-[#008CFF]/15 text-[#7DD3FC]"><Icon className="h-6 w-6" aria-hidden /></span>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#7DD3FC]">Cas d’usage</p>
                      <h3 className="text-xl font-black text-white">{current.title}</h3>
                    </div>
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-slate-300">{current.text}</p>
                  <ul className="mt-5 space-y-2">
                    {current.points.map((p) => (
                      <li key={p} className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-sm text-slate-200">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#00E5FF]" /> {p}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-5 rounded-xl border border-[#008CFF]/15 bg-[#008CFF]/[0.06] p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#7DD3FC]">Même application, configuration adaptée</p>
                    <p className="mt-1 text-sm text-slate-300">Les modules, champs, simulations et parcours sont configurables selon votre métier, sans dupliquer la plateforme.</p>
                  </div>
                  <a href="#demo" onClick={(e) => { e.preventDefault(); document.getElementById('demo')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); }} className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#7DD3FC] hover:text-white">
                    Découvrir la démo <ArrowRight className="h-4 w-4" />
                  </a>
                </motion.div>
              </AnimatePresence>
            </SpotlightCard>
          </div>
        </div>
      </div>
    </section>
  );
}
