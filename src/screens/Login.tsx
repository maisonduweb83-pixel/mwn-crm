import { useState } from 'react';
import { ArrowLeft, ArrowRight, LockKeyhole, ShieldAlert } from 'lucide-react';
import { useAuth } from '../state/AuthContext';
import { useBranding } from '../state/BrandingContext';
import { LOCAL_AUTH_ENABLED } from '../lib/auth';
import { isSupabaseConfigured } from '../lib/supabase';

interface LoginProps {
  initialMode?: 'login' | 'signup';
}

export default function Login({ initialMode = 'login' }: LoginProps) {
  const { signIn, signUp, signInWithGoogle } = useAuth();
  const { branding } = useBranding();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [prenom, setPrenom] = useState('');
  const [nom, setNom] = useState('');
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const canUsePassword = isSupabaseConfigured || LOCAL_AUTH_ENABLED;

  if (!canUsePassword) {
    return (
      <div className="flex min-h-full items-center justify-center bg-[#090B10] px-5 py-10 text-slate-100">
        <div className="w-full max-w-lg rounded-2xl border border-red-400/20 bg-[#111520] p-6">
          <div className="flex items-center gap-2 text-red-300">
            <ShieldAlert className="h-5 w-5" aria-hidden />
            <p className="text-sm font-bold uppercase tracking-wider">Authentification désactivée</p>
          </div>
          <h1 className="mt-3 text-xl font-black text-white">Supabase Auth requis</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Aucun mode local/démo n’est autorisé. Configurez <code className="rounded bg-white/5 px-1 py-0.5">VITE_SUPABASE_URL</code> et <code className="rounded bg-white/5 px-1 py-0.5">VITE_SUPABASE_ANON_KEY</code>. En développement uniquement, vous pouvez définir <code className="rounded bg-white/5 px-1 py-0.5">VITE_DEMO_MODE=true</code>.
          </p>
        </div>
      </div>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        await signIn(email, password);
      } else {
        await signUp(email, password, prenom, nom);
      }
      const redirect = sessionStorage.getItem('mdwn.auth.redirect');
      if (redirect) {
        sessionStorage.removeItem('mdwn.auth.redirect');
        window.location.hash = redirect;
      } else if (window.location.hash === '#/login' || window.location.hash === '#/signup') {
        window.location.hash = '';
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de connexion.');
    } finally {
      setLoading(false);
    }
  };

  const continueWithGoogle = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connexion Google impossible.');
      setGoogleLoading(false);
    }
  };

  const inputCls =
    'w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3.5 text-base font-medium text-white placeholder:text-slate-500 transition focus:border-[#38BDF8]/60 focus:bg-white/[0.06] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/20';

  return (
    <div className="relative flex min-h-full flex-col bg-[#090B10] px-5 py-10 text-slate-100">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 h-80 w-[600px] -translate-x-1/2 rounded-full bg-[#2563EB]/20 blur-[120px]" />
        <div className="absolute bottom-0 right-0 h-64 w-64 rounded-full bg-[#D4AF37]/10 blur-[110px]" />
      </div>

      <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
        <button
          type="button"
          onClick={() => {
            window.location.hash = '#/landing';
          }}
          className="mb-6 inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-slate-400 transition hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          Retour au site
        </button>

        <div className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-[#2563EB] via-[#38BDF8] to-[#D4AF37] p-px">
            <span className="grid h-full w-full place-items-center rounded-[11px] bg-[#090B10] text-sm font-black text-white">
              M
            </span>
          </span>
          <div>
            <p className="text-sm font-bold text-white">{branding.nomCommercial}</p>
            <p className="text-[11px] text-slate-500">Espace sécurisé</p>
          </div>
        </div>

        <h1 className="mt-6 text-2xl font-black tracking-tight text-white">
          {mode === 'login' ? 'Connexion à votre espace' : 'Créer votre espace'}
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          {mode === 'login'
            ? 'Accédez à vos simulations, prospects et devis.'
            : 'Quelques informations suffisent pour démarrer.'}
        </p>

        <form
          onSubmit={submit}
          className="mt-6 flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#111520] p-5 shadow-[0_30px_80px_-30px_rgba(37,99,235,0.45)] sm:p-6"
        >
          <div className="flex gap-1 rounded-xl border border-white/[0.07] bg-black/20 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-bold transition ${
                mode === 'login' ? 'bg-white/[0.08] text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Connexion
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-bold transition ${
                mode === 'signup' ? 'bg-white/[0.08] text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Inscription
            </button>
          </div>

          <button
            type="button"
            onClick={continueWithGoogle}
            disabled={googleLoading || loading}
            className="inline-flex w-full items-center justify-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5"><path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.2-.9 2.2-1.9 2.9l3.1 2.4c1.8-1.7 2.8-4.1 2.8-7 0-.7-.1-1.4-.2-2H12z"/><path fill="#34A853" d="M12 22c2.6 0 4.8-.9 6.4-2.4l-3.1-2.4c-.9.6-2 .9-3.3.9-2.5 0-4.6-1.7-5.4-4H3.4v2.5C5 19.8 8.2 22 12 22z"/><path fill="#4A90E2" d="M6.6 14.1c-.2-.6-.3-1.3-.3-2.1s.1-1.5.3-2.1V7.4H3.4C2.8 8.8 2.5 10.3 2.5 12s.3 3.2.9 4.6l3.2-2.5z"/><path fill="#FBBC05" d="M12 5.9c1.4 0 2.7.5 3.7 1.4l2.8-2.8C16.8 2.9 14.6 2 12 2 8.2 2 5 4.2 3.4 7.4l3.2 2.5c.8-2.3 2.9-4 5.4-4z"/></svg>
            {googleLoading ? 'Redirection vers Google…' : 'Continuer avec Google'}
          </button>

          <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
            <span className="h-px flex-1 bg-white/10" />
            <span>ou</span>
            <span className="h-px flex-1 bg-white/10" />
          </div>

          {mode === 'signup' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-300" htmlFor="login-prenom">
                  Prénom
                </label>
                <input
                  id="login-prenom"
                  value={prenom}
                  onChange={(e) => setPrenom(e.target.value)}
                  className={inputCls}
                  autoComplete="given-name"
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-300" htmlFor="login-nom">
                  Nom
                </label>
                <input
                  id="login-nom"
                  value={nom}
                  onChange={(e) => setNom(e.target.value)}
                  className={inputCls}
                  autoComplete="family-name"
                  required
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300" htmlFor="login-email">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputCls}
              placeholder="vous@entreprise.fr"
              autoComplete="email"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300" htmlFor="login-password">
              Mot de passe
            </label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputCls}
              placeholder="••••••••"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
            />
          </div>

          {error && (
            <p className="rounded-xl border border-red-400/20 bg-red-500/10 p-3 text-sm font-semibold text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D4AF37] px-6 py-3.5 text-sm font-bold text-[#0A0B0F] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? 'Connexion…' : mode === 'login' ? 'Se connecter' : 'Créer mon compte'}
            {!loading && <ArrowRight className="h-4 w-4" aria-hidden />}
          </button>

          <div className="flex items-start gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-[11px] leading-relaxed text-slate-500">
            <LockKeyhole className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <p>
              Accès sécurisé. Pour un fonctionnement 100 % réel, configurez Supabase Auth et désactivez les accès locaux de développement.
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
