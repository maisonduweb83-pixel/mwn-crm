import { useEffect, useRef, useState } from 'react';
import { Copy, KeyRound, Mail, RefreshCw, ShieldOff, UserPlus } from 'lucide-react';
import { Badge, Button, Card, EmptyState, fieldClass } from '../../components/ui';
import { fetchAbonnement, getAbonnement } from '../../lib/billing';
import {
  assignLicence,
  ensureLicences,
  getInvitationLink,
  listInvitations,
  listLicences,
  reassignLicence,
  revokeLicence,
  type Invitation,
  type Licence,
} from '../../lib/licences';
import { fetchCommerciaux, type Commercial } from '../../lib/admin';
import { toUserFacingMessage } from '../../lib/userErrors';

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
  const [abo, setAbo] = useState(getAbonnement());
  const [licences, setLicences] = useState<Licence[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [commerciaux, setCommerciaux] = useState<Commercial[]>([]);
  const [email, setEmail] = useState('');
  const [selectedLicence, setSelectedLicence] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const actionLock = useRef(false);

  const disponibles = licences.filter((l) => l.statut === 'disponible');
  const attribuees = licences.filter((l) => l.statut === 'attribuee').length;

  const refresh = async (): Promise<boolean> => {
    setLoading(true);
    try {
      const a = await fetchAbonnement();
      setAbo(a);
      const [l, inv, comm] = await Promise.all([
        listLicences(),
        listInvitations(),
        fetchCommerciaux(),
      ]);
      setLicences(l);
      setInvitations(inv);
      setCommerciaux(comm);
      return true;
    } catch (error) {
      setFeedback(toUserFacingMessage(error, 'Impossible de charger les places et les invitations. Réessayez.'));
      return false;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void refresh(); }, [abo.seats]);

  const syncLicences = async () => {
    setSyncing(true);
    setFeedback(null);
    try {
      const current = await ensureLicences(abo.seats || 1);
      setLicences(current);
      setFeedback('Les places correspondant à votre abonnement sont prêtes.');
    } catch (error) {
      setFeedback(toUserFacingMessage(error, 'Impossible de préparer les places. Réessayez.'));
    } finally {
      setSyncing(false);
    }
  };

  const runExclusiveAction = async (action: () => Promise<void>) => {
    if (actionLock.current) return;
    actionLock.current = true;
    setActionBusy(true);
    try {
      await action();
    } finally {
      actionLock.current = false;
      setActionBusy(false);
    }
  };

  const onAssign = async () => {
    setFeedback(null);
    try {
      const target = selectedLicence || disponibles[0]?.id;
      if (!target) throw new Error('Aucune licence disponible. Augmentez le nombre de sièges ou créez une licence.');
      if (!email.trim()) throw new Error('Adresse e-mail requise.');
      const inv = await assignLicence(target, email, undefined, abo.seats || 1);
      setEmail('');
      setSelectedLicence('');
      if (!(await refresh())) {
        setFeedback(`Invitation créée pour ${inv.email}, mais la liste n’a pas pu être actualisée. Réessayez.`);
        return;
      }
      setFeedback(`Invitation créée pour ${inv.email}. Lien à transmettre : ${getInvitationLink(inv)}`);
    } catch (e) {
      setFeedback(toUserFacingMessage(e, "Impossible d'attribuer cette place. Vérifiez l'adresse e-mail puis réessayez."));
    }
  };

  const onRevoke = async (id: string) => {
    if (!window.confirm('Révoquer cette place et annuler son invitation en attente ? Les données commerciales resteront conservées.')) return;
    try {
      await revokeLicence(id);
      if (!(await refresh())) {
        setFeedback('Place révoquée, mais la liste n’a pas pu être actualisée. Réessayez.');
        return;
      }
      setFeedback('Place révoquée. Les données commerciales sont conservées.');
    } catch (error) {
      setFeedback(toUserFacingMessage(error, "Impossible de révoquer cet accès. Réessayez."));
    }
  };

  const onReassign = async (lic: Licence) => {
    const nextEmail = window.prompt('Nouvelle adresse e-mail pour réattribuer cette licence :', lic.email ?? '');
    if (!nextEmail?.trim()) return;
    try {
      await reassignLicence(lic.id, nextEmail, undefined, abo.seats || 1);
      if (!(await refresh())) {
        setFeedback('Place réattribuée, mais la liste n’a pas pu être actualisée. Réessayez.');
        return;
      }
      setFeedback(`Licence réattribuée à ${nextEmail.trim().toLowerCase()}.`);
    } catch (e) {
      setFeedback(toUserFacingMessage(e, 'Impossible de réattribuer cette place. Vérifiez l’adresse e-mail puis réessayez.'));
    }
  };

  const copyLink = async (inv: Invitation) => {
    const link = getInvitationLink(inv);
    if (!inv.token) {
      setFeedback("Le lien d’invitation n’est plus disponible. Créez une nouvelle invitation.");
      return;
    }
    try { await navigator.clipboard.writeText(link); setFeedback('Lien d’invitation copié.'); } catch { setFeedback(link); }
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-lg font-black tracking-tight text-white">Licences & invitations</p>
        <p className="mt-1 text-sm text-slate-400">Gérez les places et les invitations. Pour désactiver le compte d’une personne, utilisez la page Utilisateurs.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4"><p className="text-xs text-slate-500">Sièges abonnement</p><p className="mt-1 text-2xl font-black text-white">{abo.seats}</p></Card>
        <Card className="p-4"><p className="text-xs text-slate-500">Licences attribuées</p><p className="mt-1 text-2xl font-black text-[#7DD3FC]">{attribuees}</p></Card>
        <Card className="p-4"><p className="text-xs text-slate-500">Disponibles</p><p className="mt-1 text-2xl font-black text-emerald-300">{disponibles.length}</p></Card>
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
              {disponibles.map((l, index) => <option key={l.id} value={l.id}>Place {index + 1} — disponible</option>)}
            </select>
          </div>
          <Button icon={Mail} onClick={() => void runExclusiveAction(onAssign)} disabled={actionBusy || loading}>Attribuer & créer invitation</Button>
          <Button variant="secondary" icon={RefreshCw} onClick={() => void refresh()} disabled={actionBusy || loading}>{loading ? 'Actualisation…' : 'Actualiser'}</Button>
          {!loading && licences.length < (abo.seats || 1) && <Button variant="secondary" icon={KeyRound} onClick={() => void runExclusiveAction(syncLicences)} disabled={syncing || actionBusy}>{syncing ? 'Préparation…' : 'Préparer les places de l’abonnement'}</Button>}
        </div>
        {actionBusy && <p role="status" className="mt-3 text-xs text-slate-400">Traitement en cours…</p>}
        {feedback && <p className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm text-slate-300 break-all">{feedback}</p>}
      </Card>

      <Card className="p-4">
        <p className="mb-3 text-sm font-bold text-white">Licences</p>
        {loading ? <p className="text-sm text-slate-400">Chargement…</p> : licences.length === 0 ? <EmptyState icon={KeyRound} title="Aucune place" description="Aucune place n’est encore disponible pour votre entreprise." /> : (
          <div className="flex flex-col gap-2">
            {licences.map((l, index) => (
              <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                <div>
                  <p className="text-sm font-semibold text-white">Place {index + 1} · {l.email ?? 'Non attribuée'}</p>
                  <p className="text-xs text-slate-500">Commercial : {commerciaux.find((c) => c.id === l.commercialId || c.userId === l.commercialId)?.email ?? '—'}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={LICENCE_TONE[l.statut]}>{l.statut === 'disponible' ? 'Disponible' : l.statut === 'attribuee' ? 'Attribuée' : 'Révoquée'}</Badge>
                  {l.statut === 'attribuee' ? (
                    <Button size="sm" variant="danger" icon={ShieldOff} onClick={() => void runExclusiveAction(() => onRevoke(l.id))} disabled={actionBusy}>Révoquer</Button>
                  ) : (
                    <Button size="sm" variant="secondary" icon={UserPlus} onClick={() => void runExclusiveAction(() => onReassign(l))} disabled={actionBusy}>Réattribuer</Button>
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
                  <p className="text-xs text-slate-500">Expire le {new Date(inv.expiresAt).toLocaleString('fr-FR')} · {inv.statut === 'en_attente' ? 'En attente' : inv.statut === 'acceptee' ? 'Acceptée' : inv.statut === 'expiree' ? 'Expirée' : 'Révoquée'}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={INV_TONE[inv.statut]}>{inv.statut === 'en_attente' ? 'En attente' : inv.statut === 'acceptee' ? 'Acceptée' : inv.statut === 'expiree' ? 'Expirée' : 'Révoquée'}</Badge>
                  {inv.statut === 'en_attente' && (
                    <Button size="sm" variant="secondary" icon={Copy} onClick={() => void runExclusiveAction(() => copyLink(inv))} disabled={actionBusy}>Copier lien</Button>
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
