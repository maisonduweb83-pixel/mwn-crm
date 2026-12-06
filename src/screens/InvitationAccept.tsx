import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../state/AuthContext';
import { pb, isPocketBaseConfigured } from '../lib/pb';
import { genId } from '../lib/storage';
import { toUserFacingMessage } from '../lib/userErrors';

function readToken(): string | null {
  const hash = window.location.hash;
  const queryStr = hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : '';
  const fromQuery = new URLSearchParams(queryStr).get('token')?.trim();
  if (fromQuery) return fromQuery;
  const pathPart = hash.split('?')[0];
  const m = /^#\/invite\/([^/]+)$/.exec(pathPart);
  if (!m?.[1]) return null;
  try { return decodeURIComponent(m[1]).trim(); } catch { return null; }
}

function Notice({ title, text }: { title: string; text: string }) {
  return <div className="flex min-h-full items-center justify-center bg-[#090B10]/55 px-5 text-slate-100"><div className="w-full max-w-lg rounded-2xl border border-sky-400/20 bg-[#111520]/90 p-6"><ShieldAlert className="h-7 w-7 text-sky-300" /><h1 className="mt-3 text-xl font-black">{title}</h1><p className="mt-2 text-sm text-slate-400">{text}</p></div></div>;
}

export default function InvitationAccept() {
  const { user, loading, refreshAuth } = useAuth();
  const token = useMemo(readToken, []);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && !user && token) {
      sessionStorage.setItem('mdwn.auth.redirect', window.location.hash);
      window.location.hash = '#/login';
    }
  }, [loading, user, token]);

  const accept = async () => {
    if (!token || !user || !isPocketBaseConfigured) return;
    setSubmitting(true); setError(null);
    try {
      const invList = await pb.collection('invitations').getList(1, 1, { filter: `token="${token}"` });
      if (invList.items.length === 0) throw new Error('Invitation introuvable.');
      const inv: any = invList.items[0];
      if (inv.revokedAt || inv.statut === 'revoquee') throw new Error('Invitation révoquée.');
      if (inv.acceptedAt || inv.statut === 'acceptee') throw new Error('Invitation déjà acceptée.');
      if ((inv.expiresAt ?? 0) < Date.now()) throw new Error('Invitation expirée.');
      if (String(inv.email ?? '').toLowerCase() !== String(user.email ?? '').toLowerCase()) throw new Error("L'adresse e-mail ne correspond pas à l'invitation.");

      const targetCompanyId = inv.societeId ?? inv.companyId ?? '';
      if (!targetCompanyId) throw new Error("Cette invitation n'est pas valide. Demandez-en une nouvelle à votre administrateur.");
      const existingMems = await pb.collection('memberships').getList(1, 5, { filter: `companyId="${targetCompanyId}" && (userId="${user.id}" || email="${user.email}")` });
      const existingMem = existingMems.items[0];
      if (!existingMem) {
        const members = await pb.collection('memberships').getList(1, 1, { filter: `companyId="${targetCompanyId}" && isActive=true` });
        const company: any = await pb.collection('companies').getOne(targetCompanyId);
        const seats = Number(company?.seats ?? company?.subscriptionSeats ?? 0);
        if (seats > 0 && members.totalItems >= seats) throw new Error(`Limite de places atteinte (${seats}). Contactez l'administrateur.`);
      }
      const memPayload = {
        companyId: targetCompanyId || null,
        userId: user.id,
        email: user.email,
        prenom: user.prenom || '',
        nom: user.nom || '',
        role: inv.role ?? 'commercial',
        isActive: true,
        updatedAt: Date.now(),
      };
      const batch = pb.createBatch();
      batch.collection('invitations').update(inv.id, { statut: 'acceptee', acceptedAt: Date.now(), acceptedBy: user.id, updatedAt: Date.now() });
      if (existingMem) batch.collection('memberships').update(existingMem.id, memPayload as any);
      else batch.collection('memberships').create({ id: genId(), ...memPayload, createdAt: Date.now() } as any);
      batch.collection('users').update(user.id, { companyId: targetCompanyId, societeId: targetCompanyId, role: inv.role ?? 'commercial' });
      await batch.send();
      setSuccess(true);
      window.history.replaceState(null, '', `${window.location.pathname}#/`);
      try {
        await refreshAuth();
      } catch {
        setError("Invitation acceptée. Reconnectez-vous pour actualiser votre accès.");
      }
      window.setTimeout(() => { window.location.hash = ''; }, 900);
    } catch (err) {
      setError(toUserFacingMessage(err, "Cette invitation n'a pas pu être acceptée. Vérifiez le lien puis réessayez."));
    } finally { setSubmitting(false); }
  };

  if (!token) return <Notice title="Lien d'invitation incomplet" text="Le lien ne contient pas de jeton valide. Demandez une nouvelle invitation à votre administrateur." />;
  if (!isPocketBaseConfigured) return <Notice title="Service indisponible" text="L’acceptation des invitations n’est pas disponible pour le moment. Veuillez réessayer ultérieurement." />;
  if (loading || !user) return <Notice title="Vérification de votre session" text="Redirection vers la connexion sécurisée…" />;
  return <div className="flex min-h-full items-center justify-center bg-[#090B10]/55 px-5 py-10 text-slate-100"><div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#111520]/90 p-6 shadow-2xl">{success ? <><CheckCircle2 className="h-8 w-8 text-emerald-300" /><h1 className="mt-3 text-xl font-black">Invitation acceptée</h1><p className="mt-2 text-sm text-slate-400">Votre accès est activé. Redirection vers votre espace…</p>{error && <p role="status" className="mt-4 rounded-xl border border-amber-400/20 bg-amber-500/10 p-3 text-sm text-amber-200">{error}</p>}</> : <><h1 className="text-xl font-black">Rejoindre votre entreprise</h1><p className="mt-2 text-sm text-slate-400">Connecté avec <span className="font-semibold text-slate-200">{user.email}</span>. Votre adresse doit correspondre à l'invitation.</p>{error && <p role="alert" className="mt-4 rounded-xl border border-red-400/20 bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}<button type="button" disabled={submitting} onClick={() => void accept()} className="mt-6 w-full rounded-xl bg-gradient-to-r from-[#008CFF] to-[#00E5FF] px-5 py-3 font-bold text-[#031018] disabled:opacity-50">{submitting ? 'Validation…' : "Accepter l'invitation"}</button></>}</div></div>;
}
