import { Handshake, RefreshCw, ShieldCheck } from 'lucide-react';
import { SectionHeading } from './ui';

export default function Testimonials() {
  const items = [
    { icon: Handshake, t: 'Accompagnement direct', d: 'Paramétrage, prise en main et déploiement avec vous, selon vos besoins réels.' },
    { icon: ShieldCheck, t: 'Sécurité & confidentialité', d: 'Accès par rôles, isolation des données, bonnes pratiques RGPD et hébergement sécurisé à configurer.' },
    { icon: RefreshCw, t: 'Évolutivité continue', d: 'La plateforme évolue avec vos équipes, vos produits, vos tarifs et vos règles commerciales.' },
  ];
  return (
    <section className="border-t border-white/[0.06] py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading eyebrow="Confiance & accompagnement" title="Une base sérieuse, prête pour la production" subtitle="Pas de faux avis, pas de faux logos. Une structure claire pour la confiance, la sécurité et l’accompagnement." />
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {items.map((c) => { const Icon = c.icon; return (
            <div key={c.t} data-reveal className="rounded-3xl border border-white/[0.08] bg-[#0A1020]/70 p-6">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#008CFF]/10 text-[#7DD3FC]"><Icon className="h-5 w-5" aria-hidden /></span>
              <h3 className="mt-4 text-lg font-bold text-white">{c.t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{c.d}</p>
            </div>
          ); })}
        </div>
        <div data-reveal className="mt-4 rounded-3xl border border-dashed border-white/[0.12] bg-white/[0.02] p-6 text-center">
          <p className="text-sm font-semibold text-white">Témoignages clients vérifiables</p>
          <p className="mt-1 text-sm text-slate-400">Espace prêt à accueillir vos futurs avis authentiques (nom, entreprise, rôle, source vérifiable). Aucun faux témoignage, aucune fausse note, aucun faux logo affiché.</p>
        </div>
      </div>
    </section>
  );
}
