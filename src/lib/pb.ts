import PocketBase from 'pocketbase';

const PB_URL = (import.meta.env.VITE_POCKETBASE_URL as string | undefined)?.trim() || 'http://127.0.0.1:8090';

export const pb = new PocketBase(PB_URL);
pb.autoCancellation(false);

export const isPocketBaseConfigured = Boolean(PB_URL);

export async function testBackendConnection(): Promise<{ ok: boolean; message: string; latencyMs?: number; mode: 'cloud' | 'local' }> {
  const start = performance.now();
  try {
    await pb.health.check();
    return { ok: true, message: 'Connexion au service opérationnelle.', latencyMs: Math.round(performance.now() - start), mode: 'local' };
  } catch {
    return { ok: false, message: 'Connexion au service indisponible. Veuillez réessayer.', mode: 'local' };
  }
}

export function getCurrentUserId(): string | null {
  return pb.authStore.record?.id ?? null;
}

export function getCurrentCompanyId(): string | null {
  const r = pb.authStore.record as any;
  return r?.companyId ?? r?.societeId ?? null;
}

/**
 * Direct PocketBase list read with no-store cache policy.
 * Avoids stale browser-cached GET responses.
 * Keeps companyId filtering in the query; PB rules still enforce isolation server-side.
 */
export async function pbList<T = any>(
  collection: string,
  opts: { page?: number; perPage?: number; filter?: string; sort?: string }
): Promise<T[]> {
  const res = await pbListPage<T>(collection, opts);
  return res.items;
}

export async function pbListPage<T = any>(
  collection: string,
  opts: { page?: number; perPage?: number; filter?: string; sort?: string }
): Promise<{ items: T[]; totalItems: number; totalPages: number }> {
  const page = opts.page ?? 1;
  const perPage = opts.perPage ?? 500;
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('perPage', String(perPage));
  if (opts.filter) params.set('filter', opts.filter);
  if (opts.sort) params.set('sort', opts.sort);
  params.set('_', String(Date.now()));
  const base = (pb as any).baseUrl || (import.meta as any).env?.VITE_POCKETBASE_URL || 'http://127.0.0.1:8090';
  const token = (pb as any).authStore?.token || '';
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = token;
  const url = `${base}/api/collections/${encodeURIComponent(collection)}/records?${params.toString()}`;
  const res = await fetch(url, { method: 'GET', headers, cache: 'no-store' });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`PB list ${collection} failed (${res.status}): ${text.slice(0, 200)}`);
  }
  const data = await res.json();
  return {
    items: (Array.isArray(data?.items) ? data.items : []) as T[],
    totalItems: Number(data?.totalItems ?? 0),
    totalPages: Number(data?.totalPages ?? 1),
  };
}

/**
 * Fetches ALL pages from a PocketBase collection without arbitrary 200-record truncation.
 */
export async function pbListAll<T = any>(
  collection: string,
  opts: { perPage?: number; filter?: string; sort?: string } = {}
): Promise<T[]> {
  const perPage = opts.perPage ?? 500;
  const first = await pbListPage<T>(collection, { ...opts, page: 1, perPage });
  if (first.totalPages <= 1) return first.items;
  const all = [...first.items];
  for (let page = 2; page <= first.totalPages; page++) {
    const next = await pbListPage<T>(collection, { ...opts, page, perPage });
    all.push(...next.items);
  }
  return all;
}
