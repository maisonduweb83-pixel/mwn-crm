import { useState } from 'react';
import { Package, Pencil, Plus, Trash2 } from 'lucide-react';
import { fetchEquipements, persistEquipement, deleteEquipement, CATEGORIE_LABELS, formatCaracteristiques, parseCaracteristiques, type Equipement, type CategorieEquipement } from '../../lib/equipements';
import { genId } from '../../lib/storage';
import { Badge, Button, Card, EmptyState, fieldClass } from '../../components/ui';
import { toUserFacingMessage } from '../../lib/userErrors';

const CATEGORIES: CategorieEquipement[] = ['pv', 'pac-air-eau', 'pac-air-air', 'ballon', 'onduleur', 'batterie', 'accessoire'];

export default function EquipementsManager() {
  const [categorie, setCategorie] = useState<CategorieEquipement | 'all'>('all');
  const [list, setList] = useState<Equipement[]>(() => fetchEquipements());
  const [editing, setEditing] = useState<Equipement | null>(null);
  const [form, setForm] = useState({ fabricant: '', modele: '', categorie: 'pv' as CategorieEquipement, prixAchat: 0, prixVente: 0, fournisseur: '', caracteristiques: '', actif: true, aVendre: true });
  const [formError, setFormError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const reload = () => setList(fetchEquipements());
  const filtered = categorie === 'all' ? list : list.filter((e) => e.categorie === categorie);

  const startNew = () => {
    setEditing(null);
    setForm({ fabricant: '', modele: '', categorie: 'pv', prixAchat: 0, prixVente: 0, fournisseur: '', caracteristiques: '', actif: true, aVendre: true });
    setFormError(null);
  };

  const startEdit = (e: Equipement) => {
    setEditing(e);
    setFormError(null);
    setForm({ fabricant: e.fabricant, modele: e.modele, categorie: e.categorie, prixAchat: e.prixAchat, prixVente: e.prixVente, fournisseur: e.fournisseur, caracteristiques: formatCaracteristiques(e.caracteristiques), actif: e.actif ?? true, aVendre: e.aVendre ?? true });
  };

  const save = () => {
    setFormError(null);
    setFeedback(null);
    if (!form.fabricant.trim() || !form.modele.trim()) {
      setFormError('Renseignez le fabricant et le modèle.');
      return;
    }
    try {
      const e: Equipement = editing
        ? { ...editing, ...form, caracteristiques: parseCaracteristiques(form.caracteristiques) }
        : { id: genId(), ...form, caracteristiques: parseCaracteristiques(form.caracteristiques), createdAt: Date.now() };
      persistEquipement(e);
      reload();
      startNew();
      setFeedback(editing ? 'Équipement modifié.' : 'Équipement ajouté.');
    } catch (error) {
      setFormError(toUserFacingMessage(error, "Impossible d'enregistrer l'équipement."));
    }
  };

  const remove = (e: Equipement) => {
    if (!window.confirm(`Supprimer ${e.fabricant} ${e.modele} du catalogue ?`)) return;
    setFeedback(null);
    try {
      deleteEquipement(e.id);
      reload();
      setFeedback('Équipement supprimé.');
    } catch (error) {
      setFeedback(toUserFacingMessage(error, "Impossible de supprimer l'équipement."));
    }
  };
  const toggle = (e: Equipement, key: 'actif' | 'aVendre') => {
    setFeedback(null);
    try {
      persistEquipement({ ...e, [key]: !e[key] });
      reload();
    } catch (error) {
      setFeedback(toUserFacingMessage(error, "Impossible de modifier l'équipement."));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-lg font-black tracking-tight text-white">Catalogue équipements / produits à vendre</p>
        <p className="mt-1 text-sm text-slate-400">Gérez les produits, prix d’achat/vente, activation et disponibilité à la vente.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setCategorie('all')} className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${categorie === 'all' ? 'border-[#38BDF8]/50 bg-[#2563EB]/15 text-white' : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25'}`}>Tous</button>
        {CATEGORIES.map((c) => (
          <button key={c} type="button" onClick={() => setCategorie(c)} className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${categorie === c ? 'border-[#38BDF8]/50 bg-[#2563EB]/15 text-white' : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25'}`}>
            {CATEGORIE_LABELS[c]}
          </button>
        ))}
      </div>

      <Card className="p-5">
        <p className="text-sm font-bold text-white">{editing ? 'Modifier un équipement' : 'Nouvel équipement / produit'}</p>
        {formError && <p role="alert" className="mt-3 rounded-xl border border-red-400/20 bg-red-500/10 p-3 text-sm text-red-200">{formError}</p>}
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <select value={form.categorie} onChange={(e) => setForm({ ...form, categorie: e.target.value as CategorieEquipement })} className={fieldClass}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORIE_LABELS[c]}</option>)}
          </select>
          <input placeholder="Fabricant" value={form.fabricant} onChange={(e) => setForm({ ...form, fabricant: e.target.value })} className={fieldClass} />
          <input placeholder="Modèle" value={form.modele} onChange={(e) => setForm({ ...form, modele: e.target.value })} className={fieldClass} />
          <input placeholder="Fournisseur" value={form.fournisseur} onChange={(e) => setForm({ ...form, fournisseur: e.target.value })} className={fieldClass} />
          <input type="number" placeholder="Prix achat (€)" value={form.prixAchat} onChange={(e) => setForm({ ...form, prixAchat: Number(e.target.value) || 0 })} className={fieldClass} />
          <input type="number" placeholder="Prix vente (€)" value={form.prixVente} onChange={(e) => setForm({ ...form, prixVente: Number(e.target.value) || 0 })} className={fieldClass} />
          <label className="sm:col-span-2">
            <span className="mb-1 block text-xs font-semibold text-slate-400">Caractéristiques (une par ligne : nom : valeur)</span>
            <textarea className={`${fieldClass} min-h-24`} placeholder={'Puissance : 8 kW\nSCOP : 4,2'} value={form.caracteristiques} onChange={(e) => setForm({ ...form, caracteristiques: e.target.value })} />
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-300"><input type="checkbox" checked={form.actif} onChange={(e) => setForm({ ...form, actif: e.target.checked })} className="h-4 w-4 accent-[#38BDF8]" /> Actif</label>
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-300"><input type="checkbox" checked={form.aVendre} onChange={(e) => setForm({ ...form, aVendre: e.target.checked })} className="h-4 w-4 accent-[#38BDF8]" /> À vendre</label>
        </div>
        <div className="mt-3 flex gap-2">
          <Button icon={editing ? Pencil : Plus} onClick={save} className="flex-1 justify-center">{editing ? 'Enregistrer' : 'Ajouter'}</Button>
          {editing && <Button variant="secondary" onClick={startNew}>Annuler</Button>}
        </div>
      </Card>
      {feedback && <p role="status" className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm text-slate-300">{feedback}</p>}

      <div className="flex flex-col gap-2">
        {filtered.map((e) => (
          <Card key={e.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-sm font-bold text-white">{e.fabricant} {e.modele}</p>
                <Badge tone={e.actif ? 'green' : 'red'}>{e.actif ? 'Actif' : 'Inactif'}</Badge>
                <Badge tone={e.aVendre ? 'blue' : 'neutral'}>{e.aVendre ? 'À vendre' : 'Non vendu'}</Badge>
              </div>
              <p className="mt-0.5 text-xs text-slate-400">{CATEGORIE_LABELS[e.categorie]} · achat {e.prixAchat.toLocaleString('fr-FR')} € · vente {e.prixVente.toLocaleString('fr-FR')} € · {e.fournisseur || '—'}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => toggle(e, 'actif')}>{e.actif ? 'Désactiver' : 'Activer'}</Button>
              <Button variant="secondary" size="sm" onClick={() => toggle(e, 'aVendre')}>{e.aVendre ? 'Retirer vente' : 'Mettre en vente'}</Button>
              <Button variant="secondary" size="sm" icon={Pencil} onClick={() => startEdit(e)}>Modifier</Button>
              <Button variant="danger" size="sm" icon={Trash2} onClick={() => remove(e)}>Supprimer</Button>
            </div>
          </Card>
        ))}
        {filtered.length === 0 && <EmptyState icon={Package} title="Aucun équipement" description="Ajoutez des équipements pour alimenter vos simulations et ventes." />}
      </div>
    </div>
  );
}
