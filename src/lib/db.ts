import { getSupabaseClient } from './supabase';
import { loadJSON, saveJSON, LS } from './storage';
import type { Prospect, Simulation } from '../types';

async function getAuthUserId(): Promise<string | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data } = await sb.auth.getUser();
  return data.user?.id ?? null;
}

function splitContactName(contactName?: string | null): { prenom: string; nom: string } {
  const raw = (contactName ?? '').trim();
  if (!raw) return { prenom: '', nom: '' };
  const parts = raw.split(/\s+/);
  if (parts.length === 1) return { prenom: parts[0], nom: '' };
  return { prenom: parts[0], nom: parts.slice(1).join(' ') };
}

function mapProspectFromDb(r: any): Prospect {
  const { prenom, nom } = splitContactName(r.contact_name);
  return {
    id: r.id,
    nom: nom || r.nom || '',
    prenom: prenom || r.prenom || '',
    telephone: r.phone ?? r.telephone ?? '',
    commune: r.company_name ?? r.commune ?? '',
    statut: (r.status as Prospect['statut']) ?? 'nouveau',
    createdAt: r.created_at ? new Date(r.created_at).getTime() : Date.now(),
    simulationId: r.simulation_id ?? undefined,
    ownerId: r.assigned_to ?? r.created_by ?? r.owner_id ?? undefined,
    societeId: r.company_id ?? r.societe_id ?? undefined,
    companyId: r.company_id ?? undefined,
    assignedTo: r.assigned_to ?? null,
    createdBy: r.created_by ?? undefined,
    email: r.email ?? undefined,
    notes: r.notes ?? undefined,
    companyName: r.company_name ?? undefined,
  };
}

function mapSimulationFromDb(r: any): Simulation {
  const inputs = (r.inputs ?? {}) as Record<string, any>;
  const results = r.results ?? r.resultats ?? undefined;
  const clientFromInputs = inputs.client ?? {};
  const logementFromInputs = inputs.logement ?? {};
  return {
    id: r.id,
    client: {
      nom: clientFromInputs.nom ?? r.prospect_name?.split(/\s+/).slice(1).join(' ') ?? r.client_nom ?? '',
      prenom: clientFromInputs.prenom ?? r.prospect_name?.split(/\s+/)[0] ?? r.client_prenom ?? '',
      telephone: clientFromInputs.telephone ?? r.prospect_phone ?? r.client_telephone ?? '',
      adresse: clientFromInputs.adresse ?? r.client_adresse ?? '',
      codePostal: clientFromInputs.codePostal ?? r.client_code_postal ?? '',
      ville: clientFromInputs.ville ?? r.client_ville ?? '',
      email: clientFromInputs.email ?? r.prospect_email ?? undefined,
    },
    logement: {
      type: logementFromInputs.type ?? (r.logement_type as Simulation['logement']['type']) ?? 'maison',
      surface: logementFromInputs.surface ?? r.surface ?? 0,
      occupants: logementFromInputs.occupants ?? r.occupants ?? 0,
      anneeConstruction: logementFromInputs.anneeConstruction ?? '',
      proprietaire: logementFromInputs.proprietaire ?? true,
      chauffageActuel: logementFromInputs.chauffageActuel ?? '',
      eauChaudeActuel: logementFromInputs.eauChaudeActuel ?? '',
    },
    solutions: inputs.solutions ?? r.solutions ?? [],
    pacVariant: inputs.pacVariant ?? undefined,
    statut: (r.statut as Simulation['statut']) ?? (r.status as Simulation['statut']) ?? 'en-cours',
    etape: inputs.etape ?? r.etape ?? 1,
    createdAt: r.created_at ? new Date(r.created_at).getTime() : Date.now(),
    updatedAt: r.updated_at ? new Date(r.updated_at).getTime() : Date.now(),
    resultats: results,
    options: inputs.options ?? r.options ?? [],
    ownerId: r.assigned_to ?? r.created_by ?? r.owner_id ?? undefined,
    societeId: r.company_id ?? r.societe_id ?? undefined,
    companyId: r.company_id ?? undefined,
    assignedTo: r.assigned_to ?? null,
    createdBy: r.created_by ?? undefined,
    prospectId: r.prospect_id ?? undefined,
  };
}

/* ------------------------------------------------------------------ */
/* Prospects                                                           */
/* ------------------------------------------------------------------ */

export async function fetchProspects(): Promise<Prospect[]> {
  const sb = getSupabaseClient();
  if (sb) {
    const { data, error } = await sb.from('prospects').select('*').order('created_at', { ascending: false });
    if (error) {
      console.warn('[MDWN] fetchProspects:', error.message);
      return loadJSON<Prospect[]>(LS.prospects, []);
    }
    return (data ?? []).map(mapProspectFromDb);
  }
  return loadJSON<Prospect[]>(LS.prospects, []);
}

export async function persistProspect(p: Prospect): Promise<void> {
  const sb = getSupabaseClient();
  if (sb) {
    const uid = await getAuthUserId();
    const payload: Record<string, unknown> = {
      id: p.id,
      company_id: p.companyId ?? p.societeId,
      contact_name: `${p.prenom ?? ''} ${p.nom ?? ''}`.trim() || 'Prospect',
      company_name: p.companyName ?? p.commune ?? null,
      email: p.email ?? null,
      phone: p.telephone ?? null,
      status: p.statut ?? 'nouveau',
      notes: p.notes ?? null,
      assigned_to: p.assignedTo ?? p.ownerId ?? uid,
      created_by: p.createdBy ?? uid,
      created_at: new Date(p.createdAt).toISOString(),
      updated_at: new Date().toISOString(),
    };
    // Remove undefined company_id to avoid RLS/constraint errors; let DB reject if missing
    if (!payload.company_id) delete payload.company_id;
    const { error } = await sb.from('prospects').upsert(payload);
    if (error) {
      console.warn('[MDWN] persistProspect:', error.message);
      throw error;
    }
    return;
  }
  const list = loadJSON<Prospect[]>(LS.prospects, []);
  const i = list.findIndex((x) => x.id === p.id);
  if (i >= 0) list[i] = p; else list.unshift(p);
  saveJSON(LS.prospects, list);
}

/* ------------------------------------------------------------------ */
/* Simulations                                                         */
/* ------------------------------------------------------------------ */

export async function fetchSimulations(): Promise<Simulation[]> {
  const sb = getSupabaseClient();
  if (sb) {
    const { data, error } = await sb.from('simulations').select('*').order('created_at', { ascending: false });
    if (error) {
      console.warn('[MDWN] fetchSimulations:', error.message);
      return loadJSON<Simulation[]>(LS.sims, []);
    }
    return (data ?? []).map(mapSimulationFromDb);
  }
  return loadJSON<Simulation[]>(LS.sims, []);
}

export async function persistSimulation(s: Simulation): Promise<void> {
  const sb = getSupabaseClient();
  if (sb) {
    const uid = await getAuthUserId();
    const amountHt = Number(s.resultats?.[0]?.coutInstallationEuros ?? s.resultats?.[0]?.investissement ?? 0) || 0;
    const vatRate = 0.055; // default; real rate depends on solution
    const vatAmount = amountHt * vatRate;
    const payload: Record<string, unknown> = {
      id: s.id,
      company_id: s.companyId ?? s.societeId,
      prospect_id: s.prospectId ?? null,
      prospect_name: `${s.client.prenom ?? ''} ${s.client.nom ?? ''}`.trim() || 'Client',
      prospect_company: s.client.ville ?? null,
      prospect_email: s.client.email ?? null,
      prospect_phone: s.client.telephone ?? null,
      simulation_type: s.solutions[0] ?? 'pv',
      inputs: {
        client: s.client,
        logement: s.logement,
        solutions: s.solutions,
        pacVariant: s.pacVariant,
        etape: s.etape,
        options: s.options,
        statut: s.statut,
      },
      results: s.resultats ?? [],
      amount_ht: amountHt,
      vat_rate: vatRate,
      vat_amount: vatAmount,
      total_ttc: amountHt + vatAmount,
      assigned_to: s.assignedTo ?? s.ownerId ?? uid,
      created_by: s.createdBy ?? uid,
      created_at: new Date(s.createdAt).toISOString(),
      updated_at: new Date(s.updatedAt).toISOString(),
    };
    if (!payload.company_id) delete payload.company_id;
    const { error } = await sb.from('simulations').upsert(payload);
    if (error) {
      console.warn('[MDWN] persistSimulation:', error.message);
      throw error;
    }
    return;
  }
  const list = loadJSON<Simulation[]>(LS.sims, []);
  const i = list.findIndex((x) => x.id === s.id);
  if (i >= 0) list[i] = s; else list.unshift(s);
  saveJSON(LS.sims, list);
}
