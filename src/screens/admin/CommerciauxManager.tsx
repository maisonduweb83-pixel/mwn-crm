import { useEffect, useState } from 'react';
import { Pencil, Plus, ShieldOff, UserCheck } from 'lucide-react';
import { fetchCommerciaux, persistCommercial, revokeCommercial, type Commercial } from '../../lib/admin';
import { genId } from '../../lib/storage';
import { Badge, Button, Card, EmptyState, fieldClass } from '../../components/ui';
import { toUserFacingMessage } from '../../lib/userErrors';

export default function CommerciauxManager() {
  const [list, setList] = useState<Commercial[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Commercial | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [form, setForm] = useState({ prenom: '', nom: '', email: '', telephone: '', zone: '', objectifMensuel: 5 });

  const reload = async (): Promise<boolean> => {
    setLoading(true);
    try {
      setList(await fetchCommerciaux());
      return true;
    } catch (error) {
      setFeedback({ type: 'error', text: toUserFacingMessage(error, 'Impossible de charger la liste des commerciaux. Réessayez.') });
      return false;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void reload(); }, []);

  const startNew = () => {
    setEditing(null);
    setForm({ prenom: '', nom: '', email: '', telephone: '', zone: '', objectifMensuel: 5 });
  };

  const startEdit = (c: Commercial) => {
    setEditing(c);
    setForm({ prenom: c.prenom, nom: c.nom, email: c.email, telephone: c.telephone, zone: c.zone, objectifMensuel: c.objectifMensuel });
  };

  const save = async () => {
    setFeedback(null);
    if (!form.prenom.trim() || !form.nom.trim()) {
      setFeedback({ type: 'error', text: 'Renseignez le prénom et le nom.' });
      return;
    }
    try {
      const c: Commercial = editing
        ? { ...editing, ...form }
        : { id: genId(), ...form, actif: true, createdAt: Date.now() };
      await persistCommercial(c);
      if (!(await reload())) {
        setFeedback({ type: 'error', text: 'Enregistrement effectué, mais la liste n’a pas pu être actualisée.' });
        return;
      }
      startNew();
      setFeedback({ type: 'success', text: editing ? 'Commercial mis à jour.' : 'Commercial ajouté.' });
    } catch (e) {
      setFeedback({ type: 'error', text: toUserFacingMessage(e, 'Impossible d’enregistrer ce commercial. Vérifiez les informations puis réessayez.') });
    }
  };

  const revoke = async (c: Commercial) => {
    if (!window.confirm(`Retirer l’accès à ${c.prenom || c.email} ? Son historique sera conservé.`)) return;
    try {
      await revokeCommercial(c.id);
      if (!(await reload())) {
        setFeedback({ type: 'error', text: 'Accès désactivé, mais la liste n’a pas pu être actualisée.' });
        return;
      }
      setFeedback({ type: 'success', text: 'Accès désactivé.' });
    } catch (error) {
      setFeedback({ type: 'error', text: toUserFacingMessage(error, 'Impossible de désactiver cet accès. Réessayez.') });
    }
  };
  const toggleActif = async (c: Commercial) => {
    try {
      await persistCommercial({ ...c, actif: !c.actif });
      if (!(await reload())) {
        setFeedback({ type: 'error', text: 'Mise à jour effectuée, mais la liste n’a pas pu être actualisée.' });
        return;
      }
      setFeedback({ type: 'success', text: 'Accès réactivé.' });
    } catch (error) {
      setFeedback({ type: 'error', text: toUserFacingMessage(error, 'Impossible de réactiver cet accès. Réessayez.') });
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-lg font-black tracking-tight text-white">Commerciaux</p>
        <p className="mt-1 text-sm text-slate-400">Ajoutez les personnes qui travaillent avec vous sur le terrain. Vous pouvez modifier leurs informations ou leur retirer l’accès à tout moment.</p>
      </div>

      <Card className="p-5">
        <p className="text-sm font-bold text-white">{editing ? 'Modifier une personne' : 'Ajouter une personne'}</p>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input placeholder="Prénom" value={form.prenom} onChange={(e) => setForm({ ...form, prenom: e.target.value })} className={fieldClass} />
          <input placeholder="Nom" value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} className={fieldClass} />
          <input placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={fieldClass} />
          <input placeholder="Téléphone" value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} className={fieldClass} />
          <input placeholder="Zone" value={form.zone} onChange={(e) => setForm({ ...form, zone: e.target.value })} className={fieldClass} />
          <input type="number" placeholder="Objectif mensuel" value={form.objectifMensuel} onChange={(e) => setForm({ ...form, objectifMensuel: Number(e.target.value) || 0 })} className={fieldClass} />
        </div>
        <div className="mt-3 flex gap-2">
          <Button icon={editing ? Pencil : Plus} onClick={() => void save()} className="flex-1 justify-center">{editing ? 'Enregistrer' : 'Ajouter'}</Button>
          {editing && <Button variant="secondary" onClick={startNew}>Annuler</Button>}
        </div>
        {feedback && (
          <p className={`mt-3 rounded-lg px-3 py-2 text-xs font-semibold ${feedback.type === 'success' ? 'bg-emerald-500/10 text-emerald-300' : 'bg-red-500/10 text-red-300'}`}>
            {feedback.text}
          </p>
        )}
      </Card>

      <div className="flex flex-col gap-2">
        {loading && <p className="text-sm text-slate-400">Chargement…</p>}
        {!loading && list.map((c) => (
          <Card key={c.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-bold text-white">{c.prenom} {c.nom}</p>
                {!c.actif && <Badge tone="red">Inactif</Badge>}
                {c.membershipRole && <Badge tone="blue">{c.membershipRole}</Badge>}
              </div>
              <p className="mt-0.5 text-xs text-slate-400">{c.email || 'Email non disponible'} · {c.zone || 'Zone non définie'} · Objectif {c.objectifMensuel}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" icon={Pencil} onClick={() => startEdit(c)}>Modifier</Button>
              <Button variant="secondary" size="sm" icon={c.actif ? ShieldOff : UserCheck} onClick={() => void (c.actif ? revoke(c) : toggleActif(c))}>{c.actif ? "Retirer l'accès" : 'Réactiver'}</Button>
            </div>
          </Card>
        ))}
        {!loading && list.length === 0 && <EmptyState icon={UserCheck} title="Aucune personne pour le moment" description="Cliquez sur “Ajouter une personne” pour commencer." />}
      </div>
    </div>
  );
}
