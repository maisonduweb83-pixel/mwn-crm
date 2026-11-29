import { useState } from 'react';
import { Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { loadTarifsConfig, saveTarifsConfig, upsertTarifSolution, removeTarifSolution, type TarifSolution, type TarifsConfig } from '../../lib/tarifs';
import { Badge, Button, Card, EmptyState, fieldClass } from '../../components/ui';

const CATEGORIES: TarifSolution['categorie'][] = ['pv', 'pac-air-eau', 'pac-air-air', 'ballon', 'geothermie', 'solarothermie', 'autre'];

export default function TarifsManager() {
  const [cfg, setCfg] = useState<TarifsConfig>(() => loadTarifsConfig());
  const [editing, setEditing] = useState<TarifSolution | null>(null);
  const [form, setForm] = useState<TarifSolution>({
    id: '', label: '', categorie: 'autre', prixVenteHT: null, prixAchatHT: null, tva: 20, actif: true, notes: '',
  });

  const reload = () => setCfg(loadTarifsConfig());

  const startNew = () => {
    setEditing(null);
    setForm({ id: 'tarif_' + Math.random().toString(36).slice(2, 10), label: '', categorie: 'autre', prixVenteHT: null, prixAchatHT: null, tva: 20, actif: true, notes: '' });
  };

  const startEdit = (s: TarifSolution) => { setEditing(s); setForm({ ...s }); };

  const save = () => {
    if (!form.label.trim()) return;
    upsertTarifSolution({ ...form, id: form.id || 'tarif_' + Math.random().toString(36).slice(2, 10) });
    reload();
    startNew();
  };

  const remove = (id: string) => { removeTarifSolution(id); reload(); };

  const savePvTiers = () => { saveTarifsConfig(cfg); reload(); };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-lg font-black tracking-tight text-white">Tarifs sur mesure</p>
        <p className="mt-1 text-sm text-slate-400">L’admin modifie les prix de vente/achat, TVA, activation et notes. Ces tarifs alimentent les simulations.</p>
      </div>

      <Card className="p-5">
        <p className="text-sm font-bold text-white">Paliers photovoltaïques (HT)</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {cfg.pvTiers.map((t, idx) => (
            <label key={idx} className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-300">{t.kwc} kWc</span>
              <input
                type="number"
                className={fieldClass}
                value={t.prixHT}
                onChange={(e) => {
                  const next = [...cfg.pvTiers];
                  next[idx] = { ...next[idx], prixHT: Number(e.target.value) || 0 };
                  setCfg({ ...cfg, pvTiers: next });
                }}
              />
            </label>
          ))}
        </div>
        <div className="mt-3">
          <Button variant="secondary" icon={Save} onClick={savePvTiers}>Enregistrer les paliers PV</Button>
        </div>
      </Card>

      <Card className="p-5">
        <p className="text-sm font-bold text-white">{editing ? 'Modifier un tarif' : 'Nouveau tarif / produit vendu'}</p>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input className={fieldClass} placeholder="Libellé" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
          <select className={fieldClass} value={form.categorie} onChange={(e) => setForm({ ...form, categorie: e.target.value as TarifSolution['categorie'] })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input className={fieldClass} type="number" placeholder="Prix vente HT (€)" value={form.prixVenteHT ?? ''} onChange={(e) => setForm({ ...form, prixVenteHT: e.target.value === '' ? null : Number(e.target.value) })} />
          <input className={fieldClass} type="number" placeholder="Prix achat HT (€)" value={form.prixAchatHT ?? ''} onChange={(e) => setForm({ ...form, prixAchatHT: e.target.value === '' ? null : Number(e.target.value) })} />
          <input className={fieldClass} type="number" placeholder="TVA %" value={form.tva} onChange={(e) => setForm({ ...form, tva: Number(e.target.value) || 0 })} />
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-300">
            <input type="checkbox" checked={form.actif} onChange={(e) => setForm({ ...form, actif: e.target.checked })} className="h-4 w-4 accent-[#38BDF8]" />
            Actif / à vendre
          </label>
          <input className={`${fieldClass} sm:col-span-2`} placeholder="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>
        <div className="mt-3 flex gap-2">
          <Button icon={editing ? Save : Plus} onClick={save} className="flex-1 justify-center">{editing ? 'Enregistrer' : 'Ajouter'}</Button>
          {editing && <Button variant="secondary" onClick={startNew}>Annuler</Button>}
        </div>
      </Card>

      <div className="flex flex-col gap-2">
        {cfg.solutions.map((s) => (
          <Card key={s.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-bold text-white">{s.label}</p>
                <Badge tone={s.actif ? 'green' : 'red'}>{s.actif ? 'Actif' : 'Inactif'}</Badge>
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                {s.categorie} · Vente HT {s.prixVenteHT?.toLocaleString('fr-FR') ?? '—'} € · Achat HT {s.prixAchatHT?.toLocaleString('fr-FR') ?? '—'} € · TVA {s.tva}%
              </p>
              {s.notes && <p className="mt-1 text-xs text-slate-500">{s.notes}</p>}
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" icon={Pencil} onClick={() => startEdit(s)}>Modifier</Button>
              <Button variant="danger" size="sm" icon={Trash2} onClick={() => remove(s.id)}>Supprimer</Button>
            </div>
          </Card>
        ))}
        {cfg.solutions.length === 0 && <EmptyState icon={Save} title="Aucun tarif" description="Ajoutez vos tarifs sur mesure." />}
      </div>
    </div>
  );
}
