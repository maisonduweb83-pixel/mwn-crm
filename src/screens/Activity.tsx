import { useEffect, useState } from 'react';
import { BarChart3, CalendarClock, FileText, Target, TrendingUp } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { useAuth } from '../state/AuthContext';
import { useBranding } from '../state/BrandingContext';
import { Badge, Card, PageHeader, ProgressBar, StatCard } from '../components/ui';
import { subscribeAppointments } from '../lib/appointments';
import { getActiveAppointments, getConvertedSimulationIds, getValidatedSales } from '../lib/commercialMetrics';
import { subscribeSales } from '../lib/sales';
import type { Appointment, Sale } from '../types';

const VENTE_LABELS: Record<string, string> = {
  acceptee: 'Validé / Accepté',
  refusee: 'Refusé',
  'en-attente': 'En attente',
  'a-recontacter': 'À recontacter',
  non_defini: 'Non défini',
};

const VENTE_COLORS: Record<string, string> = {
  acceptee: 'bg-emerald-400',
  refusee: 'bg-red-400',
  'en-attente': 'bg-sky-400',
  'a-recontacter': 'bg-sky-400',
  non_defini: 'bg-slate-500',
};

export default function Activity() {
  const { simulations } = useApp();
  const { user } = useAuth();
  const { branding } = useBranding();
  const [sales, setSales] = useState<Sale[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const cid = user?.companyId ?? user?.societeId;

  useEffect(() => {
    setSales([]);
    setAppointments([]);
    const unsubscribeSales = subscribeSales(setSales, cid);
    const unsubscribeAppointments = subscribeAppointments(setAppointments, cid);
    return () => {
      unsubscribeSales();
      unsubscribeAppointments();
    };
  }, [cid]);

  const simulationsRealisees = simulations.filter((s) => s.statut !== 'en-cours' || (s.resultats?.length ?? 0) > 0);
  const ventesValidees = getValidatedSales(sales);
  const convertedSimulationIds = getConvertedSimulationIds(simulations, sales);
  const simulationsConverties = simulationsRealisees.filter((s) => convertedSimulationIds.has(s.id)).length;
  const ventesRefusees = simulations.filter((s) => s.statutVente === 'refusee');
  const enAttente = simulations.filter((s) => s.statutVente === 'en-attente' || s.statutVente === 'a-recontacter');
  const tauxConversion = simulationsRealisees.length > 0 ? Math.round((simulationsConverties / simulationsRealisees.length) * 100) : 0;
  const rdvAvenir = getActiveAppointments(appointments).length;

  const parStatut = (['acceptee', 'en-attente', 'a-recontacter', 'refusee', 'non_defini'] as const).map((key) => {
    const count = key === 'acceptee'
      ? convertedSimulationIds.size
      : key === 'non_defini'
        ? simulations.filter((s) => !s.statutVente && !convertedSimulationIds.has(s.id)).length
        : simulations.filter((s) => s.statutVente === key).length;
    return { key, label: VENTE_LABELS[key], count };
  });
  const maxStatut = Math.max(1, ...parStatut.map((s) => s.count));

  const stats = [
    { label: 'Simulations réalisées', value: simulationsRealisees.length, icon: FileText, tone: 'blue' as const },
    { label: 'Ventes validées', value: ventesValidees.length, icon: Target, tone: 'green' as const },
    { label: 'Taux de conversion', value: `${tauxConversion} %`, icon: TrendingUp, tone: 'amber' as const },
    { label: 'Rendez-vous', value: rdvAvenir, icon: CalendarClock, tone: 'gold' as const },
  ];

  return (
    <div className="min-h-full pb-16">
      <PageHeader
        eyebrow="Pilotage personnel"
        title="Mon activité"
        subtitle="Vos résultats réels, calculés à partir de vos simulations réalisées et de vos ventes validées."
        icon={BarChart3}
        logoUrl={branding.logoUrl && branding.logoPosition !== 'none' ? branding.logoUrl : undefined}
        companyName={branding.nomCommercial || undefined}
        actions={<Badge tone="blue">{tauxConversion} % conversion</Badge>}
      />

      <main className="mx-auto max-w-5xl px-5 pt-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map((s) => (
            <StatCard key={s.label} label={s.label} value={s.value} icon={s.icon} tone={s.tone} />
          ))}
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-base font-bold text-white">Suivi des statuts de vente</p>
                <p className="mt-1 text-xs text-slate-500">Répartition de vos {simulations.length} simulation(s) par statut commercial.</p>
              </div>
              <Badge tone="neutral">Temps réel</Badge>
            </div>
            <div className="mt-5 space-y-3">
              {parStatut.map((s) => (
                <div key={s.key}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-300">{s.label}</span>
                    <span className="font-bold tabular-nums text-slate-400">{s.count}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className={`h-full rounded-full ${VENTE_COLORS[s.key]} transition-all duration-500`}
                      style={{ width: `${(s.count / maxStatut) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <div className="flex flex-col gap-4">
            <Card className="p-5">
              <p className="text-base font-bold text-white">Conversion commerciale</p>
              <p className="mt-1 text-xs text-slate-500">
                {simulationsConverties} simulation{simulationsConverties > 1 ? 's' : ''} convertie{simulationsConverties > 1 ? 's' : ''} sur {simulationsRealisees.length} simulation
                {simulationsRealisees.length > 1 ? 's' : ''} réalisée{simulationsRealisees.length > 1 ? 's' : ''}.
              </p>
              <div className="mt-4 flex items-end justify-between">
                <span className="text-3xl font-black tabular-nums text-white">{tauxConversion} %</span>
                <span className="text-xs font-semibold text-slate-500">de conversion</span>
              </div>
              <ProgressBar value={tauxConversion} className="mt-3" />
            </Card>

            <Card className="p-5">
              <p className="text-base font-bold text-white">À suivre</p>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
                  <p className="text-2xl font-black tabular-nums text-[#7DD3FC]">{enAttente.length}</p>
                  <p className="mt-1 text-xs font-semibold text-slate-400">En attente / à recontacter</p>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
                  <p className="text-2xl font-black tabular-nums text-[#7DD3FC]">{ventesRefusees.length}</p>
                  <p className="mt-1 text-xs font-semibold text-slate-400">Refusées</p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
