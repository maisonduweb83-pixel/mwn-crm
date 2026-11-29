import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Prospect, Simulation } from '../types';
import { isSupabaseConfigured } from '../lib/supabase';
import { fetchProspects, fetchSimulations, persistProspect, persistSimulation } from '../lib/db';
import { syncToCloud } from '../lib/sync';
import { loadJSON, saveJSON, LS, genId } from '../lib/storage';
import { useAuth } from './AuthContext';

export type View =
  | { name: 'home' }
  | { name: 'wizard'; simId?: string }
  | { name: 'simulations' }
  | { name: 'prospects' }
  | { name: 'activity' }
  | { name: 'admin' }
  | { name: 'mentions' }
  | { name: 'privacy' }
  | { name: 'cgu' }
  | { name: 'cgv' }
  | { name: 'landing' }
  | { name: 'prospection' };

export interface SessionUser {
  nom: string;
  prenom: string;
}

interface AppContextValue {
  view: View;
  go: (v: View) => void;
  user: SessionUser;
  simulations: Simulation[];
  prospects: Prospect[];
  getSimulation: (id: string) => Simulation | undefined;
  createSimulation: () => Simulation;
  saveSimulation: (s: Simulation) => void;
  updateSimulation: (id: string, patch: Partial<Simulation>) => void;
  deleteSimulation: (id: string) => void;
  saveProspect: (p: Prospect) => void;
  updateProspect: (id: string, patch: Partial<Prospect>) => void;
  deleteProspect: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

type AuthLike = { id: string; role?: string; societeId?: string; companyId?: string } | null | undefined;

function canSeeRecord(
  record: { ownerId?: string; societeId?: string; companyId?: string; assignedTo?: string | null; createdBy?: string },
  auth: AuthLike,
): boolean {
  if (!auth) return false;
  const companyId = auth.companyId ?? auth.societeId;
  const recCompany = record.companyId ?? record.societeId;
  if (auth.role === 'admin') {
    if (companyId && recCompany) return companyId === recCompany;
    return true;
  }
  if (companyId && recCompany && companyId !== recCompany) return false;
  const uid = auth.id;
  if (record.assignedTo) return record.assignedTo === uid;
  if (record.createdBy) return record.createdBy === uid;
  if (record.ownerId) return record.ownerId === uid;
  return true; // legacy non taggé - sera taggé au chargement
}

function stampOwnership<T extends { ownerId?: string; societeId?: string; companyId?: string; assignedTo?: string | null; createdBy?: string }>(
  item: T,
  auth: AuthLike,
): T {
  if (!auth) return item;
  const companyId = auth.companyId ?? auth.societeId;
  return {
    ...item,
    ownerId: item.ownerId ?? auth.id,
    societeId: item.societeId ?? companyId,
    companyId: item.companyId ?? companyId,
    assignedTo: item.assignedTo ?? auth.id,
    createdBy: item.createdBy ?? auth.id,
  };
}

function tagLegacyOwnership<T extends { ownerId?: string; societeId?: string; companyId?: string; assignedTo?: string | null; createdBy?: string }>(
  items: T[],
  auth: AuthLike,
): { items: T[]; changed: boolean } {
  if (!auth) return { items, changed: false };
  let changed = false;
  const companyId = auth.companyId ?? auth.societeId;
  const next = items.map((item) => {
    if (item.ownerId || item.createdBy) return item;
    changed = true;
    return { ...item, ownerId: auth.id, societeId: item.societeId ?? companyId, companyId: item.companyId ?? companyId, assignedTo: item.assignedTo ?? auth.id, createdBy: auth.id };
  });
  return { items: next, changed };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const { user: authUser } = useAuth();
  const [view, setView] = useState<View>({ name: 'home' });
  const [allSimulations, setAllSimulations] = useState<Simulation[]>(() => loadJSON<Simulation[]>(LS.sims, []));
  const [allProspects, setAllProspects] = useState<Prospect[]>(() => loadJSON<Prospect[]>(LS.prospects, []));
  const [user, setUser] = useState<SessionUser>(() => ({ nom: 'Dupont', prenom: 'Antoine' }));

  useEffect(() => {
    if (authUser) {
      setUser({ nom: authUser.nom, prenom: authUser.prenom });
    }
  }, [authUser]);

  // Tag legacy local records with current owner once auth is known
  useEffect(() => {
    if (!authUser || isSupabaseConfigured) return;
    setAllSimulations((prev) => {
      const { items, changed } = tagLegacyOwnership(prev, authUser);
      return changed ? items : prev;
    });
    setAllProspects((prev) => {
      const { items, changed } = tagLegacyOwnership(prev, authUser);
      return changed ? items : prev;
    });
  }, [authUser?.id, authUser?.companyId, authUser?.societeId]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    void (async () => {
      const sims = await fetchSimulations();
      const pros = await fetchProspects();
      if (!cancelled) {
        setAllSimulations(sims);
        setAllProspects(pros);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authUser?.id]);

  useEffect(() => {
    const onOnline = () => {
      void syncToCloud();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  useEffect(() => {
    if (isSupabaseConfigured) {
      // Persist only records visible/writable by current user to avoid overwriting others
      const visible = allSimulations.filter((s) => canSeeRecord(s, authUser));
      visible.forEach((s) => void persistSimulation(stampOwnership(s, authUser)));
      return;
    }
    saveJSON(LS.sims, allSimulations);
  }, [allSimulations, authUser?.id, authUser?.role, authUser?.companyId, authUser?.societeId]);

  useEffect(() => {
    if (isSupabaseConfigured) {
      const visible = allProspects.filter((p) => canSeeRecord(p, authUser));
      visible.forEach((p) => void persistProspect(stampOwnership(p, authUser)));
      return;
    }
    saveJSON(LS.prospects, allProspects);
  }, [allProspects, authUser?.id, authUser?.role, authUser?.companyId, authUser?.societeId]);

  const simulations = useMemo(
    () => allSimulations.filter((s) => canSeeRecord(s, authUser)),
    [allSimulations, authUser?.id, authUser?.role, authUser?.companyId, authUser?.societeId],
  );
  const prospects = useMemo(
    () => allProspects.filter((p) => canSeeRecord(p, authUser)),
    [allProspects, authUser?.id, authUser?.role, authUser?.companyId, authUser?.societeId],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      view,
      go: setView,
      user,
      simulations,
      prospects,
      getSimulation: (id) => simulations.find((s) => s.id === id),
      createSimulation: () => {
        const sim: Simulation = {
          id: genId(),
          client: { nom: '', prenom: '', telephone: '', adresse: '', codePostal: '', ville: '' },
          logement: {
            type: 'maison',
            surface: 120,
            occupants: 2,
            anneeConstruction: '',
            proprietaire: true,
            chauffageActuel: '',
            eauChaudeActuel: '',
          },
          solutions: [],
          statut: 'en-cours',
          etape: 1,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          options: [],
          ownerId: authUser?.id,
          societeId: authUser?.companyId ?? authUser?.societeId,
          companyId: authUser?.companyId ?? authUser?.societeId,
          assignedTo: authUser?.id,
          createdBy: authUser?.id,
        };
        setAllSimulations((prev) => [sim, ...prev]);
        return sim;
      },
      saveSimulation: (s) =>
        setAllSimulations((prev) => {
          const stamped = stampOwnership(s, authUser);
          const i = prev.findIndex((x) => x.id === stamped.id);
          if (i >= 0) {
            const next = [...prev];
            next[i] = stamped;
            return next;
          }
          return [stamped, ...prev];
        }),
      updateSimulation: (id, patch) =>
        setAllSimulations((prev) =>
          prev.map((s) => {
            if (s.id !== id) return s;
            if (!canSeeRecord(s, authUser)) return s;
            return {
              ...s,
              ...patch,
              id: s.id,
              ownerId: s.ownerId ?? authUser?.id,
              societeId: s.societeId ?? authUser?.companyId ?? authUser?.societeId,
              companyId: s.companyId ?? authUser?.companyId ?? authUser?.societeId,
              assignedTo: s.assignedTo ?? authUser?.id,
              createdBy: s.createdBy ?? authUser?.id,
              updatedAt: Date.now(),
            };
          }),
        ),
      deleteSimulation: (id) =>
        setAllSimulations((prev) => prev.filter((s) => !(s.id === id && canSeeRecord(s, authUser)))),
      saveProspect: (p) =>
        setAllProspects((prev) => {
          const stamped = stampOwnership(p, authUser);
          const i = prev.findIndex((x) => x.id === stamped.id);
          if (i >= 0) {
            const next = [...prev];
            next[i] = stamped;
            return next;
          }
          return [stamped, ...prev];
        }),
      updateProspect: (id, patch) =>
        setAllProspects((prev) =>
          prev.map((p) => {
            if (p.id !== id) return p;
            if (!canSeeRecord(p, authUser)) return p;
            return {
              ...p,
              ...patch,
              id: p.id,
              ownerId: p.ownerId ?? authUser?.id,
              societeId: p.societeId ?? authUser?.companyId ?? authUser?.societeId,
              companyId: p.companyId ?? authUser?.companyId ?? authUser?.societeId,
              assignedTo: p.assignedTo ?? authUser?.id,
              createdBy: p.createdBy ?? authUser?.id,
            };
          }),
        ),
      deleteProspect: (id) =>
        setAllProspects((prev) => prev.filter((p) => !(p.id === id && canSeeRecord(p, authUser)))),
    }),
    [view, user, simulations, prospects, authUser?.id, authUser?.role, authUser?.companyId, authUser?.societeId],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp doit être utilisé dans AppProvider');
  return ctx;
}
