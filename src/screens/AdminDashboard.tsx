import { useEffect, useState } from 'react';
import {
  BarChart3,
  Building2,
  CreditCard,
  Download,
  Euro,
  FileText,
  KeyRound,
  LayoutDashboard,
  Map,
  MapPin,
  Package,
  ScrollText,
  ShieldCheck,
  Trash2,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import { isSupabaseConfigured, testSupabaseConnection, type SupabaseHealth } from '../lib/supabase';
import { useBranding } from '../state/BrandingContext';
import { exporterDonneesUtilisateur, supprimerDonneesUtilisateur } from '../lib/rgpd';
import UsersManager from './admin/UsersManager';
import CommerciauxManager from './admin/CommerciauxManager';
import ZonesManager from './admin/ZonesManager';
import EquipementsManager from './admin/EquipementsManager';
import AidesManager from './admin/AidesManager';
import CarteProspects from './admin/CarteProspects';
import AuditLogViewer from './admin/AuditLogViewer';
import EntrepriseSettings from './admin/EntrepriseSettings';
import BillingManager from './admin/BillingManager';
import LicencesManager from './admin/LicencesManager';
import ProspectionStats from './admin/ProspectionStats';
import TarifsManager from './admin/TarifsManager';
import { Badge, Button, Card, PageHeader, ProgressBar, StatCard } from '../components/ui';

type TabId = 'dashboard' | 'users' | 'commerciaux' | 'licences' | 'zones' | 'catalogue' | 'tarifs' | 'aides' | 'carte' | 'audit' | 'entreprise' | 'facturation' | 'prospection';

const TABS: Array<{ id: TabId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
  { id: 'users', label: 'Utilisateurs', icon: Users },
  { id: 'commerciaux', label: 'Commerciaux', icon: Users },
  { id: 'licences', label: 'Licences', icon: KeyRound },
  { id: 'zones', label: 'Zones', icon: MapPin },
  { id: 'catalogue', label: 'Catalogue', icon: Package },
  { id: 'tarifs', label: 'Tarifs', icon: Euro },
  { id: 'aides', label: 'Aides', icon: Euro },
  { id: 'carte', label: 'Carte', icon: Map },
  { id: 'audit', label: 'Audit', icon: ScrollText },
  { id: 'entreprise', label: 'Entreprise', icon: Building2 },
  { id: 'facturation', label: 'Facturation', icon: CreditCard },
  { id: 'prospection', label: 'Prospection', icon: MapPin },
];

export default function AdminDashboard() {
  const { prospects, simulations, user } = useApp();
  const { branding } = useBranding();
  const [health, setHealth] = useState<SupabaseHealth | null>(null);
  const [testing, setTesting] = useState(false);
  const [tab, setTab] = useState<TabId>('dashboard');

  const runHealth = async () => {
    setTesting(true);
    const h = await testSupabaseConnection();
    setHealth(h);
    setTesting(false);
  };

  useEffect(() => { void runHealth(); }, []);

  const ventes = prospects.filter((p) => p.statut === 'signe');
  const simulationsTerminees = simulations.filter((s) => s.statut !== 'en-cours');
  const devis = prospects.filter((p) => p.statut === 'devis-envoye' || p.statut === 'negociation');
  const rendezVous = prospects.filter((p) => p.statut === 'rendez-vous');
  const prospectsActifs = prospects.filter((p) => p.statut !== 'signe' && p.statut !== 'perdu');

  const ca = ventes.reduce((acc, p) => {
    const sim = simulations.find((s) => s.id === p.simulationId);
    const investissement = sim?.resultats?.[0]?.coutInstallationEuros ?? sim?.resultats?.[0]?.investissement ?? 0;
    return acc + (investissement ?? 0);
  }, 0);

  const tauxTransformation = simulationsTerminees.length > 0 ? Math.round((ventes.length / simulationsTerminees.length) * 100) : 0;

  return (
    <div className="min-h-full pb-16">
      <PageHeader
        eyebrow={branding.nomCommercial}
        title="Espace direction"
        subtitle={`Connecté en tant que ${user.prenom} ${user.nom} · Pilotage, équipe, catalogue et facturation.`}
        icon={ShieldCheck}
        actions={<Badge tone={isSupabaseConfigured ? 'green' : 'amber'}>{isSupabaseConfigured ? 'Cloud Supabase' : 'Mode local'}</Badge>}
      />

      <div className="mx-auto max-w-6xl px-5 pt-5">
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Sections administration">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                  active
                    ? 'border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#F0D98A]'
                    : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <main className="mx-auto max-w-6xl px-5 pt-5">
        {tab === 'users' && <UsersManager />}
        {tab === 'commerciaux' && <CommerciauxManager />}
        {tab === 'licences' && <LicencesManager />}
        {tab === 'zones' && <ZonesManager />}
        {tab === 'catalogue' && <EquipementsManager />}
        {tab === 'tarifs' && <TarifsManager />}
        {tab === 'aides' && <AidesManager />}
        {tab === 'carte' && <CarteProspects />}
        {tab === 'audit' && <AuditLogViewer />}
        {tab === 'entreprise' && <EntrepriseSettings />}
        {tab === 'facturation' && <BillingManager />}
        {tab === 'prospection' && <ProspectionStats />}

        {tab === 'dashboard' && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
              <StatCard label="Commerciaux" value={3} hint="Indicatif" icon={Users} tone="blue" />
              <StatCard label="Prospects" value={prospects.length} icon={Users} tone="blue" />
              <StatCard label="Simulations" value={simulations.length} icon={FileText} tone="gold" />
              <StatCard label="Rendez-vous" value={rendezVous.length} icon={MapPin} tone="amber" />
              <StatCard label="Devis" value={devis.length} icon={FileText} tone="neutral" />
              <StatCard label="Ventes" value={ventes.length} icon={BarChart3} tone="green" />
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Chiffre d’affaires</p>
                <p className="mt-2 text-3xl font-black tabular-nums text-white">{ca.toLocaleString('fr-FR')} €</p>
                <p className="mt-1 text-xs text-slate-500">Calculé depuis les ventes signées (indicatif).</p>
              </Card>
              <Card className="p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Taux de transformation</p>
                <p className="mt-2 text-3xl font-black tabular-nums text-white">{tauxTransformation} %</p>
                <ProgressBar value={tauxTransformation} className="mt-3" />
                <p className="mt-2 text-xs text-slate-500">Ventes / simulations terminées.</p>
              </Card>
              <Card className="p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Activité en cours</p>
                <p className="mt-2 text-3xl font-black tabular-nums text-white">{prospectsActifs.length}</p>
                <p className="mt-1 text-xs text-slate-500">Prospects actifs · {simulationsTerminees.length} simulations terminées.</p>
              </Card>
            </div>

            <Card className="p-5">
              <p className="text-base font-bold text-white">Connexion backend</p>
              <p className="mt-1 text-sm text-slate-400">
                Mode : <span className="font-semibold text-slate-200">{isSupabaseConfigured ? 'Cloud (Supabase)' : 'Local (localStorage)'}</span>
              </p>
              {health && (
                <div className={`mt-3 inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold ${health.ok ? 'border-emerald-400/20 bg-emerald-500/10 text-emerald-300' : 'border-red-400/20 bg-red-500/10 text-red-300'}`}>
                  {health.ok ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
                  {health.message}{health.latencyMs != null ? ` (${health.latencyMs} ms)` : ''}
                </div>
              )}
              <div className="mt-3">
                <Button variant="secondary" onClick={runHealth} disabled={testing}>{testing ? 'Test en cours…' : 'Tester la connexion'}</Button>
              </div>
            </Card>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card className="p-5">
                <p className="text-base font-bold text-white">Configuration réelle requise</p>
                <p className="mt-1 text-sm text-slate-400">Pour un fonctionnement 100 % réel, configurez Supabase (auth/données) et Stripe (abonnement). Sans ces clés, les actions cloud/paiement sont bloquées.</p>
                <div className="mt-3 space-y-2 text-xs text-slate-400">
                  <p><span className="font-semibold text-slate-200">Supabase :</span> VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY</p>
                  <p><span className="font-semibold text-slate-200">Stripe :</span> VITE_STRIPE_PUBLISHABLE_KEY, VITE_STRIPE_CHECKOUT_ENDPOINT</p>
                </div>
              </Card>

              <Card className="p-5">
                <p className="text-base font-bold text-white">Conformité RGPD</p>
                <p className="mt-1 text-sm text-slate-400">Export ou suppression des données personnelles (droit à l’oubli).</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    icon={Download}
                    onClick={() => {
                      const data = exporterDonneesUtilisateur('current');
                      const blob = new Blob([data], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a'); a.href = url; a.download = 'export-donnees.json'; a.click(); URL.revokeObjectURL(url);
                    }}
                  >
                    Exporter mes données
                  </Button>
                  <Button
                    variant="danger"
                    icon={Trash2}
                    onClick={() => {
                      if (confirm('Supprimer définitivement toutes les données locales ?')) {
                        supprimerDonneesUtilisateur();
                        window.location.reload();
                      }
                    }}
                  >
                    Supprimer mes données
                  </Button>
                </div>
              </Card>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
