import { useEffect, useState } from 'react';
import { Building2, Save } from 'lucide-react';
import { IMAGE_MEDIA_ZONES, LOGO_SIZE_PRESETS, SIMULATION_VIDEO_PAGE_OPTIONS, resolveLogoSize, type LogoSize, type MediaZone, type SocieteParametres } from '../../lib/branding';
import { useBranding } from '../../state/BrandingContext';
import { Button, Card, fieldClass } from '../../components/ui';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-300">{label}</span>{children}</label>;
}
function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${fieldClass} min-h-[88px] ${props.className ?? ''}`} />;
}

export default function EntrepriseSettings() {
  const { branding, setBranding } = useBranding();
  const [form, setForm] = useState<SocieteParametres>(branding);
  const [saved, setSaved] = useState(false);

  useEffect(() => { setForm(branding); }, [branding]);

  const save = () => {
    setBranding({
      ...form,
      videoZone1: 'simulation-recap',
      videoZone2: 'simulation-recap',
      videoZone3: 'simulation-recap',
    });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
  };

  const set = (k: keyof SocieteParametres, v: string | number) => setForm((f) => ({ ...f, [k]: v }));
  const setLogoSize = (size: LogoSize) => {
    const preset = LOGO_SIZE_PRESETS[size];
    setForm((f) => ({ ...f, logoSize: size, logoWidth: preset.width, logoMargin: preset.margin }));
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-lg font-black tracking-tight text-white">Paramètres de l’entreprise</p>
        <p className="mt-1 text-sm text-slate-400">Ces informations alimentent le branding, les propositions, factures et documents.</p>
      </div>

      <Card className="p-5 sm:p-6">
        <p className="mb-4 text-sm font-bold text-white">Identité</p>
        <div className="grid grid-cols-1 gap-3">
          <Field label="Nom commercial"><input value={form.nomCommercial} onChange={(e) => set('nomCommercial', e.target.value)} className={fieldClass} /></Field>
          <Field label="Adresse"><input value={form.adresse} onChange={(e) => set('adresse', e.target.value)} className={fieldClass} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Code postal"><input value={form.codePostal} onChange={(e) => set('codePostal', e.target.value)} className={fieldClass} /></Field>
            <Field label="Ville"><input value={form.ville} onChange={(e) => set('ville', e.target.value)} className={fieldClass} /></Field>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Téléphone"><input value={form.telephone} onChange={(e) => set('telephone', e.target.value)} className={fieldClass} /></Field>
            <Field label="Email"><input value={form.email} onChange={(e) => set('email', e.target.value)} className={fieldClass} /></Field>
          </div>
          <Field label="Site web"><input value={form.siteWeb} onChange={(e) => set('siteWeb', e.target.value)} className={fieldClass} /></Field>
          <Field label="URL du logo"><input value={form.logoUrl} onChange={(e) => set('logoUrl', e.target.value)} className={fieldClass} placeholder="https://..." /></Field>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Position du logo">
              <select value={form.logoPosition ?? 'top-left'} onChange={(e) => set('logoPosition', e.target.value)} className={fieldClass}>
                <option value="top-left">Haut gauche</option>
                <option value="top-center">Haut centre</option>
                <option value="top-right">Haut droite</option>
                <option value="bottom-left">Bas gauche</option>
                <option value="bottom-center">Bas centre</option>
                <option value="bottom-right">Bas droite</option>
                <option value="none">Aucun logo</option>
              </select>
            </Field>
            <Field label="Taille du logo">
              <select value={resolveLogoSize(form)} onChange={(e) => setLogoSize(e.target.value as LogoSize)} className={fieldClass}>
                <option value="xs">Très petite</option>
                <option value="sm">Petite</option>
                <option value="md">Moyenne</option>
                <option value="lg">Grande</option>
                <option value="xl">Très grande</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex items-center gap-3">
              <span className="text-sm font-semibold text-slate-300">Couleur primaire</span>
              <input type="color" value={form.couleurPrimaire} onChange={(e) => set('couleurPrimaire', e.target.value)} className="h-10 w-16 cursor-pointer rounded-xl border border-white/10 bg-transparent" />
              <span className="text-xs text-slate-500">{form.couleurPrimaire}</span>
            </label>
            <label className="flex items-center gap-3">
              <span className="text-sm font-semibold text-slate-300">Couleur secondaire</span>
              <input type="color" value={form.couleurSecondaire ?? '#0F172A'} onChange={(e) => set('couleurSecondaire', e.target.value)} className="h-10 w-16 cursor-pointer rounded-xl border border-white/10 bg-transparent" />
              <span className="text-xs text-slate-500">{form.couleurSecondaire ?? '#0F172A'}</span>
            </label>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
            <p className="mb-2 text-xs font-semibold text-slate-400">Aperçu identité</p>
            <div className="relative h-28 rounded-lg border border-white/10 bg-slate-950/50 overflow-hidden">
              {form.logoUrl && (form.logoPosition ?? 'top-left') !== 'none' ? (
                <img src={form.logoUrl} alt="Logo" style={{ width: LOGO_SIZE_PRESETS[resolveLogoSize(form)].width, position: 'absolute',
                  top: (form.logoPosition ?? 'top-left').startsWith('top') ? LOGO_SIZE_PRESETS[resolveLogoSize(form)].margin : undefined,
                  bottom: (form.logoPosition ?? 'top-left').startsWith('bottom') ? LOGO_SIZE_PRESETS[resolveLogoSize(form)].margin : undefined,
                  left: (form.logoPosition ?? 'top-left').endsWith('left') ? LOGO_SIZE_PRESETS[resolveLogoSize(form)].margin : (form.logoPosition ?? 'top-left').endsWith('center') ? '50%' : undefined,
                  right: (form.logoPosition ?? 'top-left').endsWith('right') ? LOGO_SIZE_PRESETS[resolveLogoSize(form)].margin : undefined,
                  transform: (form.logoPosition ?? 'top-left').endsWith('center') ? 'translateX(-50%)' : undefined }} />
              ) : (
                <div className="absolute inset-0 grid place-items-center text-xs text-slate-500">Aucun logo affiché</div>
              )}
              <div className="absolute bottom-2 left-3 text-sm font-bold" style={{ color: form.couleurPrimaire }}>{form.nomCommercial || 'Mon organisation'}</div>
            </div>
          </div>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <p className="mb-4 text-sm font-bold text-white">Informations légales</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="SIRET"><input value={form.siret ?? ''} onChange={(e) => set('siret', e.target.value)} className={fieldClass} /></Field>
          <Field label="TVA intracommunautaire"><input value={form.tvaIntracom ?? ''} onChange={(e) => set('tvaIntracom', e.target.value)} className={fieldClass} /></Field>
          <Field label="Forme juridique"><input value={form.formeJuridique ?? ''} onChange={(e) => set('formeJuridique', e.target.value)} className={fieldClass} /></Field>
          <Field label="Capital social"><input value={form.capitalSocial ?? ''} onChange={(e) => set('capitalSocial', e.target.value)} className={fieldClass} /></Field>
          <Field label="RCS / RM"><input value={form.rcs ?? ''} onChange={(e) => set('rcs', e.target.value)} className={fieldClass} /></Field>
          <Field label="IBAN"><input value={form.iban ?? ''} onChange={(e) => set('iban', e.target.value)} className={fieldClass} /></Field>
          <Field label="BIC"><input value={form.bic ?? ''} onChange={(e) => set('bic', e.target.value)} className={fieldClass} /></Field>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <p className="mb-2 text-sm font-bold text-white">Médias (URLs externes)</p>
        <p className="mb-4 text-xs text-slate-400">Ajoutez précisément 3 URLs d’images et 3 URLs de vidéos. Le stockage d’URLs externes est requis pour préserver la performance de la plateforme (pas d’upload lourd dans la base/app).</p>
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">Nos partenaires (images)</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Position">
                <select value={String(form.simulationPartnersSide ?? form.simulationMediaSide ?? 'right')} onChange={(e) => set('simulationPartnersSide', e.target.value)} className={fieldClass}>
                  <option value="left">À gauche</option>
                  <option value="right">À droite</option>
                </select>
              </Field>
              <Field label="Taille">
                <select value={String(form.simulationPartnersSize ?? 'medium')} onChange={(e) => set('simulationPartnersSize', e.target.value)} className={fieldClass}>
                  <option value="small">Petit</option>
                  <option value="medium">Moyen</option>
                  <option value="large">Grand</option>
                </select>
              </Field>
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">Vidéo commerciale</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Position">
                <select value={String(form.simulationVideoSide ?? form.simulationMediaSide ?? 'right')} onChange={(e) => set('simulationVideoSide', e.target.value)} className={fieldClass}>
                  <option value="left">À gauche</option>
                  <option value="right">À droite</option>
                </select>
              </Field>
              <Field label="Taille">
                <select value={String(form.simulationVideoSize ?? 'medium')} onChange={(e) => set('simulationVideoSize', e.target.value)} className={fieldClass}>
                  <option value="small">Petit</option>
                  <option value="medium">Moyen</option>
                  <option value="large">Grand</option>
                </select>
              </Field>
            </div>
          </div>
        </div>
        <p className="mb-4 text-[11px] text-slate-500">Petit = compact, Moyen = équilibré, Grand = large. Le questionnaire reste prioritaire et lisible.</p>
        <div className="grid grid-cols-1 gap-4">
          {[1, 2, 3].map((n) => {
            const urlKey = `imageUrl${n}` as keyof SocieteParametres;
            const zoneKey = `imageZone${n}` as keyof SocieteParametres;
            return (
              <div key={`img-${n}`} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">Image {n}</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={`URL image ${n}`}><input value={String(form[urlKey] ?? '')} onChange={(e) => set(urlKey, e.target.value)} placeholder="https://..." className={fieldClass} /></Field>
                  <Field label="Zone prédéfinie">
                    <select value={String(form[zoneKey] ?? 'none')} onChange={(e) => set(zoneKey, e.target.value as MediaZone)} className={fieldClass}>
                      {IMAGE_MEDIA_ZONES.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}
                    </select>
                  </Field>
                </div>
              </div>
            );
          })}
          {[1, 2, 3].map((n) => {
            const urlKey = `videoUrl${n}` as keyof SocieteParametres;
            const pageKey = `videoPage${n}` as keyof SocieteParametres;
            return (
              <div key={`vid-${n}`} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">Vidéo {n}</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={`URL vidéo ${n}`}><input value={String(form[urlKey] ?? '')} onChange={(e) => set(urlKey, e.target.value)} placeholder="https://..." className={fieldClass} /></Field>
                  <Field label="Afficher dans le questionnaire">
                    <select value={String(form[pageKey] ?? 'none')} onChange={(e) => set(pageKey, e.target.value)} className={fieldClass}>
                      {SIMULATION_VIDEO_PAGE_OPTIONS.map((opt) => <option key={opt.id} value={opt.id}>{opt.label}</option>)}
                    </select>
                  </Field>
                </div>
                <p className="mt-2 text-[11px] text-slate-500">Lien conservé. Choisissez la page de simulation (1 à 6) pour afficher la miniature au vendeur ; "Ne pas afficher" masque l'emplacement sur le questionnaire. L'affichage récapitulatif existant reste inchangé.</p>
              </div>
            );
          })}
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <p className="mb-4 text-sm font-bold text-white">Mentions & conditions de facturation</p>
        <div className="grid grid-cols-1 gap-3">
          <Field label="Mentions légales (PDF/documents)"><TextArea value={form.mentionsLegales ?? ''} onChange={(e) => set('mentionsLegales', e.target.value)} /></Field>
          <Field label="Conditions de paiement"><TextArea value={form.conditionsPaiement ?? ''} onChange={(e) => set('conditionsPaiement', e.target.value)} /></Field>
          <Field label="Pénalités de retard"><TextArea value={form.penalitesRetard ?? ''} onChange={(e) => set('penalitesRetard', e.target.value)} /></Field>
          <Field label="Indemnité de recouvrement"><TextArea value={form.indemniteRecouvrement ?? ''} onChange={(e) => set('indemniteRecouvrement', e.target.value)} /></Field>
          <Field label="Conditions devis/proposition"><TextArea value={form.conditionsDevis ?? ''} onChange={(e) => set('conditionsDevis', e.target.value)} /></Field>
          <Field label="Texte d'autorisation de recontact (case consentement)">
            <TextArea value={form.texteConsentementContact ?? ''} onChange={(e) => set('texteConsentementContact', e.target.value)} placeholder="Ex. J'autorise {entreprise} à me recontacter au sujet de mon projet." />
            <span className="mt-1 block text-[11px] text-slate-500">Utilisez {'{entreprise}'} pour insérer automatiquement le nom de votre organisation. Laissez vide pour utiliser le texte par défaut.</span>
          </Field>
        </div>
      </Card>

      <div className="flex items-center gap-3">
        <Button icon={saved ? Building2 : Save} onClick={save} className="justify-center">
          {saved ? 'Enregistré' : 'Enregistrer'}
        </Button>
        {saved && <span className="text-xs font-semibold text-emerald-300">Paramètres mis à jour.</span>}
      </div>
      <p className="text-xs text-slate-500">Les paramètres sont stockés localement et synchronisés dans le service (`companies/{'{companyId}'}`) quand le service est configuré. Les médias utilisent des URLs externes pour préserver les performances.</p>
    </div>
  );
}
