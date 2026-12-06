import { BarChart3, Building2, Route, ShieldCheck } from 'lucide-react';
import { SectionHeading, SpotlightCard } from './ui';

const PILLARS = [
  {
    icon: Route,
    title: 'Du terrain au bureau',
    text: 'Prospection, rendez-vous, simulations, devis et suivi client sont connectés dans un seul flux, sans ressaisie inutile.',
  },
  {
    icon: BarChart3,
    title: 'Pilotage clair',
    text: 'La direction suit l’activité commerciale, les objectifs et la conversion avec des indicateurs lisibles et actionnables.',
  },
  {
    icon: Building2,
    title: 'Personnalisable à votre métier',
    text: 'Tarifs, produits, aides, marges, rôles et règles commerciales s’adaptent à votre organisation B2B/B2C.',
  },
  {
    icon: ShieldCheck,
    title: 'Cadre professionnel',
    text: 'Accès sécurisés, suivi des actions, documents et données centralisés pour une équipe terrain et un encadrement alignés.',
  },
];

export default function ProductShowcase() {
  return (
    <section id="solution" className="scroll-mt-24 border-t border-white/[0.06] py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="Une plateforme pensée pour le terrain"
          title="Tout votre cycle commercial, au même endroit"
          subtitle="Une structure claire pour les équipes porte-à-porte, commerciales et la direction : moins de dispersion, plus de visibilité, plus de maîtrise."
        />

        <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {PILLARS.map((p) => {
            const Icon = p.icon;
            return (
              <SpotlightCard key={p.title} className="h-full rounded-3xl border border-white/[0.08] bg-[#0A1020]/70 p-6">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#008CFF]/10 text-[#7DD3FC]">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <h3 className="mt-4 text-base font-bold text-white">{p.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{p.text}</p>
              </SpotlightCard>
            );
          })}
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          <div className="rounded-3xl border border-white/[0.08] bg-white/[0.02] p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">Avant</p>
            <p className="mt-2 text-lg font-bold text-white">Outils dispersés</p>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">CRM, simulations, devis, suivi terrain et reporting séparés ralentissent l’exécution.</p>
          </div>
          <div className="rounded-3xl border border-[#00E5FF]/15 bg-[#00E5FF]/[0.05] p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#7DD3FC]">Avec MWN</p>
            <p className="mt-2 text-lg font-bold text-white">Un flux centralisé</p>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">Les équipes avancent avec les mêmes données, de la prospection à la signature et au pilotage.</p>
          </div>
          <div className="rounded-3xl border border-white/[0.08] bg-white/[0.02] p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">Résultat</p>
            <p className="mt-2 text-lg font-bold text-white">Plus de visibilité</p>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">La direction pilote l’activité, les commerciaux gagnent du temps, et l’expérience client reste professionnelle.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
