import { useEffect, useState } from 'react';
import { ArrowUpRight, BadgeEuro, BarChart3, CalendarClock, FileText, Home as HomeIcon, LogOut, MapPin, Sparkles, Users } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { useAuth } from '../state/AuthContext';
import { useBranding } from '../state/BrandingContext';
import { Badge, PageHeader, StatCard } from '../components/ui';
import { getActiveAppointments, getValidatedSales } from '../lib/commercialMetrics';
import { subscribeAppointments } from '../lib/appointments';
import { subscribeSales } from '../lib/sales';
import type { Appointment, Sale } from '../types';

const QUOTES = ["Reprenez le contrôle sur votre énergie, transformez votre habitat en levier d'avenir.","Chaque simulation éclaire un choix durable : moins de subi, plus de maîtrise.","La transition énergétique commence ici : claire, concrète et taillée pour durer.","Faites de votre énergie une force : des solutions fiables, des résultats visibles.","Anticipez demain dès aujourd'hui avec une étude claire au service de votre habitat.","Moins de dépenses invisibles, plus de valeur durable pour votre projet.","Donnez à votre habitat l'énergie de ses ambitions, avec clarté et précision.","Transformer chaque projet énergétique en décision sûre, rentable et pérenne.","Votre énergie mérite mieux qu'une estimation floue : place à la clarté.","Construisons ensemble un habitat plus performant, plus autonome et prêt pour l'avenir."];

export default function Home() {
  const { go, simulations, prospects, createSimulation } = useApp();
  const { signOut, user: authUser } = useAuth();
  const { branding } = useBranding();
  const [quote] = useState(() => QUOTES[Math.floor(Math.random() * QUOTES.length)]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const cid = authUser?.companyId ?? authUser?.societeId;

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

  const enCours = simulations.filter((s) => s.statut === 'en-cours').length;
  const ventesValidees = getValidatedSales(sales).length;
  const rdvAvenir = getActiveAppointments(appointments).length;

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
      id: 'rdv',
      title: 'Mes rendez-vous',
      sub: rdvAvenir > 0 ? `${rdvAvenir} rendez-vous à suivre` : 'Planifier et suivre mes RDV',
      icon: CalendarClock,
      primary: false,
      onClick: () => go({ name: 'en-cours' }),
    },
    {
      id: 'activity',
      title: 'Mon activité',
      sub: 'Mes résultats',
      icon: BarChart3,
      primary: false,
      onClick: () => go({ name: 'activity' }),
    },
    {
      id: 'prospection',
      title: 'Prospection terrain',
      sub: 'Porte-à-porte, statuts, photo & GPS',
      icon: MapPin,
      primary: false,
      onClick: () => go({ name: 'prospection' }),
    },
    {
      id: 'prospects',
      title: 'Mes prospects',
      sub: `${prospects.length} contact${prospects.length > 1 ? 's' : ''} CRM`,
      icon: Users,
      primary: false,
      onClick: () => go({ name: 'prospects' }),
    },
    {
      id: 'ventes',
      title: 'Mes ventes',
      sub: 'Ventes validées et encaissements',
      icon: BadgeEuro,
      primary: false,
      onClick: () => go({ name: 'ventes' }),
    },
  ];

  return (
    <div className="min-h-full pb-16">
      <PageHeader
        eyebrow={branding.nomCommercial}
        title="Espace commercial"
        subtitle={`« ${quote} »`}
        icon={Sparkles}
        logoUrl={branding.logoUrl && branding.logoPosition !== 'none' ? branding.logoUrl : undefined}
        actions={
          <Badge tone="gold">
            <span className="h-1.5 w-1.5 rounded-full bg-[#38BDF8]" />
            Session active
          </Badge>
        }
      />

      <main className="mx-auto max-w-3xl px-5 pt-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label="Simulations" value={simulations.length} icon={FileText} tone="blue" />
          <StatCard label="En cours" value={enCours} icon={Sparkles} tone="gold" />
          <StatCard label="Ventes validées" value={ventesValidees} icon={BarChart3} tone="green" />
          <StatCard label="Rendez-vous" value={rdvAvenir} icon={CalendarClock} tone="amber" />
        </div>

        <div className="mt-6">
          <div className="text-center mb-6">
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">Que souhaitez-vous faire ?</h2>
            <p className="mt-2 text-sm text-slate-400">Accédez directement à vos actions principales.</p>
          </div>

          <div className="mdwn-stagger grid gap-4 sm:grid-cols-2">
            {cases.map((c) => {
              const Icon = c.icon;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={c.onClick}
                  className={`group relative flex min-h-[148px] w-full flex-col items-start justify-between overflow-hidden rounded-3xl border p-6 text-left transition duration-200 hover:-translate-y-0.5 active:scale-[0.99] ${
                    c.primary
                      ? 'border-[#00E5FF]/45 bg-gradient-to-br from-[#38BDF8]/20 via-[#00E5FF]/10 to-transparent text-white shadow-[0_20px_60px_rgba(0,229,255,0.12)] hover:border-[#00E5FF]/70'
                      : 'border-white/10 bg-white/[0.03] text-white hover:border-[#00E5FF]/25 hover:bg-white/[0.06]'
                  }`}
                >
                  <span
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${
                      c.primary
                        ? 'bg-gradient-to-br from-[#38BDF8] to-[#00E5FF] text-[#0A0B0F]'
                        : 'border border-[#38BDF8]/20 bg-[#2563EB]/10 text-[#7DD3FC]'
                    }`}
                  >
                    <Icon className="h-7 w-7" aria-hidden />
                  </span>
                  <div className="mt-4 min-w-0">
                    <span className="block text-xl font-black leading-tight">{c.title}</span>
                    <span className={`mt-2 block text-sm ${c.primary ? 'text-[#7DD3FC]' : 'text-slate-400'}`}>
                      {c.sub}
                    </span>
                  </div>
                  <ArrowUpRight
                    className={`absolute right-5 top-5 h-5 w-5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 ${
                      c.primary ? 'text-[#7DD3FC]' : 'text-slate-500'
                    }`}
                    aria-hidden
                  />
                </button>
              );
            })}
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-slate-500">
          Les simulations sont indicatives et doivent être validées par une étude technique avant tout engagement.
        </p>
      </main>

      <footer className="mx-auto mt-10 max-w-3xl px-5 text-center text-xs text-slate-500">
        <p className="font-semibold text-slate-400">
          Maison du Web Numérique : votre ambition, notre solution
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          {authUser?.role === 'admin' && (
            <button
              type="button"
              onClick={() => { window.location.hash = '#/direction'; }}
              className="font-bold text-[#7DD3FC] transition hover:text-white"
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
