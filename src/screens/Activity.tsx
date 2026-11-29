import { BarChart3, FileText, Target, TrendingUp, Users } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { PROSPECT_STATUTS, PROSPECT_STATUT_LABELS, type ProspectStatut } from '../types';
import { Badge, Card, PageHeader, ProgressBar, StatCard } from '../components/ui';

const STATUT_TONE: Record<ProspectStatut, string> = {
  nouveau: 'bg-slate-400',
  'simulation-effectuee': 'bg-[#38BDF8]',
  'a-rappeler': 'bg-amber-400',
  'rendez-vous': 'bg-[#2563EB]',
  'devis-envoye': 'bg-indigo-400',
  negociation: 'bg-[#D4AF37]',
  signe: 'bg-emerald-400',
  perdu: 'bg-red-400',
};

export default function Activity() {
  const { simulations, prospects } = useApp();

  const prospectsActifs = prospects.filter((p) => p.statut !== 'signe' && p.statut !== 'perdu').length;
  const simulationsTerminees = simulations.filter((s) => s.statut !== 'en-cours').length;
  const ventes = prospects.filter((p) => p.statut === 'signe').length;
  const tauxConversion = simulationsTerminees > 0 ? Math.round((ventes / simulationsTerminees) * 100) : 0;

  const parStatut = PROSPECT_STATUTS.map((statut) => ({
    statut,
    label: PROSPECT_STATUT_LABELS[statut],
    count: prospects.filter((p) => p.statut === statut).length,
  }));
  const maxStatut = Math.max(1, ...parStatut.map((s) => s.count));

  const stats = [
    { label: 'Mes prospects', value: prospects.length, icon: Users, tone: 'blue' as const },
    { label: 'Mes simulations', value: simulations.length, icon: FileText, tone: 'gold' as const },
    { label: 'Mes ventes', value: ventes, icon: Target, tone: 'green' as const },
    { label: 'Taux de conversion', value: `${tauxConversion} %`, icon: TrendingUp, tone: 'amber' as const },
  ];

  return (
    <div className="min-h-full pb-16">
      <PageHeader
        eyebrow="Pilotage personnel"
        title="Mon activité"
        subtitle="Vos résultats réels, calculés à partir de vos dossiers et de vos prospects."
        icon={BarChart3}
        actions={<Badge tone="blue">{prospectsActifs} prospect{prospectsActifs > 1 ? 's' : ''} à suivre</Badge>}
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
                <p className="text-base font-bold text-white">Pipeline prospects</p>
                <p className="mt-1 text-xs text-slate-500">Répartition de vos {prospects.length} prospect(s) par statut.</p>
              </div>
              <Badge tone="neutral">Temps réel</Badge>
            </div>
            <div className="mt-5 space-y-3">
              {parStatut.map((s) => (
                <div key={s.statut}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-300">{s.label}</span>
                    <span className="font-bold tabular-nums text-slate-400">{s.count}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className={`h-full rounded-full ${STATUT_TONE[s.statut]} transition-all duration-500`}
                      style={{ width: `${(s.count / maxStatut) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <div className="flex flex-col gap-4">
            <Card className="p-5">
              <p className="text-base font-bold text-white">Progression commerciale</p>
              <p className="mt-1 text-xs text-slate-500">
                {ventes} vente{ventes > 1 ? 's' : ''} signée{ventes > 1 ? 's' : ''} sur {simulationsTerminees} simulation
                {simulationsTerminees > 1 ? 's' : ''} terminée{simulationsTerminees > 1 ? 's' : ''}.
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
                  <p className="text-2xl font-black tabular-nums text-[#7DD3FC]">{prospectsActifs}</p>
                  <p className="mt-1 text-xs font-semibold text-slate-400">Prospects actifs</p>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
                  <p className="text-2xl font-black tabular-nums text-[#F0D98A]">{simulationsTerminees}</p>
                  <p className="mt-1 text-xs font-semibold text-slate-400">Simulations terminées</p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}
