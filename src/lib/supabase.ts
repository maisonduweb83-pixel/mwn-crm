import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL ?? '';
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';

export const isSupabaseConfigured = Boolean(url && anonKey);

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!client) {
    client = createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true } });
  }
  return client;
}

export interface SupabaseHealth {
  ok: boolean;
  message: string;
  latencyMs?: number;
  mode: 'cloud' | 'local';
}

export async function testSupabaseConnection(): Promise<SupabaseHealth> {
  if (!isSupabaseConfigured) {
    return { ok: true, message: 'Mode local (pas de variables Supabase configurées).', mode: 'local' };
  }
  const sb = getSupabaseClient();
  if (!sb) {
    return { ok: false, message: 'Client Supabase indisponible.', mode: 'cloud' };
  }
  const start = performance.now();
  try {
    const { error } = await sb.from('simulations').select('id', { count: 'exact', head: true });
    const latencyMs = Math.round(performance.now() - start);
    if (error) {
      return { ok: false, message: `Connexion échouée : ${error.message}`, latencyMs, mode: 'cloud' };
    }
    return { ok: true, message: 'Connexion Supabase opérationnelle.', latencyMs, mode: 'cloud' };
  } catch (e) {
    return { ok: false, message: `Erreur réseau : ${e instanceof Error ? e.message : String(e)}`, mode: 'cloud' };
  }
}

