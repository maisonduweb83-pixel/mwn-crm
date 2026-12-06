import { Download } from 'lucide-react';
import { appointmentToGoogleCalendarUrl, downloadAppointmentIcs } from '../lib/calendar';
import type { Appointment } from '../types';

type CalAppointment = Pick<Appointment, 'id' | 'clientNom' | 'date' | 'adresse' | 'objet' | 'commentaire' | 'type'>;

export function CalendarActions({ appointment, compact = false }: { appointment: CalAppointment; compact?: boolean }) {
  const base = compact
    ? 'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition'
    : 'inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[11px] font-semibold transition';
  return (
    <div className="flex flex-wrap gap-2">
      <a
        href={appointmentToGoogleCalendarUrl(appointment)}
        target="_blank"
        rel="noopener noreferrer"
        className={`${base} border-[#4285F4]/30 bg-white/[0.06] text-white hover:bg-white/[0.1]`}
        title="Ajouter à Google Agenda"
      >
        <img src="/assets/google-calendar-logo.png" alt="" className="h-4 w-4 object-contain" aria-hidden />
        Google Agenda
      </a>
      <button
        type="button"
        onClick={() => downloadAppointmentIcs(appointment)}
        className={`${base} border-white/10 bg-white/[0.03] text-slate-300 hover:text-white`}
        title="Exporter au format .ics"
      >
        <Download className="h-3.5 w-3.5" aria-hidden />
        Exporter .ics
      </button>
    </div>
  );
}
