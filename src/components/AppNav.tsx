import { Globe2, Home, LayoutDashboard, LogOut } from 'lucide-react';
import BrandLogo from './BrandLogo';
import { useApp } from '../state/AppContext';
import { useAuth } from '../state/AuthContext';

export type NavKey = 'home' | 'simulations' | 'activity' | 'admin' | 'en-cours' | 'prospection' | 'ventes';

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

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#090B10]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3 sm:px-6">
        <BrandLogo compact={false} subtitle="Maison du Web Numérique : votre ambition, notre solution" onClick={() => navigate('home')} className="shrink-0" />

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => navigate('home')}
            aria-current={current === 'home' ? 'page' : undefined}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-bold transition ${
              current === 'home'
                ? 'border-[#00E5FF]/30 bg-[#00E5FF]/10 text-[#7DD3FC]'
                : 'border-transparent text-slate-400 hover:bg-white/[0.05] hover:text-white'
            }`}
          >
            <Home className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">Accueil</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('admin')}
              aria-current={current === 'admin' ? 'page' : undefined}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-bold transition ${
                current === 'admin'
                  ? 'border-[#00E5FF]/35 bg-[#00E5FF]/10 text-[#7DD3FC]'
                  : 'border-transparent text-slate-400 hover:bg-white/[0.05] hover:text-white'
              }`}
            >
              <LayoutDashboard className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">Direction</span>
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1 border-l border-white/[0.07] pl-2">
          <button
            type="button"
            onClick={() => { window.location.hash = '#/landing'; }}
            aria-label="Voir le site public"
            title="Site public"
            className="grid h-10 w-10 place-items-center rounded-lg text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
          >
            <Globe2 className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => { clearHash(); void signOut(); }}
            aria-label="Se déconnecter"
            title="Déconnexion"
            className="grid h-10 w-10 place-items-center rounded-lg text-slate-400 transition hover:bg-red-500/10 hover:text-red-300"
          >
            <LogOut className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>
    </header>
  );
}
