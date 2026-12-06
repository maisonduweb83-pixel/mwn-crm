import type { Appointment } from '../types';

function pad(n: number) { return String(n).padStart(2, '0'); }

function toUtcStamp(d: Date): string {
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

function escapeIcs(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

function getDates(a: Pick<Appointment, 'date'>) {
  const start = new Date(a.date);
  const safeStart = Number.isNaN(start.getTime()) ? new Date() : start;
  const end = new Date(safeStart.getTime() + 60 * 60 * 1000);
  return { start: safeStart, end };
}

function buildTitle(a: Pick<Appointment, 'clientNom' | 'objet' | 'type'>) {
  const base = a.objet?.trim() || `Rendez-vous ${a.clientNom}`;
  return base.includes(a.clientNom) ? base : `${base} — ${a.clientNom}`;
}

export function appointmentToGoogleCalendarUrl(a: Pick<Appointment, 'clientNom' | 'date' | 'adresse' | 'objet' | 'commentaire' | 'type'>): string {
  const { start, end } = getDates(a);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: buildTitle(a),
    dates: `${toUtcStamp(start)}/${toUtcStamp(end)}`,
    details: a.commentaire || `Rendez-vous avec ${a.clientNom}`,
    location: a.adresse || '',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function downloadAppointmentIcs(a: Pick<Appointment, 'id' | 'clientNom' | 'date' | 'adresse' | 'objet' | 'commentaire' | 'type'>): void {
  const { start, end } = getDates(a);
  const uid = `${a.id || Date.now()}@mwn`;
  const title = buildTitle(a);
  const description = a.commentaire || `Rendez-vous avec ${a.clientNom}`;
  const location = a.adresse || '';
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MWN//Plateforme Energie//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${escapeIcs(uid)}`,
    `DTSTAMP:${toUtcStamp(new Date())}`,
    `DTSTART:${toUtcStamp(start)}`,
    `DTEND:${toUtcStamp(end)}`,
    `SUMMARY:${escapeIcs(title)}`,
    `DESCRIPTION:${escapeIcs(description)}`,
    `LOCATION:${escapeIcs(location)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `rdv-${(a.clientNom || 'client').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
