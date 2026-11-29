import {
  BarChart3,
  FileText,
  Globe2,
  Home,
  LayoutDashboard,
  LogOut,
  MapPin,
  Users,
  type LucideIcon,
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import { useApp } from '../state/AppContext';
import { useAuth } from '../state/AuthContext';

export type NavKey = 'home' | 'simulations' | 'prospects' | 'activity' | 'admin' | 'prospection';

const ITEMS: Array<{ key: NavKey; label: string; icon: LucideIcon; adminOnly?: boolean }> = [
  { key: 'home', label: 'Accueil', icon: Home },
  { key: 'simulations', label: 'Simulations', icon: FileText },
  { key: 'prospects', label: 'Prospects', icon: Users },
  { key: 'activity', label: 'Activité', icon: BarChart3 },
  { key: 'prospection', label: 'Terrain', icon: MapPin },
  { key: 'admin', label: 'Direction', icon: LayoutDashboard, adminOnly: true },
];

export default function AppNav({ current }: { current?: NavKey }) {
  const { go } = useApp();
  const { user, signOut } = useAuth();
  const isAdmin = user?.role === 'admin';

  const clearHash = () => {
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  const navigate = (key: NavKey) => {
    clearHash();
    go({ name: key });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const openSite = () => {
    window.location.hash = '#/landing';
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#090B10]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3 sm:px-6">
        <BrandLogo compact={false} subtitle="Plateforme énergie" onClick={() => navigate('home')} className="shrink-0" />

        <nav
          aria-label="Navigation de l’application"
          className="ml-auto flex min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {ITEMS.filter((item) => !item.adminOnly || isAdmin).map((item) => {
            const Icon = item.icon;
            const active = current === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => navigate(item.key)}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-bold transition ${
                  active
                    ? 'border-[#D4AF37]/35 bg-[#D4AF37]/10 text-[#F0D98A]'
                    : 'border-transparent text-slate-400 hover:bg-white/[0.05] hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden />
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1 border-l border-white/[0.07] pl-2">
          <button
            type="button"
            onClick={openSite}
            aria-label="Voir le site public"
            title="Site public"
            className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
          >
            <Globe2 className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => {
              clearHash();
              void signOut();
            }}
            aria-label="Se déconnecter"
            title="Déconnexion"
            className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 transition hover:bg-red-500/10 hover:text-red-300"
          >
            <LogOut className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>
    </header>
  );
}
