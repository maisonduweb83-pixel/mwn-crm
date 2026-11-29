import { useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useApp } from '../../state/AppContext';
import { Badge, Card } from '../../components/ui';

const COORDS: Record<string, [number, number]> = {
  toulon: [43.1242, 5.928],
  hyeres: [43.1204, 6.1286],
  draguignan: [43.5378, 6.4658],
  frejus: [43.4333, 6.7333],
  marseille: [43.2965, 5.3698],
  aix: [43.5297, 5.4474],
  nice: [43.7102, 7.262],
  cannes: [43.5528, 7.0174],
  antibes: [43.5808, 7.1239],
};

function coordFor(commune: string): [number, number] {
  const key = commune.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  for (const k of Object.keys(COORDS)) {
    if (key.includes(k)) return COORDS[k];
  }
  return [43.1242, 5.928];
}

const icon = L.divIcon({
  className: 'mdwn-pin',
  html: '<div style="width:14px;height:14px;border-radius:50%;background:#38BDF8;border:2px solid #090B10;box-shadow:0 0 0 3px rgba(56,189,248,0.25);"></div>',
  iconSize: [14, 14],
});

export default function CarteProspects() {
  const { prospects, simulations } = useApp();
  const [filtreStatut, setFiltreStatut] = useState<string>('tous');

  const filtered = filtreStatut === 'tous' ? prospects : prospects.filter((p) => p.statut === filtreStatut);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-lg font-black tracking-tight text-white">Carte des prospects</p>
          <p className="mt-1 text-sm text-slate-400">Visualisez vos prospects par commune et statut.</p>
        </div>
        <Badge tone="blue">{filtered.length} affiché{filtered.length > 1 ? 's' : ''}</Badge>
      </div>

      <div className="flex flex-wrap gap-2">
        {['tous', 'nouveau', 'simulation-effectuee', 'rendez-vous', 'devis-envoye', 'signe', 'perdu'].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFiltreStatut(s)}
            className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${filtreStatut === s ? 'border-[#38BDF8]/50 bg-[#2563EB]/15 text-white' : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25'}`}
          >
            {s === 'tous' ? 'Tous' : s}
          </button>
        ))}
      </div>

      <Card className="overflow-hidden p-1">
        <div className="mdwn-map overflow-hidden rounded-[1.25rem]" style={{ height: 420 }}>
          <MapContainer center={[43.3, 5.9]} zoom={9} style={{ height: '100%', width: '100%' }}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap" />
            {filtered.map((p) => {
              const sim = simulations.find((s) => s.id === p.simulationId);
              const pos = coordFor(p.commune);
              return (
                <Marker key={p.id} position={pos} icon={icon}>
                  <Popup>
                    <div className="text-sm">
                      <p className="font-bold">{p.prenom} {p.nom}</p>
                      <p>{p.commune}</p>
                      <p>Statut : {p.statut}</p>
                      {sim && <p>Investissement : {sim.resultats?.[0]?.coutInstallationEuros?.toLocaleString('fr-FR') ?? '—'} €</p>}
                    </div>
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>
        </div>
      </Card>
      <p className="text-xs text-slate-500">{filtered.length} prospect(s) affiché(s). Positionnement approximatif par commune.</p>
    </div>
  );
}
