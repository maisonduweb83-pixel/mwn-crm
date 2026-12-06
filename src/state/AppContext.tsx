import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Prospect, Simulation } from '../types';
import { isPocketBaseConfigured, pb } from '../lib/pb';
import {
  deleteProspect as deleteProspectRemote,
  deleteSimulation as deleteSimulationRemote,
  persistProspect,
  persistSimulation,
  subscribeProspects,
  subscribeSimulations,
} from '../lib/db';
import { syncToCloud } from '../lib/sync';
import { startCommercialTracking } from '../lib/tracking';
import { loadJSON, saveJSON, LS, genId } from '../lib/storage';
import { logAction } from '../lib/audit';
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
  | { name: 'prospection' }
  | { name: 'en-cours' }
  | { name: 'ventes' };

export interface SessionUser {
  nom: string;
  prenom: string;
}

interface AppContextValue {
  view: View;
  go: (v: View) => void;
  goBack: () => void;
  user: SessionUser;
  simulations: Simulation[];
  prospects: Prospect[];
  getSimulation: (id: string) => Simulation | undefined;
  createSimulation: (prefill?: Partial<Simulation>) => Simulation;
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
  return true;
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
  const [history, setHistory] = useState<View[]>([]);
  const go = (v: View) => {
    setHistory((h) => [...h.slice(-19), view]);
    setView(v);
  };
  const goBack = () => {
    setHistory((h) => {
      if (h.length === 0) { setView({ name: 'home' }); return h; }
      const prev = h[h.length - 1];
      setView(prev);
      return h.slice(0, -1);
    });
  };
  const [allSimulations, setAllSimulations] = useState<Simulation[]>(() => loadJSON<Simulation[]>(LS.sims, []));
  const [allProspects, setAllProspects] = useState<Prospect[]>(() => loadJSON<Prospect[]>(LS.prospects, []));
  const simsRef = useRef<Simulation[]>(allSimulations);
  const prospectsRef = useRef<Prospect[]>(allProspects);
  simsRef.current = allSimulations;
  prospectsRef.current = allProspects;

  const [user, setUser] = useState<SessionUser>(() => ({ nom: 'Dupont', prenom: 'Antoine' }));

  useEffect(() => {
    if (authUser) {
      setUser({ nom: authUser.nom, prenom: authUser.prenom });
    }
  }, [authUser]);

  const audit = (action: string, entity: string, entityId?: string, metadata?: Record<string, unknown>) => {
    logAction({
      userId: authUser?.id ?? 'local',
      userEmail: (authUser as any)?.email ?? 'local',
      userRole: authUser?.role,
      companyId: authUser?.companyId ?? authUser?.societeId,
      action,
      entity,
      entityId,
      metadata,
      result: 'success',
    });
  };

  useEffect(() => {
    if (!authUser || (isPocketBaseConfigured && pb.authStore.isValid)) return;
    const { items: nextSims, changed: simsChanged } = tagLegacyOwnership(simsRef.current, authUser);
    if (simsChanged) {
      simsRef.current = nextSims;
      saveJSON(LS.sims, nextSims);
      setAllSimulations(nextSims);
    }
    const { items: nextPros, changed: prosChanged } = tagLegacyOwnership(prospectsRef.current, authUser);
    if (prosChanged) {
      prospectsRef.current = nextPros;
      saveJSON(LS.prospects, nextPros);
      setAllProspects(nextPros);
    }
  }, [authUser?.id, authUser?.companyId, authUser?.societeId]);

  useEffect(() => {
    if (!isPocketBaseConfigured || !authUser) return;
    const cid = authUser.companyId ?? authUser.societeId;
    const u1 = subscribeProspects((pros) => { prospectsRef.current = pros; setAllProspects(pros); }, cid);
    const u2 = subscribeSimulations((sims) => { simsRef.current = sims; setAllSimulations(sims); }, cid);
    return () => { u1(); u2(); };
  }, [authUser?.id, authUser?.companyId, authUser?.societeId]);

  useEffect(() => {
    if (!authUser || !isPocketBaseConfigured) return;
    return startCommercialTracking(authUser);
  }, [authUser?.id, authUser?.companyId, authUser?.societeId]);

  useEffect(() => {
    const onOnline = () => {
      void syncToCloud();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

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
      go,
      goBack,
      user,
      simulations,
      prospects,
      getSimulation: (id) => simulations.find((s) => s.id === id),
      createSimulation: (prefill) => {
        const sim: Simulation = {
          id: genId(),
          client: { nom: '', prenom: '', telephone: '', adresse: '', codePostal: '', ville: '', ...(prefill?.client ?? {}) },
          logement: {
            type: 'maison',
            surface: 120,
            occupants: 2,
            anneeConstruction: '',
            proprietaire: true,
            chauffageActuel: '',
            eauChaudeActuel: '',
            ...(prefill?.logement ?? {}),
          },
          solutions: prefill?.solutions ?? [],
          statut: prefill?.statut ?? 'en-cours',
          etape: prefill?.etape ?? 1,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          options: prefill?.options ?? [],
          prospectId: prefill?.prospectId,
          lat: prefill?.lat,
          lng: prefill?.lng,
          locationStatus: prefill?.locationStatus,
          ownerId: authUser?.id,
          societeId: authUser?.companyId ?? authUser?.societeId,
          companyId: authUser?.companyId ?? authUser?.societeId,
          assignedTo: authUser?.id,
          createdBy: authUser?.id,
        };
        const next = [sim, ...simsRef.current];
        simsRef.current = next;
        saveJSON(LS.sims, next);
        setAllSimulations(next);
        void persistSimulation(sim);
        audit('simulation.created', 'simulation', sim.id, { statut: sim.statut });
        return sim;
      },
      saveSimulation: (s) => {
        const stamped = { ...stampOwnership(s, authUser), updatedAt: Date.now() };
        const prev = simsRef.current;
        const i = prev.findIndex((x) => x.id === stamped.id);
        const next = i >= 0 ? prev.map((x, idx) => (idx === i ? stamped : x)) : [stamped, ...prev];
        simsRef.current = next;
        saveJSON(LS.sims, next);
        setAllSimulations(next);
        void persistSimulation(stamped);
      },
      updateSimulation: (id, patch) => {
        let updated: Simulation | null = null;
        const next = simsRef.current.map((s) => {
          if (s.id !== id || !canSeeRecord(s, authUser)) return s;
          updated = {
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
          return updated;
        });
        if (updated) {
          simsRef.current = next;
          saveJSON(LS.sims, next);
          setAllSimulations(next);
          void persistSimulation(updated);
        }
      },
      deleteSimulation: (id) => {
        const next = simsRef.current.filter((s) => !(s.id === id && canSeeRecord(s, authUser)));
        simsRef.current = next;
        saveJSON(LS.sims, next);
        setAllSimulations(next);
        void deleteSimulationRemote(id);
        audit('simulation.deleted', 'simulation', id);
      },
      saveProspect: (p) => {
        const stamped = { ...stampOwnership(p, authUser), updatedAt: Date.now() };
        const prev = prospectsRef.current;
        const i = prev.findIndex((x) => x.id === stamped.id);
        const next = i >= 0 ? prev.map((x, idx) => (idx === i ? stamped : x)) : [stamped, ...prev];
        prospectsRef.current = next;
        saveJSON(LS.prospects, next);
        setAllProspects(next);
        void persistProspect(stamped);
        audit('prospect.saved', 'prospect', stamped.id, { statut: stamped.statut });
      },
      updateProspect: (id, patch) => {
        let updated: Prospect | null = null;
        const next = prospectsRef.current.map((p) => {
          if (p.id !== id || !canSeeRecord(p, authUser)) return p;
          updated = {
            ...p,
            ...patch,
            id: p.id,
            ownerId: p.ownerId ?? authUser?.id,
            societeId: p.societeId ?? authUser?.companyId ?? authUser?.societeId,
            companyId: p.companyId ?? authUser?.companyId ?? authUser?.societeId,
            assignedTo: p.assignedTo ?? authUser?.id,
            createdBy: p.createdBy ?? authUser?.id,
            updatedAt: Date.now(),
          };
          return updated;
        });
        if (updated) {
          prospectsRef.current = next;
          saveJSON(LS.prospects, next);
          setAllProspects(next);
          void persistProspect(updated);
        }
        if (patch.statut) audit('prospect.status_changed', 'prospect', id, { statut: patch.statut });
        else audit('prospect.updated', 'prospect', id);
      },
      deleteProspect: (id) => {
        const next = prospectsRef.current.filter((p) => !(p.id === id && canSeeRecord(p, authUser)));
        prospectsRef.current = next;
        saveJSON(LS.prospects, next);
        setAllProspects(next);
        void deleteProspectRemote(id);
        audit('prospect.deleted', 'prospect', id);
      },
    }),
    [view, history, user, simulations, prospects, authUser?.id, authUser?.role, authUser?.companyId, authUser?.societeId],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp doit être utilisé dans AppProvider');
  return ctx;
}
