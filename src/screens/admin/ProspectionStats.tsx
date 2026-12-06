import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../state/AuthContext';
import { MapPin } from 'lucide-react';
import { fetchPassages, subscribePassages, STATUT_LABELS, STATUT_COLORS, type Passage, type StatutPassage } from '../../lib/prospection';
import { Badge, Card, StatCard } from '../../components/ui';

export default function ProspectionStats() {
  const { user } = useAuth();
  const [passages, setPassages] = useState<Passage[]>(() => fetchPassages());

  useEffect(() => {
    const unsub = subscribePassages(setPassages, user?.companyId ?? user?.societeId);
    return unsub;
  }, [user?.companyId, user?.societeId]);

  const parStatut = useMemo(() => {
    const counts: Record<StatutPassage, number> = { 'sans-reponse': 0, interesse: 0, 'rendez-vous': 0, refus: 0, 'deja-equipe': 0 };
    for (const p of passages) counts[p.statut]++;
    return counts;
  }, [passages]);

  const parCommercial = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of passages) map.set(p.commercialNom || 'Inconnu', (map.get(p.commercialNom || 'Inconnu') ?? 0) + 1);
    return Array.from(map.entries()).map(([nom, count]) => ({ nom, count })).sort((a, b) => b.count - a.count);
  }, [passages]);

  const qualifies = parStatut.interesse + parStatut['rendez-vous'];
  const prospectsUniques = useMemo(() => {
    const keys = new Set(passages.map((p) => (p.adresse || '').trim().toLowerCase()).filter(Boolean));
    return keys.size;
  }, [passages]);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-lg font-black tracking-tight text-white">Prospection terrain — statistiques</p>
        <p className="mt-1 text-sm text-slate-400">Suivi des passages, des prospects uniques visités et de l’activité par commercial. Synchronisé en temps réel.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Total passages" value={passages.length} icon={MapPin} tone="blue" />
        <StatCard label="Prospects uniques" value={prospectsUniques} tone="neutral" hint="Adresses distinctes visitées" />
        <StatCard label="Leads qualifiés" value={qualifies} tone="green" hint="Intéressés + rendez-vous" />
        <StatCard label="Rendez-vous" value={parStatut['rendez-vous']} tone="gold" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <p className="text-sm font-bold text-white">Par statut</p>
          <div className="mt-4 flex flex-col gap-3">
            {(Object.keys(parStatut) as StatutPassage[]).map((s) => (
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
            {parCommercial.length === 0 && <p className="text-sm text-slate-500">Aucun passage enregistré.</p>}
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <p className="text-sm font-bold text-white">Résumé synchronisation</p>
        <p className="mt-2 text-sm text-slate-400">{passages.length} passage(s) enregistré(s). {prospectsUniques} prospect(s) unique(s) visité(s). Les données se mettent à jour automatiquement.</p>
        {passages.length === 0 && (
          <p className="mt-2 text-sm text-sky-300">Aucun passage remonté pour le moment. Vérifiez que les commerciaux enregistrent des passages terrain, que le service est configuré et que les règles le service autorisent la lecture de `prospection_passages` pour votre organisation.</p>
        )}
      </Card>
    </div>
  );
}
