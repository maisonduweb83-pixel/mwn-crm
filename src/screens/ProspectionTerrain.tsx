import { useEffect, useMemo, useState } from 'react';
import { Camera, MapPin, Trash2 } from 'lucide-react';
import { useAuth } from '../state/AuthContext';
import { useBranding } from '../state/BrandingContext';
import { deletePassage, fetchPassages, persistPassage, STATUT_COLORS, STATUT_LABELS, subscribePassages, uploadPassagePhoto, type Passage, type StatutPassage } from '../lib/prospection';
import { genId } from '../lib/storage';
import { updateCommercialPresence } from '../lib/tracking';
import { Badge, Button, Card, EmptyState, PageHeader, fieldClass } from '../components/ui';
import { toUserFacingMessage } from '../lib/userErrors';

async function compressImage(file: File): Promise<{ dataUrl: string; uploadFile: File }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Lecture image impossible'));
    reader.onload = () => resolve(reader.result as string);
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onerror = () => reject(new Error('Image invalide'));
    i.onload = () => resolve(i);
    i.src = dataUrl;
  });
  const max = 1600;
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale);
  const h = Math.round(img.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dataUrl, uploadFile: file };
  ctx.drawImage(img, 0, 0, w, h);
  const compressed = canvas.toDataURL('image/jpeg', 0.82);
  const blob = await (await fetch(compressed)).blob();
  const uploadFile = new File([blob], (file.name.replace(/\.[^.]+$/, '') || 'photo') + '.jpg', { type: 'image/jpeg' });
  return { dataUrl: compressed, uploadFile };
}

export default function ProspectionTerrain() {
  const { user } = useAuth();
  const { branding } = useBranding();
  const [passages, setPassages] = useState<Passage[]>(() => fetchPassages());
  const [statut, setStatut] = useState<StatutPassage>('sans-reponse');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [adresse, setAdresse] = useState('');
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const unsub = subscribePassages(setPassages, user?.companyId ?? user?.societeId);
    return unsub;
  }, [user?.companyId, user?.societeId]);

  const counts = useMemo(() => {
    const c: Record<StatutPassage, number> = { 'sans-reponse': 0, interesse: 0, 'rendez-vous': 0, refus: 0, 'deja-equipe': 0 };
    for (const p of passages) c[p.statut]++;
    return c;
  }, [passages]);
  const leadsQualifies = counts.interesse + counts['rendez-vous'];

  const geolocate = () => {
    if (!navigator.geolocation) { setFeedback('Géolocalisation non disponible. Vous pouvez saisir l’adresse manuellement.'); return; }
    setGeoLoading(true);
    setFeedback(null);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const coords = { lat: p.coords.latitude, lng: p.coords.longitude };
        setPos(coords);
        setGeoLoading(false);
        if (user) {
          void updateCommercialPresence(user, { isOnline: true, lat: coords.lat, lng: coords.lng, accuracy: p.coords.accuracy });
        }
      },
      () => { setGeoLoading(false); setFeedback('Position GPS indisponible. Vous pouvez enregistrer avec une adresse manuelle.'); },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const onPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!/^image\/(png|jpe?g|webp)$/i.test(f.type)) { setFeedback('Format non supporté. Utilisez PNG ou JPG.'); return; }
    try {
      const { dataUrl, uploadFile } = await compressImage(f);
      setPhoto(dataUrl);
      setPhotoFile(uploadFile);
      setFeedback(null);
    } catch {
      setFeedback('Impossible de traiter l’image.');
    }
  };

  const save = async () => {
    if (!pos && !adresse.trim()) { setFeedback('Saisissez une adresse ou récupérez la position GPS (repli autorisé).'); return; }
    setSaving(true);
    try {
      const id = genId();
      let photoUrl = photo;
      let photoPath: string | undefined;
      if (photoFile) {
        const uploaded = await uploadPassagePhoto(id, photoFile);
        if (uploaded) { photoUrl = uploaded.url; photoPath = uploaded.path; }
      }
      const p: Passage = {
        id,
        commercialId: user?.id ?? 'anon',
        commercialNom: `${user?.prenom ?? ''} ${user?.nom ?? ''}`.trim() || user?.email || 'Commercial',
        lat: pos?.lat ?? null,
        lng: pos?.lng ?? null,
        adresse: adresse.trim() || (pos ? `${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}` : 'Adresse non renseignée'),
        statut,
        note: note.trim(),
        photo: photoUrl,
        photoPath,
        companyId: user?.companyId ?? user?.societeId,
        ownerId: user?.id,
        createdAt: Date.now(),
      };
      await persistPassage(p);
      setPassages(fetchPassages());
      if (user && pos) {
        void updateCommercialPresence(user, { isOnline: true, lat: pos.lat, lng: pos.lng });
      }
      setNote(''); setPhoto(''); setPhotoFile(null); setAdresse(''); setPos(null); setFeedback('Passage enregistré et synchronisé.');
    } catch (e) {
      setFeedback(toUserFacingMessage(e, "Impossible d'enregistrer ce passage. Vérifiez les informations puis réessayez."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm('Supprimer ce passage ?')) return;
    await deletePassage(id);
    setPassages(fetchPassages());
  };

  return (
    <div className="min-h-full pb-16">
      <PageHeader
        eyebrow="Mode terrain"
        title="Prospection terrain"
        subtitle="Enregistrez vos passages porte-à-porte, avec adresse/GPS, photo et statut. Synchronisation temps réel vers l’espace direction."
        icon={MapPin}
        logoUrl={branding.logoUrl && branding.logoPosition !== 'none' ? branding.logoUrl : undefined}
        companyName={branding.nomCommercial || undefined}
        actions={<Badge tone="blue">{passages.length} passage{passages.length > 1 ? 's' : ''}</Badge>}
      />

      <main className="mx-auto max-w-3xl px-5 pt-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 mb-4">
          <Card className="p-3"><p className="text-[11px] text-slate-500">Total</p><p className="text-xl font-black text-white">{passages.length}</p></Card>
          {(Object.keys(STATUT_LABELS) as StatutPassage[]).map((s) => (
            <Card key={s} className="p-3"><p className="text-[11px] text-slate-500">{STATUT_LABELS[s]}</p><p className="text-xl font-black" style={{ color: STATUT_COLORS[s] }}>{counts[s]}</p></Card>
          ))}
        </div>
        <p className="mb-4 text-xs text-slate-400">Leads qualifiés: <span className="font-semibold text-emerald-300">{leadsQualifies}</span></p>

        <Card className="p-5 sm:p-6">
          <p className="text-base font-bold text-white">Nouveau passage</p>
          <p className="mt-1 text-xs text-slate-500">Adresse ou GPS accepté (repli gracieux). Photo PNG/JPG. Données persistées et synchronisées.</p>

          <div className="mt-4 flex flex-col gap-4">
            <Button variant={pos ? 'secondary' : 'tech'} icon={MapPin} onClick={geolocate} disabled={geoLoading} className="w-full justify-center">
              {geoLoading ? 'Localisation…' : (pos ? `Position : ${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}` : 'Récupérer ma position GPS (optionnel)')}
            </Button>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-300">Adresse</span>
              <input placeholder="Ex. 12 rue de la République, Toulon" value={adresse} onChange={(e) => setAdresse(e.target.value)} className={fieldClass} />
            </label>

            <div>
              <p className="mb-2 text-xs font-semibold text-slate-300">Statut du passage</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {(Object.keys(STATUT_LABELS) as StatutPassage[]).map((s) => {
                  const active = statut === s;
                  return (
                    <button key={s} type="button" onClick={() => setStatut(s)} className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${active ? 'border-[#38BDF8]/50 bg-[#2563EB]/15 text-white' : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25'}`}>
                      <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ backgroundColor: STATUT_COLORS[s] }} />
                      {STATUT_LABELS[s]}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block">
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-300"><Camera className="h-3.5 w-3.5" aria-hidden /> Photo (PNG/JPG, optionnel)</span>
              <input type="file" accept="image/png,image/jpeg,image/jpg,image/webp" capture="environment" onChange={(e) => void onPhoto(e)} className={`${fieldClass} file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white`} />
              {photo && <img src={photo} alt="Aperçu du passage" className="mt-2 h-36 w-full rounded-xl border border-white/10 object-cover" />}
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-300">Note</span>
              <textarea placeholder="Informations utiles, contexte, prochaine action…" value={note} onChange={(e) => setNote(e.target.value)} className={fieldClass} rows={3} />
            </label>

            {feedback && <p className="rounded-xl border border-sky-400/20 bg-sky-500/10 p-3 text-xs font-semibold text-sky-200">{feedback}</p>}

            <Button onClick={() => void save()} className="w-full justify-center" size="lg" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer le passage'}</Button>
          </div>
        </Card>

        <div className="mt-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-bold text-white">Historique</p>
            <Badge tone="neutral">{passages.length}</Badge>
          </div>

          {passages.length === 0 ? (
            <EmptyState icon={MapPin} title="Aucun passage enregistré" description="Vos passages terrain apparaîtront ici après enregistrement." />
          ) : (
            <div className="flex flex-col gap-2">
              {passages.map((p) => (
                <Card key={p.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-bold text-white">{p.adresse}</p>
                        <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-bold text-slate-300">
                          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: STATUT_COLORS[p.statut] }} />
                          {STATUT_LABELS[p.statut]}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">{new Date(p.createdAt).toLocaleString('fr-FR')}{p.lat != null && p.lng != null ? ` · ${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}` : ' · GPS non renseigné'}</p>
                      {p.note && <p className="mt-2 text-xs leading-relaxed text-slate-400">{p.note}</p>}
                      {p.photo && <img src={p.photo} alt="" className="mt-2 h-20 w-32 rounded-lg border border-white/10 object-cover" />}
                    </div>
                    <Button variant="danger" size="sm" icon={Trash2} onClick={() => void remove(p.id)} aria-label="Supprimer le passage">
                      <span className="sr-only sm:not-sr-only">Suppr.</span>
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
