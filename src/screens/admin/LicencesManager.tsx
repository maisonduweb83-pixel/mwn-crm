import { useEffect, useState } from 'react';
import { Copy, KeyRound, Mail, RefreshCw, ShieldOff, UserPlus } from 'lucide-react';
import { Badge, Button, Card, EmptyState, fieldClass } from '../../components/ui';
import { getAbonnement } from '../../lib/billing';
import {
  assignLicence,
  ensureLicences,
  getInvitationLink,
  listInvitations,
  reassignLicence,
  revokeLicence,
  type Invitation,
  type Licence,
} from '../../lib/licences';
import { fetchCommerciaux, type Commercial } from '../../lib/admin';

const LICENCE_TONE: Record<Licence['statut'], 'green' | 'blue' | 'red' | 'neutral'> = {
  disponible: 'blue',
  attribuee: 'green',
  revoquee: 'red',
};

const INV_TONE: Record<Invitation['statut'], 'green' | 'blue' | 'red' | 'amber' | 'neutral'> = {
  en_attente: 'blue',
  acceptee: 'green',
  expiree: 'amber',
  revoquee: 'red',
};

export default function LicencesManager() {
  const abo = getAbonnement();
  const [licences, setLicences] = useState<Licence[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [commerciaux, setCommerciaux] = useState<Commercial[]>([]);
  const [email, setEmail] = useState('');
  const [selectedLicence, setSelectedLicence] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const disponibles = licences.filter((l) => l.statut !== 'attribuee');
  const attribuees = licences.filter((l) => l.statut === 'attribuee').length;

  const refresh = async () => {
    setLoading(true);
    try {
      const [l, inv, comm] = await Promise.all([
        ensureLicences(abo.seats || 1),
        listInvitations(),
        fetchCommerciaux(),
      ]);
      setLicences(l);
      setInvitations(inv);
      setCommerciaux(comm);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void refresh(); }, [abo.seats]);

  const onAssign = async () => {
    setFeedback(null);
    try {
      const target = selectedLicence || disponibles[0]?.id;
      if (!target) throw new Error('Aucune licence disponible. Augmentez le nombre de sièges/faites créer la licence côté Supabase.');
      if (!email.trim()) throw new Error('Adresse e-mail requise.');
      const inv = await assignLicence(target, email);
      setEmail('');
      setSelectedLicence('');
      await refresh();
      setFeedback(inv.token
        ? `Invitation créée pour ${inv.email}. Lien à transmettre (token affiché une seule fois) : ${getInvitationLink(inv)}`
        : `Invitation créée pour ${inv.email}. Le token n’est pas stocké en clair (schéma réel) — envoyez l’invitation via Edge Function/email transactionnel.`);
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : 'Erreur lors de l’attribution.');
    }
  };

  const onRevoke = async (id: string) => {
    if (!window.confirm("Révoquer l'accès de cette licence ? Les données commerciales/prospects/stats restent conservées.")) return;
    await revokeLicence(id);
    await refresh();
  };

  const onReassign = async (lic: Licence) => {
    const nextEmail = window.prompt('Nouvelle adresse e-mail pour réattribuer cette licence :', lic.email ?? '');
    if (!nextEmail?.trim()) return;
    try {
      await reassignLicence(lic.id, nextEmail);
      await refresh();
      setFeedback(`Licence réattribuée à ${nextEmail.trim().toLowerCase()}.`);
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : 'Réattribution impossible.');
    }
  };

  const copyLink = async (inv: Invitation) => {
    const link = getInvitationLink(inv);
    if (!inv.token) {
      setFeedback("Token non disponible (stocké hashé côté DB). Utilisez un flux d'invitation email transactionnel sécurisé.");
      return;
    }
    try { await navigator.clipboard.writeText(link); setFeedback('Lien d’invitation copié.'); } catch { setFeedback(link); }
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-lg font-black tracking-tight text-white">Licences & invitations</p>
        <p className="mt-1 text-sm text-slate-400">Achat/synchronisation par sièges, attribution, révocation et réattribution. Révocation = accès désactivé, données conservées.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4"><p className="text-xs text-slate-500">Sièges abonnement</p><p className="mt-1 text-2xl font-black text-white">{abo.seats}</p></Card>
        <Card className="p-4"><p className="text-xs text-slate-500">Licences attribuées</p><p className="mt-1 text-2xl font-black text-[#7DD3FC]">{attribuees}</p></Card>
        <Card className="p-4"><p className="text-xs text-slate-500">Disponibles</p><p className="mt-1 text-2xl font-black text-emerald-300">{Math.max(0, licences.length - attribuees)}</p></Card>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[220px] flex-1">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">E-mail du commercial</label>
            <input className={fieldClass + ' mt-1'} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="commercial@entreprise.fr" type="email" />
          </div>
          <div className="min-w-[220px]">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">Licence</label>
            <select className={fieldClass + ' mt-1'} value={selectedLicence} onChange={(e) => setSelectedLicence(e.target.value)}>
              <option value="">Auto (première disponible)</option>
              {disponibles.map((l) => <option key={l.id} value={l.id}>{l.id.slice(0, 8)} — {l.statut}</option>)}
            </select>
          </div>
          <Button icon={Mail} onClick={() => void onAssign()}>Attribuer & créer invitation</Button>
          <Button variant="secondary" icon={RefreshCw} onClick={() => void refresh()}>Actualiser</Button>
        </div>
        {feedback && <p className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm text-slate-300 break-all">{feedback}</p>}
        <p className="mt-3 text-xs text-slate-500">Production : envoyer l’invitation via Edge Function / fournisseur e-mail transactionnel, stocker uniquement un hash de token, expiration et usage unique côté backend.</p>
      </Card>

      <Card className="p-4">
        <p className="mb-3 text-sm font-bold text-white">Licences</p>
        {loading ? <p className="text-sm text-slate-400">Chargement…</p> : licences.length === 0 ? <EmptyState icon={KeyRound} title="Aucune licence" description="En Supabase réel, créez/synchronisez les licences depuis la facturation/Stripe webhook." /> : (
          <div className="flex flex-col gap-2">
            {licences.map((l) => (
              <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                <div>
                  <p className="text-sm font-semibold text-white">{l.email ?? 'Licence non attribuée'} <span className="text-slate-500">· {l.id.slice(0, 8)}</span></p>
                  <p className="text-xs text-slate-500">Commercial: {commerciaux.find((c) => c.id === l.commercialId || c.userId === l.commercialId)?.email ?? l.commercialId ?? '—'}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={LICENCE_TONE[l.statut]}>{l.statut}</Badge>
                  {l.statut === 'attribuee' ? (
                    <Button size="sm" variant="danger" icon={ShieldOff} onClick={() => void onRevoke(l.id)}>Révoquer</Button>
                  ) : (
                    <Button size="sm" variant="secondary" icon={UserPlus} onClick={() => void onReassign(l)}>Réattribuer</Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-4">
        <p className="mb-3 text-sm font-bold text-white">Invitations</p>
        {loading ? <p className="text-sm text-slate-400">Chargement…</p> : invitations.length === 0 ? <EmptyState icon={Mail} title="Aucune invitation" description="Attribuez une licence pour générer une invitation." /> : (
          <div className="flex flex-col gap-2">
            {invitations.map((inv) => (
              <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">{inv.email}</p>
                  <p className="text-xs text-slate-500">Expire: {new Date(inv.expiresAt).toLocaleString('fr-FR')} · {inv.statut}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={INV_TONE[inv.statut]}>{inv.statut}</Badge>
                  {inv.statut === 'en_attente' && (
                    <Button size="sm" variant="secondary" icon={Copy} onClick={() => void copyLink(inv)}>Copier lien</Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
