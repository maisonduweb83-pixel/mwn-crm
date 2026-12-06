import { useState } from 'react';
import { MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { fetchZones, persistZone, deleteZone, type Zone } from '../../lib/admin';
import { genId } from '../../lib/storage';
import { Button, Card, EmptyState, fieldClass } from '../../components/ui';

export default function ZonesManager() {
  const [list, setList] = useState<Zone[]>(() => fetchZones());
  const [editing, setEditing] = useState<Zone | null>(null);
  const [form, setForm] = useState({ nom: '', codePostalPrefix: '' });

  const reload = () => setList(fetchZones());
  const startNew = () => { setEditing(null); setForm({ nom: '', codePostalPrefix: '' }); };
  const startEdit = (z: Zone) => { setEditing(z); setForm({ nom: z.nom, codePostalPrefix: z.codePostalPrefix }); };

  const save = () => {
    if (!form.nom.trim()) return;
    const z: Zone = editing
      ? { ...editing, ...form }
      : { id: genId(), ...form, createdAt: Date.now() };
    persistZone(z);
    reload();
    startNew();
  };

  const remove = (id: string) => { deleteZone(id); reload(); };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-lg font-black tracking-tight text-white">Zones / Secteurs</p>
        <p className="mt-1 text-sm text-slate-400">Définissez les secteurs géographiques de prospection.</p>
      </div>

      <Card className="p-5">
        <p className="text-sm font-bold text-white">{editing ? 'Modifier une zone' : 'Nouvelle zone'}</p>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input placeholder="Nom de la zone" value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} className={fieldClass} />
          <input placeholder="Préfixe code postal (ex. 830)" value={form.codePostalPrefix} onChange={(e) => setForm({ ...form, codePostalPrefix: e.target.value })} className={fieldClass} />
        </div>
        <div className="mt-3 flex gap-2">
          <Button icon={editing ? Pencil : Plus} onClick={save} className="flex-1 justify-center">{editing ? 'Enregistrer' : 'Ajouter'}</Button>
          {editing && <Button variant="secondary" onClick={startNew}>Annuler</Button>}
        </div>
      </Card>

      <div className="flex flex-col gap-2">
        {list.map((z) => (
          <Card key={z.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold text-white">{z.nom}</p>
              <p className="mt-0.5 text-xs text-slate-400">Préfixe CP : {z.codePostalPrefix || '—'}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" icon={Pencil} onClick={() => startEdit(z)}>Modifier</Button>
              <Button variant="danger" size="sm" icon={Trash2} onClick={() => remove(z.id)}>Supprimer</Button>
            </div>
          </Card>
        ))}
        {list.length === 0 && <EmptyState icon={MapPin} title="Aucune zone" description="Créez une zone pour organiser la prospection." />}
      </div>
    </div>
  );
}
