import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AuthUser } from '../lib/auth';
import { restoreSession, signIn, signUp, signOut, onAuthChange, signInWithGoogle, refreshAuthClaims } from '../lib/auth';
import { markCommercialOffline } from '../lib/tracking';
import { pb } from '../lib/pb';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<AuthUser>;
  signUp: (email: string, password: string, prenom: string, nom: string) => Promise<AuthUser>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshAuth: () => Promise<AuthUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const u = await restoreSession();
      if (!cancelled) {
        setUser(u);
        setLoading(false);
      }
    })();
    const unsub = onAuthChange((u) => {
      if (!cancelled) setUser(u);
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  const persistSignupIntent = (u: AuthUser | null) => {
    if (!u) return;
    const redirect = sessionStorage.getItem('mdwn.auth.redirect');
    if (redirect) {
      sessionStorage.removeItem('mdwn.auth.redirect');
      if (window.location.hash !== redirect) window.location.hash = redirect;
    }
  };

  useEffect(() => {
    if (user) persistSignupIntent(user);
  }, [user]);

  const value: AuthContextValue = {
    user,
    loading,
    signIn: async (email, password) => {
      const u = await signIn(email, password);
      setUser(u);
      return u;
    },
    signUp: async (email, password, prenom, nom) => {
      const seatsRaw = sessionStorage.getItem('mdwn.signup.seats');
      const seatsRequested = seatsRaw ? Math.max(1, Math.min(500, Math.floor(Number(seatsRaw)))) : 1;
      const u = await signUp(email, password, prenom, nom);
      try {
        await pb.collection('signup_intents').create({
          uid: u.id,
          email: (u.email || email).toLowerCase(),
          firstName: prenom,
          lastName: nom,
          seatsRequested,
          source: 'web_signup',
        });
      } catch (e) {
        console.warn('[MDWN] signup_intent write failed:', e);
      }
      setUser(u);
      return u;
    },
    signInWithGoogle: async () => {
      await signInWithGoogle();
    },
    signOut: async () => {
      await markCommercialOffline(user);
      await signOut();
      setUser(null);
    },
    refreshAuth: async () => {
      const u = await refreshAuthClaims();
      setUser(u);
      return u;
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return ctx;
}
