import { useState } from 'react';
import { Building2, Save } from 'lucide-react';
import { loadBranding, saveBranding, type SocieteParametres } from '../../lib/branding';
import { Button, Card, fieldClass } from '../../components/ui';

export default function EntrepriseSettings() {
  const [form, setForm] = useState<SocieteParametres>(() => loadBranding());
  const [saved, setSaved] = useState(false);

  const save = () => {
    saveBranding(form);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-lg font-black tracking-tight text-white">Paramètres de l’entreprise</p>
        <p className="mt-1 text-sm text-slate-400">Ces informations alimentent le branding, les documents et les espaces clients.</p>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="grid grid-cols-1 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-300">Nom commercial</span>
            <input value={form.nomCommercial} onChange={(e) => setForm({ ...form, nomCommercial: e.target.value })} className={fieldClass} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-300">Adresse</span>
            <input value={form.adresse} onChange={(e) => setForm({ ...form, adresse: e.target.value })} className={fieldClass} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-300">Code postal</span>
              <input value={form.codePostal} onChange={(e) => setForm({ ...form, codePostal: e.target.value })} className={fieldClass} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-300">Ville</span>
              <input value={form.ville} onChange={(e) => setForm({ ...form, ville: e.target.value })} className={fieldClass} />
            </label>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-300">Téléphone</span>
              <input value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} className={fieldClass} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-300">Email</span>
              <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={fieldClass} />
            </label>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-300">Site web</span>
            <input value={form.siteWeb} onChange={(e) => setForm({ ...form, siteWeb: e.target.value })} className={fieldClass} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-300">URL du logo</span>
            <input value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} className={fieldClass} />
          </label>
          <label className="flex items-center gap-3">
            <span className="text-sm font-semibold text-slate-300">Couleur primaire</span>
            <input type="color" value={form.couleurPrimaire} onChange={(e) => setForm({ ...form, couleurPrimaire: e.target.value })} className="h-10 w-16 cursor-pointer rounded-xl border border-white/10 bg-transparent" />
            <span className="text-xs text-slate-500">{form.couleurPrimaire}</span>
          </label>
        </div>
        <div className="mt-5 flex items-center gap-3">
          <Button icon={saved ? Building2 : Save} onClick={save} className="justify-center">
            {saved ? 'Enregistré' : 'Enregistrer'}
          </Button>
          {saved && <span className="text-xs font-semibold text-emerald-300">Paramètres mis à jour.</span>}
        </div>
      </Card>
      <p className="text-xs text-slate-500">Les paramètres sont stockés localement et synchronisables avec la table societe_parametres en mode cloud.</p>
    </div>
  );
}
