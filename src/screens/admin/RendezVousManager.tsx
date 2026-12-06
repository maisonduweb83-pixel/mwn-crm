import { useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, MapPin, Phone, Plus, RefreshCw } from 'lucide-react';
import { Card, Button, EmptyState, fieldClass, Badge } from '../../components/ui';
import { fetchAppointments, saveAppointment, createAppointment, subscribeAppointments } from '../../lib/appointments';
import { useAuth } from '../../state/AuthContext';
import type { Appointment, AppointmentStatus, AppointmentSuiviStatut, AppointmentCanal } from '../../types';
import { CalendarActions } from '../../components/CalendarActions';
import { toUserFacingMessage } from '../../lib/userErrors';

const STATUS: AppointmentStatus[] = ['programme', 'confirme', 'realise', 'annule', 'absent', 'a-reprogrammer'];
const SUIVI: Array<{ value: AppointmentSuiviStatut; label: string; cls: string }> = [
  { value: 'acceptee', label: 'Validé / Accepté', cls: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300' },
  { value: 'refusee', label: 'Refusé', cls: 'border-red-500/30 bg-red-500/15 text-red-300' },
  { value: 'en-attente', label: 'En attente', cls: 'border-sky-500/30 bg-sky-500/15 text-sky-300' },
  { value: 'a-recontacter', label: 'À recontacter', cls: 'border-sky-500/30 bg-sky-500/15 text-sky-300' },
];

export default function RendezVousManager() {
  const { user } = useAuth();
  const cid = user?.companyId ?? user?.societeId;
  const [items, setItems] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [form, setForm] = useState({ clientNom: '', date: '', type: 'rdv-commercial', objet: '', adresse: '', telephone: '', canal: 'telephone' as AppointmentCanal });

  useEffect(() => { const unsub = subscribeAppointments((items) => { setItems(items as any); setLoading(false); }, cid); return unsub; }, [cid]);
  const load = async () => { setLoading(true); try { setItems(await fetchAppointments(cid) as any); } finally { setLoading(false); } };

  const add = async () => {
    if (!form.clientNom.trim() || !form.date || saving) return;
    setSaving(true);
    setFeedback(null);
    try {
      await saveAppointment(createAppointment({
        clientNom: form.clientNom.trim(),
        date: new Date(form.date).toISOString(),
        heure: form.date.slice(11, 16) || undefined,
        type: form.type,
        objet: form.objet || undefined,
        adresse: form.adresse || undefined,
        telephone: form.telephone || undefined,
        canal: form.canal,
        companyId: cid,
        ownerId: user?.id,
      }));
      setForm({ clientNom: '', date: '', type: 'rdv-commercial', objet: '', adresse: '', telephone: '', canal: 'telephone' });
      setItems(await fetchAppointments(cid) as Appointment[]);
    } catch (error) {
      setFeedback(toUserFacingMessage(error, 'Impossible d’ajouter le rendez-vous. Vérifiez les informations puis réessayez.'));
    } finally { setSaving(false); }
  };

  const patch = async (a: Appointment, p: Partial<Appointment>) => {
    setFeedback(null);
    try {
      await saveAppointment({ ...a, ...p, updatedAt: Date.now() });
      setItems(await fetchAppointments(cid) as Appointment[]);
    } catch (error) {
      setFeedback(toUserFacingMessage(error, 'Impossible de mettre à jour le rendez-vous. Vérifiez les informations puis réessayez.'));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-3">
        <div><p className="text-lg font-black text-white">Rendez-vous</p><p className="text-sm text-slate-400">Suivi, validation Direction et rappels précis.</p></div>
        <Button variant="secondary" size="sm" icon={RefreshCw} onClick={() => void load()} disabled={loading}>{loading ? '...' : 'Actualiser'}</Button>
      </div>

      <Card className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
        <input className={fieldClass} placeholder="Client" value={form.clientNom} onChange={(e) => setForm({ ...form, clientNom: e.target.value })} />
        <input className={fieldClass} type="datetime-local" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
        <select className={fieldClass} value={form.canal} onChange={(e) => setForm({ ...form, canal: e.target.value as AppointmentCanal })}>
          <option value="telephone">Par téléphone</option>
          <option value="adresse">Rendez-vous à l'adresse</option>
        </select>
        <input className={fieldClass} placeholder="Objet" value={form.objet} onChange={(e) => setForm({ ...form, objet: e.target.value })} />
        <input className={fieldClass} placeholder="Téléphone" value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} />
        <input className={`${fieldClass} sm:col-span-2 xl:col-span-2`} placeholder="Adresse (auto-affichée si RDV à l'adresse)" value={form.adresse} onChange={(e) => setForm({ ...form, adresse: e.target.value })} />
        <Button icon={Plus} onClick={() => void add()} disabled={!form.clientNom.trim() || !form.date || saving}>{saving ? 'Ajout...' : 'Ajouter'}</Button>
      </Card>
      {feedback && <p role="alert" className="rounded-xl border border-red-400/20 bg-red-500/10 px-3 py-2 text-sm text-red-200">{feedback}</p>}

      <div className="flex flex-col gap-3">
        {items.map((a) => (
          <Card key={a.id} className="p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold text-white">{a.clientNom}</p>
                  {a.valideDirection && <Badge tone="green">Validé Direction</Badge>}
                  <Badge tone={a.qualifie ? 'green' : 'neutral'}>{a.qualifie ? 'Qualifié' : 'Non qualifié'}</Badge>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {new Date(a.date).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })} {a.objet ? `· ${a.objet}` : ''}
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1">
                    {a.canal === 'adresse' ? <MapPin className="h-3.5 w-3.5" /> : <Phone className="h-3.5 w-3.5" />}
                    {a.canal === 'adresse' ? "Rendez-vous à l'adresse" : 'Par téléphone'}
                  </span>
                  {a.canal === 'adresse' && a.adresse && <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1"><MapPin className="h-3.5 w-3.5" />{a.adresse}</span>}
                  {a.canal === 'telephone' && a.telephone && <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1"><Phone className="h-3.5 w-3.5" />{a.telephone}</span>}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <CalendarActions appointment={a} compact />
                <select className={`${fieldClass} max-w-[11rem] py-2 text-xs`} value={a.statut} onChange={(e) => void patch(a, { statut: e.target.value as AppointmentStatus })}>
                  {STATUS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>

            <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Suivi rendez-vous</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {SUIVI.map((opt) => (
                  <button key={opt.value} type="button" onClick={() => void patch(a, { suiviStatut: opt.value })} className={`rounded-lg border px-3 py-2 text-xs font-bold transition ${a.suiviStatut === opt.value ? opt.cls : 'border-white/10 bg-white/[0.03] text-slate-300 hover:text-white'}`}>{opt.label}</button>
                ))}
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <label className="text-xs text-slate-400">
                  Date et heure précises du rappel
                  <input type="datetime-local" className={`${fieldClass} mt-1`} value={a.rappelAt ? new Date(a.rappelAt).toISOString().slice(0,16) : ''} onChange={(e) => void patch(a, { rappelAt: e.target.value ? new Date(e.target.value).toISOString() : undefined })} />
                </label>
                <label className="text-xs text-slate-400">
                  Type d'échange
                  <select className={`${fieldClass} mt-1`} value={a.canal ?? 'telephone'} onChange={(e) => void patch(a, { canal: e.target.value as AppointmentCanal })}>
                    <option value="telephone">Par téléphone</option>
                    <option value="adresse">Rendez-vous à l'adresse</option>
                  </select>
                </label>
              </div>
              {a.canal === 'adresse' && (
                <div className="mt-2 text-xs text-slate-300">
                  <span className="font-semibold text-slate-400">Adresse : </span>
                  {a.adresse ? <button type="button" className="text-[#7DD3FC] hover:underline" onClick={() => navigator.clipboard?.writeText(a.adresse || '')}>{a.adresse} (cliquer pour copier)</button> : <span className="text-slate-500">Non renseignée</span>}
                </div>
              )}
              <textarea className={`${fieldClass} mt-2 min-h-[60px] text-xs`} placeholder="Description du suivi..." value={a.noteSuivi ?? ''} onChange={(e) => void patch(a, { noteSuivi: e.target.value })} />
              {a.rappelAt && <p className="mt-2 text-[11px] text-sky-300">Rappel prévu le {new Date(a.rappelAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</p>}
              <div className="mt-3 flex justify-end">
                <button type="button" onClick={() => void patch(a, { valideDirection: true, updatedAt: Date.now() })} className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/20">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Valider pour Direction
                </button>
              </div>
            </div>
          </Card>
        ))}
        {!loading && items.length === 0 && <EmptyState icon={CalendarClock} title="Aucun rendez-vous" description="Les rendez-vous créés apparaîtront ici." />}
      </div>
    </div>
  );
}
