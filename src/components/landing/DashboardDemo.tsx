import { SectionHeading } from './ui';
import { Funnel, GoalGauge, LiveUsers, PerformanceWidget, Revenue } from '../widgets/commercial';

export default function DashboardDemo() {
  return (
    <section id="pilotage" className="scroll-mt-24 border-t border-white/[0.06] py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="Démonstration du pilotage"
          title="Visualisez votre activité et pilotez vos performances"
          subtitle="Exemple illustratif d’un tableau de bord multisectoriel : chiffre d’affaires, pipeline, objectifs et activité commerciale. Les données ci-dessous sont fictives et servent uniquement à la démonstration."
        />

        <div className="mt-10 grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
          <Revenue
            title="Chiffre d’affaires / Activité"
            total={36500}
            delta={12}
            labels={['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin']}
            values={[18500, 22400, 26800, 24100, 31200, 36500]}
            valuePrefix=""
            valueSuffix=" €"
          />
          <LiveUsers
            title="Commerciaux actifs"
            value={8}
            label="commerciaux actifs sur la période (démo)"
            history={[5, 6, 6, 7, 7, 8, 8, 7, 8, 8, 9, 8, 8, 8]}
          />
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
          <Funnel
            title="Conversion commerciale"
            steps={[
              { name: 'Prospects générés', value: 120 },
              { name: 'Rendez-vous obtenus', value: 64 },
              { name: 'Devis / négociation', value: 32 },
              { name: 'Ventes signées', value: 18 },
            ]}
          />
          <GoalGauge
            title="Objectif mensuel"
            current={73}
            targetLabel="50 000 €"
            currentLabel="36 500 € réalisés (démo)"
          />
          <PerformanceWidget
            title="Simulateur & performance"
            simulations={48}
            conversion={15}
            avgValue={8500}
          />
        </div>

        <p className="mt-4 text-xs text-slate-500">
          Données fictives à titre illustratif uniquement. Dans l’espace privé, les indicateurs sont calculés à partir de vos données réelles.
        </p>
      </div>
    </section>
  );
}
