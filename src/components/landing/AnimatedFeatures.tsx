import { motion, useReducedMotion } from 'motion/react';
import { Boxes, Check, LayoutDashboard, Route, Users } from 'lucide-react';
import { SectionHeading, SpotlightCard } from './ui';

const FEATURES = [
  { icon: Users, title: 'Équipes, encadrement & performance terrain', items: ['Gestion des commerciaux et des responsables', 'Attribution des secteurs et suivi multi-secteurs', 'Portes toquées, statistiques générales, tableaux de bord et objectifs'] },
  { icon: Route, title: 'Cycle commercial & suivi client', items: ['CRM complet, prospects, fiches clients et historique', 'Rendez-vous, relances, devis et gestion des ventes', 'Simulations énergétiques illimitées'] },
  { icon: Boxes, title: 'Catalogue, rentabilité & aides', items: ['Gestion des produits, équipements et fournisseurs', 'Prix d’achat/vente, marges et règles commerciales', 'Gestion des aides et paramétrage des tarifs'] },
  { icon: LayoutDashboard, title: 'Mobilité, administration & support', items: ['Interface mobile, mode hors connexion, synchronisation', 'Génération PDF et paramétrage complet', 'Gestion des accès, permissions et support e-mail'] },
];

export default function AnimatedFeatures() {
  const reduce = useReducedMotion();
  return (
    <section id="plateforme" className="scroll-mt-24 border-t border-white/[0.06] py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading eyebrow="Plateforme tout-en-un" title="Une plateforme, tout votre business" subtitle="Du terrain au bureau, chaque module est connecté pour donner une visibilité immédiate à vos équipes et à la direction." />
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {FEATURES.map((f) => { const Icon = f.icon; return (
            <motion.div key={f.title} data-reveal whileHover={reduce ? undefined : { y: -4 }} className="h-full">
              <SpotlightCard className="h-full rounded-3xl border border-white/[0.08] bg-[#0A1020]/70 p-6">
                <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#008CFF]/10 text-[#7DD3FC]"><Icon className="h-5 w-5" aria-hidden /></span><h3 className="text-base font-bold text-white">{f.title}</h3></div>
                <ul className="mt-4 space-y-2">{f.items.map((it) => <li key={it} className="flex items-start gap-2 text-sm text-slate-300"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#00E5FF]" aria-hidden /><span>{it}</span></li>)}</ul>
              </SpotlightCard>
            </motion.div>
          ); })}
        </div>
      </div>
    </section>
  );
}
