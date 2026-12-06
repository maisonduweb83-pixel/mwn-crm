import { useState } from 'react';
import { Euro, Pencil, Plus, Trash2 } from 'lucide-react';
import { fetchAides, persistAide, deleteAide, type AideIndicative } from '../../lib/aides';
import { genId } from '../../lib/storage';
import { Badge, Button, Card, EmptyState, fieldClass } from '../../components/ui';

export default function AidesManager() {
  const [list, setList] = useState<AideIndicative[]>(() => fetchAides());
  const [editing, setEditing] = useState<AideIndicative | null>(null);
  const [form, setForm] = useState({ type: '', libelle: '', montant: 0, version: '2026-1', active: true, conditions: '' });

  const reload = () => setList(fetchAides());
  const startNew = () => { setEditing(null); setForm({ type: '', libelle: '', montant: 0, version: '2026-1', active: true, conditions: '' }); };
  const startEdit = (a: AideIndicative) => { setEditing(a); setForm({ type: a.type, libelle: a.libelle, montant: a.montant, version: a.version, active: a.active, conditions: a.conditions }); };

  const save = () => {
    if (!form.libelle.trim()) return;
    const a: AideIndicative = editing
      ? { ...editing, ...form }
      : { id: genId(), ...form, createdAt: Date.now() };
    persistAide(a);
    reload();
    startNew();
  };

  const remove = (id: string) => { deleteAide(id); reload(); };
  const toggle = (a: AideIndicative) => { persistAide({ ...a, active: !a.active }); reload(); };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-lg font-black tracking-tight text-white">Aides financières</p>
        <p className="mt-1 text-sm text-slate-400">Estimation indicative. L’éligibilité et le montant définitif dépendent de la réglementation en vigueur.</p>
      </div>

      <Card className="p-5">
        <p className="text-sm font-bold text-white">{editing ? 'Modifier une aide' : 'Nouvelle aide'}</p>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input placeholder="Type (mapr, cee, ...)" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={fieldClass} />
          <input placeholder="Libellé" value={form.libelle} onChange={(e) => setForm({ ...form, libelle: e.target.value })} className={fieldClass} />
          <input type="number" placeholder="Montant (€)" value={form.montant} onChange={(e) => setForm({ ...form, montant: Number(e.target.value) || 0 })} className={fieldClass} />
          <input placeholder="Version" value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} className={fieldClass} />
          <input className={`${fieldClass} sm:col-span-2`} placeholder="Conditions d'éligibilité" value={form.conditions} onChange={(e) => setForm({ ...form, conditions: e.target.value })} />
        </div>
        <label className="mt-3 flex items-center gap-2 text-sm font-semibold text-slate-300">
          <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="h-4 w-4 accent-[#38BDF8]" />
          Aide active
        </label>
        <div className="mt-3 flex gap-2">
          <Button icon={editing ? Pencil : Plus} onClick={save} className="flex-1 justify-center">{editing ? 'Enregistrer' : 'Ajouter'}</Button>
          {editing && <Button variant="secondary" onClick={startNew}>Annuler</Button>}
        </div>
      </Card>

      <div className="flex flex-col gap-2">
        {list.map((a) => (
          <Card key={a.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-bold text-white">{a.libelle}</p>
                {!a.active && <Badge tone="red">Inactive</Badge>}
              </div>
              <p className="mt-0.5 text-xs text-slate-400">{a.type} · {a.montant.toLocaleString('fr-FR')} € · v{a.version}</p>
              {a.conditions && <p className="mt-1 text-xs text-slate-500">{a.conditions}</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" icon={Pencil} onClick={() => startEdit(a)}>Modifier</Button>
              <Button variant="secondary" size="sm" onClick={() => toggle(a)}>{a.active ? 'Désactiver' : 'Activer'}</Button>
              <Button variant="danger" size="sm" icon={Trash2} onClick={() => remove(a.id)}>Supprimer</Button>
            </div>
          </Card>
        ))}
        {list.length === 0 && <EmptyState icon={Euro} title="Aucune aide" description="Ajoutez des aides pour les afficher dans les simulations." />}
      </div>
    </div>
  );
}
