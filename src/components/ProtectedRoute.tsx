import { useState, type ReactNode } from 'react';
import { LockKeyhole } from 'lucide-react';
import { useAuth } from '../state/AuthContext';
import BrandLogo from './BrandLogo';
import AuthInspiration, { AuthLoadingScreen } from './AuthInspiration';
import { toUserFacingMessage } from '../lib/userErrors';

interface ProtectedRouteProps {
  children: ReactNode;
  /** Hash to redirect to after auth, e.g. "#/simulations" */
  redirectTo?: string;
}

export default function ProtectedRoute({ children, redirectTo }: ProtectedRouteProps) {
  const { user, loading, signInWithGoogle } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  if (loading) {
    return <AuthLoadingScreen message="Chargement de votre espace…" />;
  }

  if (user) return <>{children}</>;

  const target = redirectTo || window.location.hash || '';
  if (target && target !== '#/login' && target !== '#/signup') {
    sessionStorage.setItem('mdwn.auth.redirect', target);
  }

  const onGoogle = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      if (target) sessionStorage.setItem('mdwn.auth.redirect', target);
      await signInWithGoogle();
    } catch (e) {
      setError(toUserFacingMessage(e, 'La connexion avec Google est momentanément indisponible.'));
      setGoogleLoading(false);
    }
  };

  return (
    <div className="flex min-h-full items-center justify-center bg-[#090B10]/55 px-5 py-10 text-slate-100">
      {googleLoading && <AuthLoadingScreen message="Redirection vers Google…" />}
      <div className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#111520] p-6 shadow-[0_30px_80px_-30px_rgba(37,99,235,0.45)]">
        <div className="flex items-center justify-between gap-3">
          <BrandLogo size="md" />
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">Accès sécurisé</p>
        </div>
        <div className="mt-5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-4">
          <AuthInspiration className="text-sm sm:text-[15px]" />
        </div>
        <h1 className="mt-5 text-xl font-black text-white">Connectez-vous pour accéder à l’outil</h1>
        <p className="mt-1 text-sm text-slate-400">Connexion simple en un clic. Vous serez redirigé vers l’outil demandé après validation.</p>

        <button
          type="button"
          onClick={onGoogle}
          disabled={googleLoading}
          className="mt-6 inline-flex w-full items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5"><path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.2-.9 2.2-1.9 2.9l3.1 2.4c1.8-1.7 2.8-4.1 2.8-7 0-.7-.1-1.4-.2-2H12z"/><path fill="#34A853" d="M12 22c2.6 0 4.8-.9 6.4-2.4l-3.1-2.4c-.9.6-2 .9-3.3.9-2.5 0-4.6-1.7-5.4-4H3.4v2.5C5 19.8 8.2 22 12 22z"/><path fill="#4A90E2" d="M6.6 14.1c-.2-.6-.3-1.3-.3-2.1s.1-1.5.3-2.1V7.4H3.4C2.8 8.8 2.5 10.3 2.5 12s.3 3.2.9 4.6l3.2-2.5z"/><path fill="#FBBC05" d="M12 5.9c1.4 0 2.7.5 3.7 1.4l2.8-2.8C16.8 2.9 14.6 2 12 2 8.2 2 5 4.2 3.4 7.4l3.2 2.5c.8-2.3 2.9-4 5.4-4z"/></svg>
          {googleLoading ? 'Redirection vers Google…' : 'Continuer avec Google'}
        </button>

        <button
          type="button"
          onClick={() => { window.location.hash = '#/login'; }}
          className="mt-3 inline-flex w-full items-center justify-center rounded-xl border border-white/10 bg-transparent px-4 py-3 text-sm font-semibold text-slate-300 transition hover:bg-white/[0.04]"
        >
          Utiliser email / mot de passe
        </button>

        {error && <p className="mt-4 rounded-xl border border-red-400/20 bg-red-500/10 p-3 text-sm font-semibold text-red-300">{error}</p>}

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-[11px] leading-relaxed text-slate-500">
          <LockKeyhole className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          <p>Connexion Google basique (email, profil). Vos données et sièges sélectionnés sont associés à votre compte.</p>
        </div>
      </div>
    </div>
  );
}
