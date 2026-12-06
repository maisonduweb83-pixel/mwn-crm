import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AppProvider, useApp, type View } from './state/AppContext';
import { useAuth } from './state/AuthContext';
import { useBranding } from './state/BrandingContext';
import { getLogoSizePreset } from './lib/branding';
import { BrandSlot } from './components/BrandSlot';
import Login from './screens/Login';
import Home from './screens/Home';
import Wizard from './screens/Wizard';
import Simulations from './screens/Surveys';
import Activity from './screens/Activity';
import AdminDashboard from './screens/AdminDashboard';
import MentionsLegales from './screens/MentionsLegales';
import PrivacyPolicy from './screens/PrivacyPolicy';
import CGU from './screens/CGU';
import CGV from './screens/CGV';
import ProspectionTerrain from './screens/ProspectionTerrain';
import Prospects from './screens/Prospects';
import EnCours from './screens/EnCours';
import Ventes from './screens/Ventes';
import OfflineStatus from './components/OfflineStatus';
import ConsentBanner from './components/ConsentBanner';
import AppNav, { type NavKey } from './components/AppNav';
import ProtectedRoute from './components/ProtectedRoute';
import InvitationAccept from './screens/InvitationAccept';
import FilamentFlow from './components/landing/effects/FilamentFlow';

const Landing = lazy(() => import('./screens/Landing'));

function LandingRoute() {
  return (
    <Suspense fallback={<div className="min-h-full bg-[#090B10]/40" />}>
      <Landing />
    </Suspense>
  );
}

function Framed({ children, current }: { children: ReactNode; current: NavKey }) {
  const { goBack, view } = useApp();
  const { branding } = useBranding();
  const logoPreset = getLogoSizePreset(branding);
  const showBack = view.name !== 'home';
  const companyLogo = branding.logoUrl && branding.logoPosition !== 'none' ? branding.logoUrl : '';
  return (
    <div className="mdwn-screen min-h-full flex flex-col">
      <AppNav current={current} />
      {showBack && (
        <div className="mx-auto w-full max-w-5xl px-4 pt-3 sm:px-6">
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-bold text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Retour
          </button>
          {view.name === 'admin' && companyLogo && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
              <span className="shrink-0 overflow-hidden rounded-lg bg-white/[0.04] p-0.5" style={{ width: logoPreset.slotPx, height: logoPreset.slotPx }}><BrandSlot src={companyLogo} alt={branding.nomCommercial ? `Logo ${branding.nomCommercial}` : 'Logo entreprise'} className="h-full w-full" imgStyle={{ width: logoPreset.imgPx, height: logoPreset.imgPx, maxWidth: '100%', maxHeight: '100%' }} fallback="company" /></span>
              <span className="text-xs font-semibold text-slate-300">{branding.nomCommercial || 'Entreprise'}</span>
            </div>
          )}
        </div>
      )}
      <div className="mdwn-rise flex-1">{children}</div>
      <footer className="mt-8 border-t border-white/[0.06] px-5 py-5 sm:px-8">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/[0.04] p-1" style={{ width: logoPreset.slotPx, height: logoPreset.slotPx }}><BrandSlot src={companyLogo} alt={branding.nomCommercial ? `Logo ${branding.nomCommercial}` : 'Logo entreprise'} className="h-full w-full" fallback="company" /></span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-300">{branding.nomCommercial || 'Votre entreprise'}</p>
              <p className="text-[11px] text-slate-500">Maison du Web Numérique : votre ambition, notre solution</p>
            </div>
          </div>
          {(() => { const p = (branding.imageZone1==='partners'?branding.imageUrl1: branding.imageZone2==='partners'?branding.imageUrl2: branding.imageZone3==='partners'?branding.imageUrl3:'') || ''; return p ? (
            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden sm:block text-[11px] font-semibold text-slate-500">Nos partenaires</span>
              <BrandSlot src={p} alt="Nos partenaires" className="h-10 w-24 rounded-lg border border-white/10 bg-white/[0.03] p-1" fallback="partner" />
            </div>
          ) : null; })()}
        </div>
      </footer>
    </div>
  );
}

function navKeyFor(name: View['name']): NavKey | null {
  switch (name) {
    case 'home':
      return 'home';
    case 'wizard':
    case 'simulations':
    case 'prospects':
      return 'simulations';
    case 'activity':
      return 'activity';
    case 'admin':
      return 'admin';
    case 'prospection':
      return 'prospection';
    case 'en-cours':
      return 'en-cours';
    case 'ventes':
      return 'ventes';
    default:
      return null;
  }
}

function Shell() {
  const { view, go } = useApp();
  const { user } = useAuth();
  const [hash, setHash] = useState(window.location.hash);

  useEffect(() => {
    const onHash = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (hash === '#/direction' || hash === '#/admin' || hash.startsWith('#/admin/')) {
      if (user?.role === 'admin') go({ name: 'admin' });
      else go({ name: 'home' });
    }
    if (hash === '#/mentions') go({ name: 'mentions' });
    if (hash === '#/privacy') go({ name: 'privacy' });
    if (hash === '#/cgu') go({ name: 'cgu' });
    if (hash === '#/cgv') go({ name: 'cgv' });
    if (hash === '#/landing') go({ name: 'landing' });
    if (hash === '#/prospection') go({ name: 'prospection' });
    if (hash === '#/prospects') go({ name: 'prospects' });
    if (hash === '#/simulations') go({ name: 'simulations' });
    if (hash === '#/activity') go({ name: 'activity' });
    if (hash === '#/en-cours') go({ name: 'en-cours' });
    if (hash === '#/ventes') go({ name: 'ventes' });
    if (hash === '' && view.name !== 'wizard') go({ name: 'home' });
  }, [hash, user]); // eslint-disable-line react-hooks/exhaustive-deps

  if (window.location.hash === '#/mentions') return <MentionsLegales />;
  if (window.location.hash === '#/privacy') return <PrivacyPolicy />;
  if (window.location.hash === '#/cgu') return <CGU />;
  if (window.location.hash === '#/cgv') return <CGV />;
  const hashIsPublic = ['#/landing', '#/mentions', '#/privacy', '#/cgu', '#/cgv', '#/login', '#/signup', ''].includes(window.location.hash);

  if (window.location.hash === '#/landing') return <LandingRoute />;
  if (window.location.hash.startsWith('#/invite')) return <InvitationAccept />;
  if (window.location.hash === '#/prospection') {
    if (!user) return <ProtectedRoute redirectTo="#/prospection"><ProspectionTerrain /></ProtectedRoute>;
    return (
      <Framed current="prospection">
        <ProspectionTerrain />
      </Framed>
    );
  }
  if (window.location.hash === '#/login') return <Login key="login" initialMode="login" />;
  if (window.location.hash === '#/signup') return <Login key="signup" initialMode="signup" />;

  if (!user) {
    if (!hashIsPublic) sessionStorage.setItem('mdwn.auth.redirect', window.location.hash);
    return <ProtectedRoute redirectTo={window.location.hash || ''}><Home /></ProtectedRoute>;
  }

  let content: ReactNode;
  switch (view.name) {
    case 'home':
      content = <Home />;
      break;
    case 'wizard':
      content = view.simId ? <Wizard key={view.simId} simId={view.simId} /> : <Home />;
      break;
    case 'simulations':
      content = <Simulations />;
      break;
    case 'prospects':
      content = <Prospects />;
      break;
    case 'activity':
      content = <Activity />;
      break;
    case 'admin':
      content = user.role === 'admin' ? <AdminDashboard /> : <Home />;
      break;
    case 'mentions':
      content = <MentionsLegales />;
      break;
    case 'privacy':
      content = <PrivacyPolicy />;
      break;
    case 'cgu':
      content = <CGU />;
      break;
    case 'cgv':
      content = <CGV />;
      break;
    case 'landing':
      content = <LandingRoute />;
      break;
    case 'prospection':
      content = <ProspectionTerrain />;
      break;
    case 'en-cours':
      content = <EnCours />;
      break;
    case 'ventes':
      content = <Ventes />;
      break;
    default:
      content = <Home />;
  }

  const navKey = navKeyFor(view.name);
  if (!navKey) return content;

  return (
    <Framed current={navKey}>
      <div key={view.name}>{content}</div>
    </Framed>
  );
}

export default function App() {
  return (
    <AppProvider>
      <div className="fixed inset-0 z-0 pointer-events-none bg-[#050811]" aria-hidden="true">
        <FilamentFlow className="h-full w-full" colorA="#1d8fff" colorB="#050811" backgroundOpacity={1} speed={0.45} density={1.1} intensity={0.72} />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(0,140,255,0.18),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(0,229,255,0.10),transparent_45%)]" />
      </div>
      <div className="relative z-10 min-h-full">
        <Shell />
        <OfflineStatus />
        <ConsentBanner />
      </div>
    </AppProvider>
  );
}
