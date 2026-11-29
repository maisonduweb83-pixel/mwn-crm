import { useEffect, useState } from 'react';
import { Pencil, Plus, ShieldOff, UserCheck } from 'lucide-react';
import { fetchCommerciaux, persistCommercial, revokeCommercial, type Commercial } from '../../lib/admin';
import { Badge, Button, Card, EmptyState, fieldClass } from '../../components/ui';

export default function CommerciauxManager() {
  const [list, setList] = useState<Commercial[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Commercial | null>(null);
  const [form, setForm] = useState({ prenom: '', nom: '', email: '', telephone: '', zone: '', objectifMensuel: 5 });

  const reload = async () => {
    setLoading(true);
    try {
      setList(await fetchCommerciaux());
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
    if (!form.prenom.trim() || !form.nom.trim()) return;
    const c: Commercial = editing
      ? { ...editing, ...form }
      : { id: 'adm_' + Math.random().toString(36).slice(2, 10), ...form, actif: true, createdAt: Date.now() };
    await persistCommercial(c);
    await reload();
    startNew();
  };

  const revoke = async (id: string) => { await revokeCommercial(id); await reload(); };
  const toggleActif = async (c: Commercial) => { await persistCommercial({ ...c, actif: !c.actif }); await reload(); };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-lg font-black tracking-tight text-white">Commerciaux</p>
        <p className="mt-1 text-sm text-slate-400">Gérez l’équipe commerciale. En mode Supabase, les membres sont issus de `memberships/profiles`; certaines infos (email/téléphone/zone) peuvent nécessiter un enrichissement backend.</p>
      </div>

      <Card className="p-5">
        <p className="text-sm font-bold text-white">{editing ? 'Modifier un commercial' : 'Nouveau commercial'}</p>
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
              <Button variant="secondary" size="sm" icon={c.actif ? ShieldOff : UserCheck} onClick={() => void (c.actif ? revoke(c.id) : toggleActif(c))}>{c.actif ? "Révoquer l'accès" : 'Réactiver'}</Button>
            </div>
          </Card>
        ))}
        {!loading && list.length === 0 && <EmptyState icon={UserCheck} title="Aucun commercial" description="Ajoutez/invitez un commercial pour structurer l’équipe." />}
      </div>
    </div>
  );
}
