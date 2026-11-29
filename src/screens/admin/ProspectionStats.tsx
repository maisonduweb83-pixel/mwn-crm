import { MapPin } from 'lucide-react';
import { fetchPassages, passagesParStatut, passagesParCommercial, STATUT_LABELS, STATUT_COLORS } from '../../lib/prospection';
import { Badge, Card, StatCard } from '../../components/ui';

export default function ProspectionStats() {
  const passages = fetchPassages();
  const parStatut = passagesParStatut();
  const parCommercial = passagesParCommercial();
  const qualifies = parStatut.interesse + parStatut['rendez-vous'];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-lg font-black tracking-tight text-white">Prospection terrain — statistiques</p>
        <p className="mt-1 text-sm text-slate-400">Suivi des passages, des leads qualifiés et de l’activité par commercial.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Passages total" value={passages.length} icon={MapPin} tone="blue" />
        <StatCard label="Leads qualifiés" value={qualifies} tone="green" hint="Intéressés + rendez-vous" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <p className="text-sm font-bold text-white">Par statut</p>
          <div className="mt-4 flex flex-col gap-3">
            {(Object.keys(parStatut) as (keyof typeof parStatut)[]).map((s) => (
              <div key={s} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm text-slate-300">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: STATUT_COLORS[s] }} />
                  {STATUT_LABELS[s]}
                </div>
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-bold text-white tabular-nums">{parStatut[s]}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <p className="text-sm font-bold text-white">Par commercial</p>
          <div className="mt-4 flex flex-col gap-3">
            {parCommercial.map((c) => (
              <div key={c.nom} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-slate-300">{c.nom}</span>
                <Badge tone="blue">{c.count}</Badge>
              </div>
            ))}
            {parCommercial.length === 0 && <p className="text-sm text-slate-500">Aucun passage.</p>}
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <p className="text-sm font-bold text-white">Carte des passages</p>
        <div className="mdwn-map mt-3 overflow-hidden rounded-2xl border border-white/10" style={{ height: 300 }}>
          <iframe
            title="Carte des passages terrain"
            src="https://www.openstreetmap.org/export/embed.html?bbox=5.5,42.9,6.8,43.6&layer=mapnik"
            className="h-full w-full border-0"
          />
        </div>
        <p className="mt-2 text-xs text-slate-500">{passages.length} passage(s). Positionnement via GPS lors de l’enregistrement.</p>
      </Card>
    </div>
  );
}
