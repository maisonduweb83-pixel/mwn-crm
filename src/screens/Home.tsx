import { ArrowUpRight, BarChart3, FileText, Home as HomeIcon, LogOut, Sparkles, Users } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { useAuth } from '../state/AuthContext';
import { useBranding } from '../state/BrandingContext';
import { Badge, Card, PageHeader, StatCard } from '../components/ui';

export default function Home() {
  const { go, user, simulations, prospects, createSimulation } = useApp();
  const { signOut, user: authUser } = useAuth();
  const { branding } = useBranding();

  const enCours = simulations.filter((s) => s.statut === 'en-cours').length;
  const prospectsActifs = prospects.filter((p) => p.statut !== 'signe' && p.statut !== 'perdu').length;
  const ventes = prospects.filter((p) => p.statut === 'signe').length;

  const start = () => {
    const sim = createSimulation();
    go({ name: 'wizard', simId: sim.id });
  };

  const cases = [
    {
      id: 'new',
      title: 'Nouvelle simulation client',
      sub: 'Créer un dossier',
      icon: HomeIcon,
      primary: true,
      onClick: start,
    },
    {
      id: 'sims',
      title: 'Mes simulations',
      sub: enCours > 0 ? `${enCours} simulation${enCours > 1 ? 's' : ''} en cours` : 'Reprendre un dossier',
      icon: FileText,
      primary: false,
      onClick: () => go({ name: 'simulations' }),
    },
    {
      id: 'prospects',
      title: 'Mes prospects',
      sub: prospectsActifs > 0 ? `${prospectsActifs} prospect${prospectsActifs > 1 ? 's' : ''} à suivre` : 'Suivre mes clients',
      icon: Users,
      primary: false,
      onClick: () => go({ name: 'prospects' }),
    },
    {
      id: 'activity',
      title: 'Mon activité',
      sub: 'Mes résultats',
      icon: BarChart3,
      primary: false,
      onClick: () => go({ name: 'activity' }),
    },
  ];

  return (
    <div className="min-h-full pb-16">
      <PageHeader
        eyebrow={branding.nomCommercial}
        title="Espace commercial"
        subtitle={`Bonjour ${user.prenom} ${user.nom} — retrouvez vos dossiers, vos prospects et vos résultats.`}
        icon={Sparkles}
        actions={
          <Badge tone="gold">
            <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
            Session active
          </Badge>
        }
      />

      <main className="mx-auto max-w-3xl px-5 pt-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label="Simulations" value={simulations.length} icon={FileText} tone="blue" />
          <StatCard label="En cours" value={enCours} icon={Sparkles} tone="gold" />
          <StatCard label="Prospects" value={prospects.length} icon={Users} tone="green" />
          <StatCard label="Ventes" value={ventes} icon={BarChart3} tone="amber" />
        </div>

        <Card className="mt-4 p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-black tracking-tight text-white">Que souhaitez-vous faire ?</h2>
              <p className="mt-1 text-sm text-slate-400">Tout est simple. Un seul bouton suffit.</p>
            </div>
            <Badge tone="blue">4 actions</Badge>
          </div>

          <div className="mdwn-stagger mt-6 grid gap-3 sm:grid-cols-2">
            {cases.map((c) => {
              const Icon = c.icon;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={c.onClick}
                  className={`group relative flex w-full items-center gap-4 overflow-hidden rounded-2xl border p-4 text-left transition duration-200 active:scale-[0.99] ${
                    c.primary
                      ? 'border-[#D4AF37]/40 bg-gradient-to-br from-[#F59E0B]/20 via-[#D4AF37]/10 to-transparent text-white hover:border-[#D4AF37]/70'
                      : 'border-white/10 bg-white/[0.03] text-white hover:border-white/25 hover:bg-white/[0.06]'
                  }`}
                >
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                      c.primary
                        ? 'bg-gradient-to-br from-[#F59E0B] to-[#D4AF37] text-[#0A0B0F]'
                        : 'border border-[#38BDF8]/20 bg-[#2563EB]/10 text-[#7DD3FC]'
                    }`}
                  >
                    <Icon className="h-6 w-6" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-bold leading-tight">{c.title}</span>
                    <span className={`mt-1 block text-xs ${c.primary ? 'text-[#F0D98A]' : 'text-slate-400'}`}>
                      {c.sub}
                    </span>
                  </span>
                  <ArrowUpRight
                    className={`h-4 w-4 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 ${
                      c.primary ? 'text-[#F0D98A]' : 'text-slate-500'
                    }`}
                    aria-hidden
                  />
                </button>
              );
            })}
          </div>
        </Card>

        <p className="mt-4 text-center text-xs text-slate-500">
          Les simulations sont indicatives et doivent être validées par une étude technique avant tout engagement.
        </p>
      </main>

      <footer className="mx-auto mt-10 max-w-3xl px-5 text-center text-xs text-slate-500">
        <p className="font-semibold text-slate-400">
          {branding.nomCommercial} · Plateforme énergie
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          {authUser?.role === 'admin' && (
            <button
              type="button"
              onClick={() => { window.location.hash = '#/direction'; }}
              className="font-bold text-[#F0D98A] transition hover:text-white"
            >
              Espace direction
            </button>
          )}
          <button
            type="button"
            onClick={() => { void signOut(); }}
            className="inline-flex items-center gap-1 font-semibold text-slate-400 transition hover:text-white"
          >
            <LogOut className="h-3 w-3" aria-hidden /> Déconnexion
          </button>
        </div>
        <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-2">
          <button type="button" onClick={() => { window.location.hash = '#/mentions'; }} className="transition hover:text-white">Mentions légales</button>
          <button type="button" onClick={() => { window.location.hash = '#/privacy'; }} className="transition hover:text-white">Confidentialité</button>
          <button type="button" onClick={() => { window.location.hash = '#/cgu'; }} className="transition hover:text-white">CGU</button>
          <button type="button" onClick={() => { window.location.hash = '#/cgv'; }} className="transition hover:text-white">CGV</button>
          <button type="button" onClick={() => { window.location.hash = '#/prospection'; }} className="transition hover:text-white">Prospection terrain</button>
        </div>
      </footer>
    </div>
  );
}
