import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, ChevronLeft, ChevronRight, MapPin, Phone, User } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { useAuth } from '../state/AuthContext';
import { useBranding } from '../state/BrandingContext';
import { Badge, Button, Card, EmptyState, PageHeader, fieldClass } from '../components/ui';
import { saveAppointment, createAppointment, subscribeAppointments } from '../lib/appointments';
import type { Appointment } from '../types';
import { CalendarActions } from '../components/CalendarActions';

function splitName(full: string) {
  const parts = (full || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { prenom: '—', nom: '—' };
  if (parts.length === 1) return { prenom: parts[0], nom: '—' };
  return { prenom: parts[0], nom: parts.slice(1).join(' ') };
}

function startOfWeek(d: Date) {
  const date = new Date(d);
  const day = (date.getDay() + 6) % 7; // Monday=0
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - day);
  return date;
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function fmtDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('fr-FR', { weekday: 'short', day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

const DAY_LABELS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

export default function EnCours() {
  const { prospects } = useApp();
  const { user } = useAuth();
  const { branding } = useBranding();
  const cid = user?.companyId ?? user?.societeId;
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [weekOffset, setWeekOffset] = useState(0);
  const [selected, setSelected] = useState<Date>(() => { const d = new Date(); d.setHours(0,0,0,0); return d; });
  const [form, setForm] = useState({ prenom: '', nom: '', date: '', adresse: '', objet: '' });

  useEffect(() => {
    const unsub = subscribeAppointments((items) => { setAppointments(items as any); setLoading(false); }, cid);
    return unsub;
  }, [cid]);

  const upcoming = useMemo(
    () => appointments
      .filter((a) => a.statut === 'programme' || a.statut === 'confirme' || a.statut === 'a-reprogrammer')
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()),
    [appointments],
  );

  const weekStart = useMemo(() => {
    const d = startOfWeek(new Date());
    d.setDate(d.getDate() + weekOffset * 7);
    return d;
  }, [weekOffset]);

  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    return d;
  }), [weekStart]);

  const selectedDayAppointments = useMemo(() => upcoming.filter((a) => sameDay(new Date(a.date), selected)), [upcoming, selected]);

  const addAppointment = async () => {
    const prenom = form.prenom.trim();
    const nom = form.nom.trim();
    if (!prenom || !nom || !form.date) return;
    const clientNom = `${prenom} ${nom}`.trim();
    const a = createAppointment({
      clientNom,
      date: new Date(form.date).toISOString(),
      adresse: form.adresse.trim() || undefined,
      type: 'rdv',
      objet: form.objet.trim() || undefined,
      statut: 'programme',
      companyId: cid,
      ownerId: user?.id,
    });
    await saveAppointment(a);
    setForm({ prenom: '', nom: '', date: '', adresse: '', objet: '' });
  };

  const prospectById = useMemo(() => new Map(prospects.map((p) => [p.id, p])), [prospects]);

  return (
    <div className="min-h-full pb-16">
      <PageHeader
        eyebrow="Suivi commercial"
        title="Mes prochains rendez-vous"
        subtitle="Agenda visuel et suivi des rendez-vous clients, isolé par organisation."
        icon={CalendarClock}
        logoUrl={branding.logoUrl && branding.logoPosition !== 'none' ? branding.logoUrl : undefined}
        companyName={branding.nomCommercial || undefined}
        actions={<Badge tone="blue">{upcoming.length} RDV à venir</Badge>}
      />

      <main className="mx-auto max-w-6xl px-5 pt-6 grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-base font-bold text-white">Planning interactif</p>
              <p className="text-xs text-slate-400">Sélectionnez un jour pour voir les rendez-vous.</p>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setWeekOffset((w) => w - 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-300 hover:text-white" aria-label="Semaine précédente"><ChevronLeft className="h-4 w-4" /></button>
              <button type="button" onClick={() => { setWeekOffset(0); const d = new Date(); d.setHours(0,0,0,0); setSelected(d); }} className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white">Aujourd’hui</button>
              <button type="button" onClick={() => setWeekOffset((w) => w + 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-300 hover:text-white" aria-label="Semaine suivante"><ChevronRight className="h-4 w-4" /></button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-7 gap-2">
            {weekDays.map((d, i) => {
              const active = sameDay(d, selected);
              const count = upcoming.filter((a) => sameDay(new Date(a.date), d)).length;
              const isToday = sameDay(d, new Date());
              return (
                <button
                  key={d.toISOString()}
                  type="button"
                  onClick={() => setSelected(d)}
                  className={`rounded-2xl border p-3 text-left transition ${active ? 'border-[#00E5FF]/35 bg-[#00E5FF]/10' : 'border-white/[0.08] bg-white/[0.02] hover:border-white/20'}`}
                >
                  <p className={`text-[11px] font-semibold uppercase tracking-wider ${active ? 'text-[#7DD3FC]' : 'text-slate-500'}`}>{DAY_LABELS[i]}</p>
                  <p className={`mt-1 text-lg font-black ${active ? 'text-white' : 'text-slate-200'}`}>{d.getDate()}</p>
                  <div className="mt-2 flex items-center gap-1">
                    {count > 0 ? <span className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold ${active ? 'bg-[#00E5FF] text-[#031018]' : 'bg-white/10 text-slate-200'}`}>{count}</span> : <span className="h-5" />}
                    {isToday && <span className="text-[10px] text-[#7DD3FC]">Auj.</span>}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-6">
            <p className="text-sm font-bold text-white">Rendez-vous du {selected.toLocaleDateString('fr-FR', { weekday: 'long', day: '2-digit', month: 'long' })}</p>
            <div className="mt-3 flex flex-col gap-3">
              {selectedDayAppointments.map((a) => {
                const { prenom, nom } = splitName(a.clientNom);
                const prospect = a.prospectId ? prospectById.get(a.prospectId) : undefined;
                const adresse = a.adresse || [prospect?.adresse, prospect?.codePostal, prospect?.ville || prospect?.commune].filter(Boolean).join(' ') || '—';
                return (
                  <div key={a.id} className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="grid gap-2 sm:grid-cols-2 sm:gap-x-6">
                        <p className="text-sm text-slate-400"><span className="font-semibold text-slate-200">Nom :</span> {nom}</p>
                        <p className="text-sm text-slate-400"><span className="font-semibold text-slate-200">Prénom :</span> {prenom}</p>
                        <p className="text-sm text-slate-400"><span className="font-semibold text-slate-200">Date :</span> {fmtDate(a.date)}</p>
                        <p className="text-sm text-slate-400"><span className="font-semibold text-slate-200">Adresse :</span> {adresse}</p>
                        <p className="text-sm text-slate-400"><span className="font-semibold text-slate-200">Type :</span> {(a as any).canal === 'adresse' ? 'Rendez-vous / passage sur place' : 'Par téléphone'}</p>
                      </div>
                      <Badge tone={a.statut === 'confirme' ? 'green' : 'blue'}>{a.statut}</Badge>
                    </div>
                    {a.objet && <p className="mt-2 text-xs text-slate-500">Objet : {a.objet}</p>}
                    <div className="mt-3"><CalendarActions appointment={a} /></div>
                  </div>
                );
              })}
              {!loading && selectedDayAppointments.length === 0 && (
                <EmptyState icon={CalendarClock} title="Aucun rendez-vous ce jour" description="Sélectionnez un autre jour ou ajoutez un rendez-vous." />
              )}
            </div>
          </div>
        </Card>

        <div className="flex flex-col gap-4">
          <Card className="p-5 sm:p-6">
            <p className="text-base font-bold text-white">Ajouter un rendez-vous</p>
            <p className="mt-1 text-xs text-slate-400">Renseignez les informations client pour planifier un prochain rendez-vous.</p>
            <div className="mt-4 grid gap-3">
              <div className="grid grid-cols-2 gap-3">
                <input className={fieldClass} placeholder="Prénom" value={form.prenom} onChange={(e) => setForm({ ...form, prenom: e.target.value })} />
                <input className={fieldClass} placeholder="Nom" value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} />
              </div>
              <input className={fieldClass} type="datetime-local" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              <input className={fieldClass} placeholder="Adresse du client" value={form.adresse} onChange={(e) => setForm({ ...form, adresse: e.target.value })} />
              <input className={fieldClass} placeholder="Objet (optionnel)" value={form.objet} onChange={(e) => setForm({ ...form, objet: e.target.value })} />
              <Button onClick={() => void addAppointment()} disabled={!form.prenom.trim() || !form.nom.trim() || !form.date}>Planifier le rendez-vous</Button>
            </div>
          </Card>

          <Card className="p-5 sm:p-6">
            <p className="text-base font-bold text-white">Prochains rendez-vous</p>
            <div className="mt-4 flex flex-col gap-3">
              {upcoming.slice(0, 8).map((a) => {
                const { prenom, nom } = splitName(a.clientNom);
                const prospect = a.prospectId ? prospectById.get(a.prospectId) : undefined;
                const adresse = a.adresse || [prospect?.adresse, prospect?.codePostal, prospect?.ville || prospect?.commune].filter(Boolean).join(' ') || '—';
                return (
                  <div key={a.id} className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-white flex items-center gap-2"><User className="h-4 w-4 text-[#7DD3FC]" />{prenom} {nom}</p>
                        <p className="text-xs text-slate-400"><CalendarClock className="mr-1 inline h-3.5 w-3.5" />{fmtDate(a.date)}</p>
                        <p className="text-xs text-slate-400"><MapPin className="mr-1 inline h-3.5 w-3.5" />{adresse}</p>
                        <p className="text-xs text-slate-400">{(a as any).canal === 'adresse' ? 'Rendez-vous / passage sur place' : 'Par téléphone'}</p>
                      </div>
                      <Badge tone={a.statut === 'confirme' ? 'green' : 'blue'}>{a.statut}</Badge>
                    </div>
                    {prospect?.telephone && <a href={`tel:${prospect.telephone.replace(/\s/g, '')}`} className="mt-3 inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:text-white"><Phone className="h-3.5 w-3.5" />Appeler</a>}
                    <div className="mt-3"><CalendarActions appointment={a} /></div>
                  </div>
                );
              })}
              {!loading && upcoming.length === 0 && <EmptyState icon={CalendarClock} title="Aucun rendez-vous à venir" description="Planifiez votre prochain rendez-vous client." />}
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
