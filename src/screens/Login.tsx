import { useState } from 'react';
import { ArrowLeft, ArrowRight, LockKeyhole } from 'lucide-react';
import { useAuth } from '../state/AuthContext';
import { useBranding } from '../state/BrandingContext';
import { LOCAL_AUTH_ENABLED } from '../lib/auth';
import { isFirebaseConfigured } from '../lib/firebaseClient';
import { toUserFacingMessage } from '../lib/userErrors';
import BrandLogo from '../components/BrandLogo';
import AuthInspiration, { AuthLoadingScreen } from '../components/AuthInspiration';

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
  const canUsePassword = isFirebaseConfigured || LOCAL_AUTH_ENABLED;
  if (!canUsePassword) return null;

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
      setError(toUserFacingMessage(err, 'Impossible de vous connecter. Vérifiez vos identifiants puis réessayez.'));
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
      setError(toUserFacingMessage(err, 'La connexion avec Google est momentanément indisponible.'));
      setGoogleLoading(false);
    }
  };

  const inputCls =
    'w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3.5 text-base font-medium text-white placeholder:text-slate-500 transition focus:border-[#38BDF8]/60 focus:bg-white/[0.06] focus:outline-none focus:ring-2 focus:ring-[#38BDF8]/20';

  return (
    <div className="relative flex min-h-full flex-col bg-[#090B10]/55 px-5 py-10 text-slate-100">
      {(loading || googleLoading) && (
        <AuthLoadingScreen message={googleLoading ? 'Redirection vers Google…' : 'Connexion en cours…'} />
      )}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/2 h-80 w-[600px] -translate-x-1/2 rounded-full bg-[#2563EB]/20 blur-[120px]" />
        <div className="absolute bottom-0 right-0 h-64 w-64 rounded-full bg-[#00E5FF]/10 blur-[110px]" />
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

        <div className="flex items-center justify-between gap-4">
          <div className="shrink-0">
            <BrandLogo size="lg" />
          </div>
          <div className="hidden sm:block text-right">
            <p className="text-sm font-bold text-white">{branding.nomCommercial}</p>
            <p className="text-[11px] text-slate-500">Espace sécurisé</p>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-5 py-5">
          <p className="mb-3 text-center text-[11px] font-bold uppercase tracking-[0.22em] text-[#7DD3FC]">Maison du Web Numérique</p>
          <AuthInspiration className="mx-auto max-w-xl text-base font-medium text-slate-200 sm:text-lg" />
        </div>

        <h1 className="mt-6 text-2xl font-black tracking-tight text-white">
          {mode === 'login' ? 'Connexion à votre espace' : 'Créer votre espace'}
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          {mode === 'login' ? 'Accédez à vos simulations, prospects et devis.' : 'Créez votre compte pour accéder à votre espace.'}
        </p>

        <div className="mt-6 flex rounded-xl border border-white/10 bg-white/[0.03] p-1">
          <button type="button" onClick={() => setMode('login')} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${mode === 'login' ? 'bg-[#2563EB] text-white' : 'text-slate-400 hover:text-white'}`}>Connexion</button>
          <button type="button" onClick={() => setMode('signup')} className={`flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${mode === 'signup' ? 'bg-[#2563EB] text-white' : 'text-slate-400 hover:text-white'}`}>Inscription</button>
        </div>

        <form onSubmit={submit} className="mt-5 space-y-4">
          {mode === 'signup' && (
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Prénom</span>
                <input className={inputCls} value={prenom} onChange={(e) => setPrenom(e.target.value)} autoComplete="given-name" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-slate-400">Nom</span>
                <input className={inputCls} value={nom} onChange={(e) => setNom(e.target.value)} autoComplete="family-name" />
              </label>
            </div>
          )}
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-400">Email</span>
            <input id="login-email" type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@entreprise.fr" autoComplete="email" required />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-400">Mot de passe</span>
            <input id="login-password" type="password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required />
          </label>

          {error && <p className="rounded-xl border border-red-400/20 bg-red-500/10 px-3 py-2 text-sm text-red-200">{error}</p>}

          <button type="submit" disabled={loading || googleLoading} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-3.5 text-sm font-bold text-white transition hover:bg-[#1D4ED8] disabled:opacity-60">
            <LockKeyhole className="h-4 w-4" aria-hidden />
            {loading ? 'Connexion…' : mode === 'login' ? 'Se connecter' : 'Créer mon compte'}
          </button>
        </form>

        <div className="mt-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-white/10" />
          <span className="text-xs text-slate-500">OU</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        <button type="button" onClick={() => void continueWithGoogle()} disabled={loading || googleLoading} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-white/[0.06] disabled:opacity-60">
          Continuer avec Google
          <ArrowRight className="h-4 w-4" aria-hidden />
        </button>

        <p className="mt-5 text-center text-xs text-slate-500">Connexion sécurisée à votre espace professionnel.</p>
      </div>
    </div>
  );
}
