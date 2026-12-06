import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, CreditCard, HelpCircle, KeyRound, Mail, Minus, Plus, ShieldOff, UserPlus, Users } from 'lucide-react';
import { useAuth } from '../../state/AuthContext';
import { fetchCommerciaux, persistCommercial, type Commercial } from '../../lib/admin';
import { fetchAbonnement, getAbonnement, computeMonthlyTotal, clampSeats, creerSessionPaiement, SEAT_PRICE_MONTHLY_EUR, type StatutAbonnement } from '../../lib/billing';
import { assignLicence, getInvitationLink, listLicences, reassignLicence, revokeLicence, type Licence } from '../../lib/licences';
import { Badge, Button, Card, EmptyState, fieldClass } from '../../components/ui';
import { toUserFacingMessage } from '../../lib/userErrors';

type Role = 'admin' | 'responsable' | 'commercial';
const ROLE_LABEL: Record<Role, string> = { admin: 'Administrateur', responsable: 'Responsable', commercial: 'Commercial' };
const ABO_LABEL: Record<StatutAbonnement, string> = { actif: 'Actif', essai: 'Essai', suspendu: 'Suspendu', annule: 'Annulé' };
const ABO_TONE: Record<StatutAbonnement, 'green' | 'blue' | 'red' | 'amber' | 'neutral'> = { actif: 'green', essai: 'blue', suspendu: 'amber', annule: 'red' };

function fmtDate(ts?: number) { return ts ? new Date(ts).toLocaleDateString('fr-FR') : '—'; }
function fmtEur(n: number) { return n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }); }
function normalizeRole(r?: string): Role { if (r === 'owner' || r === 'admin' || r === 'superadmin') return 'admin'; if (r === 'responsable' || r === 'manager') return 'responsable'; return 'commercial'; }

export default function UsersManager() {
  const { user: auth } = useAuth();
  const [members, setMembers] = useState<Commercial[]>([]);
  const [licences, setLicences] = useState<Licence[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [addName, setAddName] = useState('');
  const [addEmail, setAddEmail] = useState('');
  const [addRole, setAddRole] = useState<Role>('commercial');
  const [customCount, setCustomCount] = useState('1');
  const [abo, setAbo] = useState(getAbonnement());
  const [seatDraft, setSeatDraft] = useState(() => clampSeats(getAbonnement().seats || 1));
  const [paying, setPaying] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const actionLock = useRef(false);
  const [faqOpen, setFaqOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const refresh = async (): Promise<boolean> => {
    setLoading(true);
    try {
      const [m, l, a] = await Promise.all([fetchCommerciaux(), listLicences(), fetchAbonnement()]);
      setMembers(m);
      setLicences(l);
      setAbo(a);
      setSeatDraft(clampSeats(a.seats || 1));
      return true;
    } catch (error) {
      setFeedback(toUserFacingMessage(error, 'Impossible de charger les utilisateurs et les places. Réessayez.'));
      return false;
    } finally { setLoading(false); }
  };

  useEffect(() => { void refresh(); }, []);

  const achetees = licences.length;
  const utilisees = licences.filter((l) => l.statut === 'attribuee').length;
  const disponibles = licences.filter((l) => l.statut === 'disponible').length;
  const prixLicence = SEAT_PRICE_MONTHLY_EUR;
  const totalAbonnement = abo.montantMensuel || computeMonthlyTotal(abo.seats);

  const confirmAddPerson = async () => {
    setFeedback(null);
    const email = addEmail.trim().toLowerCase();
    const name = addName.trim();
    if (!email) { setFeedback('Veuillez indiquer l’adresse email de la personne.'); return; }
    const [prenom, ...rest] = name.split(/\s+/);
    const nom = rest.join(' ');
    const availableLic = licences.find((l) => l.statut === 'disponible');
    const licenceId = availableLic?.id;
    if (!licenceId) {
      setFeedback("Aucune place n’est disponible. L’ajout de places payantes n’est pas encore activé ; aucun changement ni prélèvement n’a été effectué.");
      return;
    }
    const ok = window.confirm(`Donner accès à ${name || email} ?\n\nCette personne pourra utiliser le logiciel avec une place disponible.\nPrix par place : ${fmtEur(prixLicence)}/mois.\nAucune place supplémentaire ne sera facturée.`);
    if (!ok) return;

    let inv;
    try {
      inv = await assignLicence(licenceId!, email);
    } catch (e) {
      setFeedback(toUserFacingMessage(e, 'Impossible de créer cette invitation. Vérifiez les informations puis réessayez.'));
      return;
    }

    const existing = members.find((m) => (m.email || '').toLowerCase() === email);
    if (!existing) {
      const member: Commercial = {
        id: inv.id || `usr_${Date.now()}`,
        prenom: prenom || '',
        nom: nom || '',
        email,
        telephone: '',
        zone: '',
        objectifMensuel: 0,
        actif: true,
        createdAt: Date.now(),
        companyId: auth?.companyId ?? auth?.societeId,
        membershipRole: addRole,
      };
      try {
        await persistCommercial(member);
      } catch (error) {
        setFeedback(`Invitation créée pour ${email}, mais la fiche utilisateur n’a pas été enregistrée. Réessayez depuis la gestion des utilisateurs.`);
        return;
      }
    }
    setAddName(''); setAddEmail(''); setAddRole('commercial'); setShowAdd(false);
    if (!(await refresh())) {
      setFeedback('Invitation créée, mais la liste n’a pas pu être actualisée. Réessayez.');
      return;
    }
    setFeedback(`Accès préparé pour ${email}. ${inv.token ? 'Lien d’invitation : ' + getInvitationLink(inv) : 'Invitation créée.'}`);
  };

  const doRemovePerson = async (m: Commercial) => {
    const ok = window.confirm(`Retirer ${m.prenom || m.email} ?\n\nCette personne n’aura plus accès à votre logiciel.\nVotre historique commercial sera conservé.\n\nLa place pourra être réutilisée pour une autre personne.`);
    if (!ok) return;
    const email = (m.email || '').toLowerCase();
    const lic = licences.find((l) => l.statut === 'attribuee' && ((l.email || '').toLowerCase() === email || l.commercialId === m.id || l.commercialId === m.userId));
    try {
      if (lic) await revokeLicence(lic.id);
      await persistCommercial({ ...m, actif: false });
      if (!(await refresh())) {
        setFeedback('Accès désactivé, mais la liste n’a pas pu être actualisée. Réessayez.');
        return;
      }
      setFeedback(`${m.prenom || m.email} n’a plus accès. L’historique est conservé.`);
    } catch (error) {
      setFeedback(toUserFacingMessage(error, "Impossible de terminer la désactivation de cet accès. Vérifiez son statut puis réessayez."));
    }
  };

  const doReactivate = async (m: Commercial) => {
    try {
      await persistCommercial({ ...m, actif: true });
      if (!(await refresh())) {
        setFeedback('Accès réactivé, mais la liste n’a pas pu être actualisée. Réessayez.');
        return;
      }
      setFeedback('Accès réactivé.');
    } catch (error) {
      setFeedback(toUserFacingMessage(error, 'Impossible de réactiver cet accès. Réessayez.'));
    }
  };

  const doUpdateSeats = async () => {
    const seats = clampSeats(seatDraft);
    const diff = seats - abo.seats;
    if (diff === 0) { setFeedback('Le nombre de places est déjà à jour.'); return; }
    setFeedback("La modification payante du nombre de places n’est pas encore disponible. Aucun changement ni prélèvement n’a été effectué.");
  };

  const doPay = async () => {
    setFeedback(null); setPaying(true);
    try {
      const { mode } = await creerSessionPaiement(clampSeats(seatDraft), { companyId: auth?.companyId ?? auth?.societeId, email: auth?.email });
      if (mode === 'demo') setFeedback('Le paiement en ligne n’est pas encore disponible. Aucune opération de paiement n’a été effectuée.');
    } catch (e) { setFeedback(toUserFacingMessage(e, 'Le paiement n’a pas pu être traité. Réessayez.')); }
    finally { setPaying(false); }
  };

  const doReassignLicence = async (lic: Licence) => {
    const nextEmail = window.prompt('À quelle adresse email donner cette place ?', lic.email ?? '');
    if (!nextEmail?.trim()) return;
    try {
      await reassignLicence(lic.id, nextEmail);
      if (!(await refresh())) {
        setFeedback('Place réattribuée, mais la liste n’a pas pu être actualisée. Réessayez.');
        return;
      }
      setFeedback(`Place réattribuée à ${nextEmail.trim().toLowerCase()}.`);
    }
    catch (e) { setFeedback(toUserFacingMessage(e, 'Impossible de réattribuer cette place.')); }
  };

  const doUpdateRole = async (member: Commercial, role: Role) => {
    try {
      await persistCommercial({ ...member, membershipRole: role });
      if (!(await refresh())) {
        setFeedback('Rôle mis à jour, mais la liste n’a pas pu être actualisée. Réessayez.');
        return;
      }
      setFeedback('Rôle mis à jour.');
    } catch (error) {
      setFeedback(toUserFacingMessage(error, 'Impossible de modifier ce rôle. Réessayez.'));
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

  if (loading) return <p className="text-sm text-slate-400">Chargement…</p>;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-lg font-black tracking-tight text-white">Utilisateurs</p>
        <p className="mt-1 text-sm text-slate-400">Gérez simplement les personnes qui utilisent votre logiciel et votre abonnement.</p>
      </div>

      <Card className="p-4 border-sky-500/20 bg-sky-500/[0.04]">
        <p className="text-sm font-bold text-white">Comment ça marche ?</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-3 text-sm text-slate-300">
          <div className="rounded-xl bg-white/[0.03] p-3"><p className="font-semibold text-white">1. Une place = une personne</p><p className="mt-1 text-xs text-slate-400">Chaque personne qui utilise le logiciel a besoin d’une place (licence).</p></div>
          <div className="rounded-xl bg-white/[0.03] p-3"><p className="font-semibold text-white">2. Ajoutez ou retirez</p><p className="mt-1 text-xs text-slate-400">Vous pouvez ajouter une personne avec une place disponible ou lui retirer l’accès.</p></div>
          <div className="rounded-xl bg-white/[0.03] p-3"><p className="font-semibold text-white">3. Prix clair</p><p className="mt-1 text-xs text-slate-400">Le prix est affiché avant toute modification. L’ajout ou le retrait payant de places n’est pas encore activé.</p></div>
        </div>
      </Card>

      {feedback && <div role="status" className="rounded-xl border border-sky-400/20 bg-sky-500/10 p-3 text-sm text-sky-100">{feedback}</div>}

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4"><p className="text-xs text-slate-500">Places achetées</p><p className="mt-1 text-2xl font-black text-white">{achetees}</p></Card>
        <Card className="p-4"><p className="text-xs text-slate-500">Personnes qui utilisent</p><p className="mt-1 text-2xl font-black text-sky-300">{utilisees}</p></Card>
        <Card className="p-4"><p className="text-xs text-slate-500">Places disponibles</p><p className="mt-1 text-2xl font-black text-emerald-300">{disponibles}</p></Card>
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-white flex items-center gap-2"><Users className="h-4 w-4 text-sky-300" /> Personnes dans votre entreprise</p>
            <p className="mt-1 text-xs text-slate-400">Vous voyez ici qui a accès au logiciel. Vous pouvez ajouter ou retirer une personne.</p>
          </div>
          <Button icon={UserPlus} onClick={() => setShowAdd((v) => !v)} disabled={actionBusy}>{showAdd ? 'Fermer' : 'Ajouter une personne'}</Button>
        </div>

        {showAdd && (
          <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-4">
            <p className="text-sm font-semibold text-white">Ajouter une nouvelle personne</p>
            <p className="mt-1 text-xs text-slate-400">Renseignez son nom et son e-mail. Une place déjà disponible est nécessaire pour lui donner accès.</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <label className="block"><span className="mb-1 block text-xs text-slate-400">Nom et prénom</span><input className={fieldClass} value={addName} onChange={(e) => setAddName(e.target.value)} placeholder="Ex : Marie Dupont" /></label>
              <label className="block"><span className="mb-1 block text-xs text-slate-400">Email</span><input className={fieldClass} value={addEmail} onChange={(e) => setAddEmail(e.target.value)} placeholder="email@entreprise.fr" type="email" /></label>
              <label className="block"><span className="mb-1 block text-xs text-slate-400">Rôle</span><select className={fieldClass} value={addRole} onChange={(e) => setAddRole(e.target.value as Role)}><option value="commercial">Commercial</option><option value="responsable">Responsable</option><option value="admin">Administrateur</option></select></label>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button icon={CheckCircle2} onClick={() => void runExclusiveAction(confirmAddPerson)} disabled={actionBusy}>Confirmer l’ajout</Button>
              <Button variant="secondary" onClick={() => setShowAdd(false)}>Annuler</Button>
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2">
          {members.map((m) => {
            const role = normalizeRole(m.membershipRole);
            const email = (m.email || '').toLowerCase();
            const lic = licences.find((l) => l.statut === 'attribuee' && ((l.email || '').toLowerCase() === email || l.commercialId === m.id || l.commercialId === m.userId));
            return (
              <div key={m.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-white truncate">{m.prenom || m.nom ? `${m.prenom} ${m.nom}`.trim() : m.email || 'Utilisateur'}</p>
                    <p className="text-xs text-slate-400 truncate">{m.email || 'Email non renseigné'} · {ROLE_LABEL[role]} · {lic ? 'A une place' : 'Pas de place active'}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={m.actif ? 'green' : 'red'}>{m.actif ? 'Accès actif' : 'Accès retiré'}</Badge>
                    {m.actif ? (
                      <Button size="sm" variant="danger" icon={ShieldOff} onClick={() => void runExclusiveAction(() => doRemovePerson(m))} disabled={actionBusy}>Retirer l’accès</Button>
                    ) : (
                      <Button size="sm" variant="secondary" onClick={() => void runExclusiveAction(() => doReactivate(m))} disabled={actionBusy}>Réactiver</Button>
                    )}
                    <Button size="sm" variant="secondary" onClick={() => setSelectedId(selectedId === m.id ? null : m.id)}>{selectedId === m.id ? 'Masquer' : 'Détails'}</Button>
                  </div>
                </div>
                {selectedId === m.id && (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2 text-sm">
                    <div className="rounded-lg bg-white/[0.03] p-3"><p className="text-xs text-slate-500">Email</p><p className="text-white break-all">{m.email || '—'}</p></div>
                    <div className="rounded-lg bg-white/[0.03] p-3"><p className="text-xs text-slate-500">Rôle</p><div className="mt-1 flex flex-wrap gap-1">{(['admin','responsable','commercial'] as Role[]).map((r)=><button key={r} type="button" disabled={actionBusy} onClick={() => void runExclusiveAction(() => doUpdateRole(m, r))} className={`rounded-md border px-2 py-1 text-xs disabled:opacity-50 ${normalizeRole(m.membershipRole)===r?'border-sky-400/40 bg-sky-500/15 text-sky-200':'border-white/10 text-slate-300'}`}>{ROLE_LABEL[r]}</button>)}</div></div>
                    <div className="rounded-lg bg-white/[0.03] p-3 sm:col-span-2"><p className="text-xs text-slate-500">Place</p><p className="text-white">{lic ? 'Une place est attribuée à cette personne.' : 'Aucune place active pour cette personne.'}</p>{lic && <div className="mt-2"><Button size="sm" variant="secondary" icon={Mail} onClick={() => void runExclusiveAction(() => doReassignLicence(lic))} disabled={actionBusy}>Donner cette place à une autre personne</Button></div>}</div>
                  </div>
                )}
              </div>
            );
          })}
          {members.length === 0 && <EmptyState icon={Users} title="Aucune personne pour le moment" description="Cliquez sur “Ajouter une personne” pour donner accès à votre logiciel." />}
        </div>
      </Card>

      <Card className="p-5">
        <p className="text-sm font-bold text-white flex items-center gap-2"><KeyRound className="h-4 w-4 text-sky-300" /> Places (licences)</p>
        <p className="mt-1 text-xs text-slate-400">Une place = une personne qui peut utiliser le logiciel. Vous pouvez en ajouter ou en retirer.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {[1,2,5,10].map((n)=><Button key={n} size="sm" variant="secondary" onClick={() => setFeedback("L’ajout de places payantes n’est pas encore activé. Aucun changement ni prélèvement n’a été effectué.")} disabled>Ajouter {n} place{n>1?'s':''}</Button>)}
          <div className="flex items-center gap-2"><input className={fieldClass + ' !py-2 w-24'} type="number" min={1} value={customCount} onChange={(e)=>setCustomCount(e.target.value)} disabled /><Button size="sm" onClick={() => setFeedback("L’ajout de places payantes n’est pas encore activé. Aucun changement ni prélèvement n’a été effectué.")} disabled>Ajouter</Button></div>
          <Button size="sm" variant="danger" icon={Minus} onClick={() => setFeedback('La modification du nombre de places payantes n’est pas encore disponible.')} disabled>Retirer 1 place disponible</Button>
        </div>
        <p className="mt-2 text-xs text-slate-500">Prix par place : {fmtEur(prixLicence)}/mois. Les changements payants restent indisponibles jusqu’à l’activation du paiement en ligne.</p>
      </Card>

      <Card className="p-5">
        <p className="text-sm font-bold text-white flex items-center gap-2"><CreditCard className="h-4 w-4 text-sky-300" /> Mon abonnement</p>
        <p className="mt-1 text-xs text-slate-400">Retrouvez ici ce que vous payez et le nombre de personnes autorisées.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3"><p className="text-[11px] text-slate-500">Abonnement actuel</p><p className="text-sm font-semibold text-white">Abonnement par place</p></div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3"><p className="text-[11px] text-slate-500">Statut</p><div className="mt-1"><Badge tone={ABO_TONE[abo.statut]}>{ABO_LABEL[abo.statut]}</Badge></div></div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3"><p className="text-[11px] text-slate-500">Personnes incluses / places</p><p className="text-sm font-semibold text-white">{abo.seats}</p></div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3"><p className="text-[11px] text-slate-500">Places supplémentaires</p><p className="text-sm font-semibold text-white">{Math.max(0, achetees - abo.seats)}</p></div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3"><p className="text-[11px] text-slate-500">Prix par place</p><p className="text-sm font-semibold text-white">{fmtEur(prixLicence)} / mois</p></div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3"><p className="text-[11px] text-slate-500">Montant mensuel estimé</p><p className="text-sm font-semibold text-white">{fmtEur(totalAbonnement)}</p></div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3"><p className="text-[11px] text-slate-500">Personnes que vous pouvez ajouter</p><p className="text-sm font-semibold text-white">{disponibles} place(s) disponible(s) maintenant</p></div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3"><p className="text-[11px] text-slate-500">Prochaine date de paiement</p><p className="text-sm font-semibold text-white">{fmtDate(abo.prochaineFacturation)}</p></div>
        </div>

        <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Changer le nombre de places</p>
          <p className="mt-1 text-xs text-slate-500">Avant de valider, le logiciel vous montre l’impact sur le prix.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" disabled={actionBusy} className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/[0.03] text-white disabled:opacity-50" onClick={() => setSeatDraft((s) => clampSeats(s - 1))}><Minus className="h-4 w-4" /></button>
            <input className={fieldClass + ' !py-2 w-24 text-center'} type="number" min={1} value={seatDraft} onChange={(e) => setSeatDraft(clampSeats(Number(e.target.value || 1)))} disabled={actionBusy} />
            <button type="button" disabled={actionBusy} className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/[0.03] text-white disabled:opacity-50" onClick={() => setSeatDraft((s) => clampSeats(s + 1))}><Plus className="h-4 w-4" /></button>
            {[1,2,5,10].map((n)=><Button key={n} size="sm" variant="secondary" onClick={()=>setSeatDraft((s)=>clampSeats(s+n))} disabled={actionBusy}>+{n}</Button>)}
            <Button size="sm" icon={CheckCircle2} onClick={() => void runExclusiveAction(doUpdateSeats)} disabled={actionBusy}>Enregistrer</Button>
            <Button size="sm" variant="secondary" icon={CreditCard} onClick={() => void runExclusiveAction(doPay)} disabled={paying || actionBusy}>{paying ? 'Ouverture…' : 'Payer / Activer'}</Button>
          </div>
          <p className="mt-2 text-xs text-slate-500">Nouveau total estimé : {fmtEur(computeMonthlyTotal(seatDraft))}/mois pour {seatDraft} place(s).</p>
        </div>
      </Card>

      <Card className="p-4">
        <button type="button" className="flex w-full items-center justify-between text-left" onClick={() => setFaqOpen((v) => !v)}>
          <span className="text-sm font-bold text-white flex items-center gap-2"><HelpCircle className="h-4 w-4 text-sky-300" /> Aide simple (FAQ)</span>
          {faqOpen ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
        </button>
        {faqOpen && (
          <div className="mt-3 space-y-2 text-sm text-slate-300">
            <p><span className="font-semibold text-white">Ajouter une personne :</span> cliquez sur “Ajouter une personne”, indiquez son nom et email, puis confirmez.</p>
            <p><span className="font-semibold text-white">Retirer une personne :</span> cliquez sur “Retirer l’accès”. Elle ne pourra plus entrer, mais vos données commerciales restent.</p>
            <p><span className="font-semibold text-white">Ajouter une place :</span> une place permet à une nouvelle personne d’utiliser le logiciel. Le prix est affiché avant confirmation.</p>
            <p><span className="font-semibold text-white">Où voir mon abonnement :</span> dans la section “Mon abonnement” juste au-dessus.</p>
          </div>
        )}
      </Card>
    </div>
  );
}
