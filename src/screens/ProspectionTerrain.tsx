import { useState } from 'react';
import { Camera, MapPin, Trash2 } from 'lucide-react';
import { useAuth } from '../state/AuthContext';
import { fetchPassages, persistPassage, deletePassage, STATUT_LABELS, STATUT_COLORS, type StatutPassage, type Passage } from '../lib/prospection';
import { Badge, Button, Card, EmptyState, PageHeader, fieldClass } from '../components/ui';

export default function ProspectionTerrain() {
  const { user } = useAuth();
  const [passages, setPassages] = useState<Passage[]>(() => fetchPassages());
  const [statut, setStatut] = useState<StatutPassage>('sans-reponse');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState('');
  const [adresse, setAdresse] = useState('');
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const reload = () => setPassages(fetchPassages());

  const geolocate = () => {
    if (!navigator.geolocation) { setFeedback('Géolocalisation non disponible sur cet appareil.'); return; }
    setGeoLoading(true);
    setFeedback(null);
    navigator.geolocation.getCurrentPosition(
      (p) => { setPos({ lat: p.coords.latitude, lng: p.coords.longitude }); setGeoLoading(false); },
      () => { setGeoLoading(false); setFeedback('Impossible de récupérer la position. Vérifiez les autorisations GPS.'); },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const onPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => setPhoto(reader.result as string);
    reader.readAsDataURL(f);
  };

  const save = () => {
    if (!pos) { setFeedback('Récupérez d’abord la position GPS avant d’enregistrer.'); return; }
    const p: Passage = {
      id: 'pass_' + Math.random().toString(36).slice(2, 10),
      commercialId: user?.id ?? 'anon',
      commercialNom: `${user?.prenom ?? ''} ${user?.nom ?? ''}`.trim() || 'Commercial',
      lat: pos.lat,
      lng: pos.lng,
      adresse: adresse.trim() || `${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}`,
      statut,
      note: note.trim(),
      photo,
      createdAt: Date.now(),
    };
    persistPassage(p);
    reload();
    setNote(''); setPhoto(''); setAdresse(''); setPos(null); setFeedback(null);
  };

  const remove = (id: string) => { deletePassage(id); reload(); };

  return (
    <div className="min-h-full pb-16">
      <PageHeader
        eyebrow="Mode terrain"
        title="Prospection terrain"
        subtitle="Enregistrez vos passages porte-à-porte, avec position GPS, photo et statut."
        icon={MapPin}
        actions={<Badge tone="blue">{passages.length} passage{passages.length > 1 ? 's' : ''}</Badge>}
      />

      <main className="mx-auto max-w-3xl px-5 pt-6">
        <Card className="p-5 sm:p-6">
          <p className="text-base font-bold text-white">Nouveau passage</p>
          <p className="mt-1 text-xs text-slate-500">Les données sont enregistrées localement et synchronisables en mode cloud.</p>

          <div className="mt-4 flex flex-col gap-4">
            <Button
              variant={pos ? 'secondary' : 'tech'}
              icon={MapPin}
              onClick={geolocate}
              disabled={geoLoading}
              className="w-full justify-center"
            >
              {geoLoading ? 'Localisation…' : (pos ? `Position : ${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}` : 'Récupérer ma position GPS')}
            </Button>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-300">Adresse (optionnel)</span>
              <input placeholder="Ex. 12 rue de la République, Toulon" value={adresse} onChange={(e) => setAdresse(e.target.value)} className={fieldClass} />
            </label>

            <div>
              <p className="mb-2 text-xs font-semibold text-slate-300">Statut du passage</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {(Object.keys(STATUT_LABELS) as StatutPassage[]).map((s) => {
                  const active = statut === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setStatut(s)}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                        active
                          ? 'border-[#38BDF8]/50 bg-[#2563EB]/15 text-white'
                          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ backgroundColor: STATUT_COLORS[s] }} />
                      {STATUT_LABELS[s]}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block">
              <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <Camera className="h-3.5 w-3.5" aria-hidden /> Photo (optionnel)
              </span>
              <input type="file" accept="image/*" capture="environment" onChange={onPhoto} className={`${fieldClass} file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white`} />
              {photo && <img src={photo} alt="Aperçu du passage" className="mt-2 h-36 w-full rounded-xl border border-white/10 object-cover" />}
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-300">Note</span>
              <textarea placeholder="Informations utiles, contexte, prochaine action…" value={note} onChange={(e) => setNote(e.target.value)} className={fieldClass} rows={3} />
            </label>

            {feedback && <p className="rounded-xl border border-amber-400/20 bg-amber-500/10 p-3 text-xs font-semibold text-amber-200">{feedback}</p>}

            <Button onClick={save} className="w-full justify-center" size="lg">Enregistrer le passage</Button>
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
                      <p className="mt-1 text-xs text-slate-500">{new Date(p.createdAt).toLocaleString('fr-FR')}</p>
                      {p.note && <p className="mt-2 text-xs leading-relaxed text-slate-400">{p.note}</p>}
                      {p.photo && <img src={p.photo} alt="" className="mt-2 h-20 w-32 rounded-lg border border-white/10 object-cover" />}
                    </div>
                    <Button variant="danger" size="sm" icon={Trash2} onClick={() => remove(p.id)} aria-label="Supprimer le passage">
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
