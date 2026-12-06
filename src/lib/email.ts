import { isPocketBaseConfigured } from './pb';
export interface SendEmailInput { to: string; subject: string; html?: string; text?: string; attachmentUrl?: string; }
export async function sendTransactionalEmail(input: SendEmailInput): Promise<{ ok: boolean; id?: string | null; error?: string }> {
  if (!isPocketBaseConfigured) return { ok: false, error: 'Backend non configuré' };
  // PocketBase: pas de fonction email intégrée ici. À brancher sur un endpoint serveur / hook PocketBase.
  const endpoint = (import.meta.env.VITE_EMAIL_ENDPOINT as string | undefined)?.trim();
  if (!endpoint) return { ok: false, error: 'Endpoint email non configuré (VITE_EMAIL_ENDPOINT).' };
  try {
    const res = await fetch(endpoint, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(input) });
    if (!res.ok) return { ok: false, error: `Email HTTP ${res.status}` };
    const data = await res.json().catch(()=>null);
    return { ok: true, id: data?.id ?? null };
  } catch (e) { return { ok: false, error: e instanceof Error ? e.message : 'Erreur envoi email' }; }
}
