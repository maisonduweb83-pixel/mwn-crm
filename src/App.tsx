import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { AppProvider, useApp, type View } from './state/AppContext';
import { useAuth } from './state/AuthContext';
import Login from './screens/Login';
import Home from './screens/Home';
import Wizard from './screens/Wizard';
import Simulations from './screens/Surveys';
import Prospects from './screens/Prospects';
import Activity from './screens/Activity';
import AdminDashboard from './screens/AdminDashboard';
import MentionsLegales from './screens/MentionsLegales';
import PrivacyPolicy from './screens/PrivacyPolicy';
import CGU from './screens/CGU';
import CGV from './screens/CGV';
import ProspectionTerrain from './screens/ProspectionTerrain';
import OfflineStatus from './components/OfflineStatus';
import ConsentBanner from './components/ConsentBanner';
import AppNav, { type NavKey } from './components/AppNav';
import ProtectedRoute from './components/ProtectedRoute';

const Landing = lazy(() => import('./screens/Landing'));

function LandingRoute() {
  return (
    <Suspense fallback={<div className="min-h-full bg-[#090B10]" />}>
      <Landing />
    </Suspense>
  );
}

function Framed({ children, current }: { children: ReactNode; current: NavKey }) {
  return (
    <div className="mdwn-screen min-h-full">
      <AppNav current={current} />
      <div className="mdwn-rise">{children}</div>
    </div>
  );
}

function navKeyFor(name: View['name']): NavKey | null {
  switch (name) {
    case 'home':
      return 'home';
    case 'wizard':
    case 'simulations':
      return 'simulations';
    case 'prospects':
      return 'prospects';
    case 'activity':
      return 'activity';
    case 'admin':
      return 'admin';
    case 'prospection':
      return 'prospection';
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
    if (hash === '#/direction') {
      if (user?.role === 'admin') go({ name: 'admin' });
      else go({ name: 'home' });
    }
    if (hash === '#/mentions') go({ name: 'mentions' });
    if (hash === '#/privacy') go({ name: 'privacy' });
    if (hash === '#/cgu') go({ name: 'cgu' });
    if (hash === '#/cgv') go({ name: 'cgv' });
    if (hash === '#/landing') go({ name: 'landing' });
    if (hash === '#/prospection') go({ name: 'prospection' });
    if (hash === '' && view.name !== 'wizard') go({ name: 'home' });
  }, [hash, user]); // eslint-disable-line react-hooks/exhaustive-deps

  if (window.location.hash === '#/mentions') return <MentionsLegales />;
  if (window.location.hash === '#/privacy') return <PrivacyPolicy />;
  if (window.location.hash === '#/cgu') return <CGU />;
  if (window.location.hash === '#/cgv') return <CGV />;
  const hashIsPublic = ['#/landing', '#/mentions', '#/privacy', '#/cgu', '#/cgv', '#/login', '#/signup', ''].includes(window.location.hash);

  if (window.location.hash === '#/landing') return <LandingRoute />;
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
      <Shell />
      <OfflineStatus />
      <ConsentBanner />
    </AppProvider>
  );
}
