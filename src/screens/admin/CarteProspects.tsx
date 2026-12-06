import { useEffect, useMemo, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, FileText, MapPin, RefreshCw, Users, Wifi, WifiOff } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { useAuth } from '../../state/AuthContext';
import { Badge, Button, Card, fieldClass } from '../../components/ui';
import { STATUT_COLORS, STATUT_LABELS, subscribePassages, persistPassage, type Passage, type StatutPassage } from '../../lib/prospection';
import { geocodeAddress, isValidCoords } from '../../lib/geocode';
import { fetchAppointments } from '../../lib/appointments';
import { fetchProposals } from '../../lib/proposals';
import { fetchSales } from '../../lib/sales';
import { fetchCommerciaux, subscribeCommerciaux, type Commercial } from '../../lib/admin';
import { updateCommercialPresence } from '../../lib/tracking';
import { SOLUTION_LABEL, type Appointment, type Proposal, type Sale, type Simulation, type SimulationStatut } from '../../types';

function prospectPin(color: string) {
  return L.divIcon({
    className: 'mdwn-pin',
    html: `<div style="width:14px;height:14px;border-radius:50%;background:${color};border:2px solid #090B10;box-shadow:0 0 0 3px ${color}44;"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });
}

function simulationPin(color: string) {
  return L.divIcon({
    className: 'mdwn-sim-pin',
    html: `<div style="width:20px;height:20px;border-radius:6px;background:${color};border:2px solid #090B10;box-shadow:0 0 0 3px ${color}44;display:flex;align-items:center;justify-content:center;color:#090B10;font-weight:900;font-size:10px;font-family:sans-serif;">S</div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });
}

function passagePin(color: string) {
  return L.divIcon({
    className: 'mdwn-passage-pin',
    html: `<div style="width:11px;height:11px;border-radius:2px;transform:rotate(45deg);background:${color};border:2px solid #090B10;box-shadow:0 0 0 2px ${color}55;"></div>`,
    iconSize: [11, 11],
    iconAnchor: [5, 5],
  });
}

function commercialPin(initials: string, online: boolean) {
  const bg = online ? '#10B981' : '#64748B';
  const ring = online ? '#10B98166' : '#64748B44';
  return L.divIcon({
    className: 'mdwn-comm-pin',
    html: `<div style="width:28px;height:28px;border-radius:50%;background:${bg};border:2px solid #ffffff;box-shadow:0 0 0 4px ${ring};display:flex;align-items:center;justify-content:center;color:#04120c;font-weight:900;font-size:11px;font-family:sans-serif;">${initials}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

const PROSPECT_STATUS_COLOR: Record<string, string> = {
  nouveau: '#94A3B8',
  'a-contacter': '#94A3B8',
  contacte: '#22C55E',
  qualifie: '#22C55E',
  'simulation-effectuee': '#22C55E',
  'devis-envoye': '#22C55E',
  negociation: '#22C55E',
  'rendez-vous': '#3B82F6',
  'a-rappeler': '#94A3B8',
  gagne: '#8B5CF6',
  signe: '#8B5CF6',
  perdu: '#EF4444',
};

const SIM_STATUT_LABELS: Record<SimulationStatut, string> = {
  'en-cours': 'En cours',
  'enregistrée': 'Enregistrée',
  'proposition-envoyee': 'Proposition envoyée',
};

function getSimulationColor(sim: Simulation): string {
  if (sim.statutVente === 'acceptee') return '#8B5CF6';
  if (sim.statutVente === 'refusee') return '#EF4444';
  if (sim.statut === 'proposition-envoyee') return '#22C55E';
  if (sim.statut === 'enregistrée') return '#3B82F6';
  return '#F59E0B';
}

function getSimulationStatusLabel(sim: Simulation): string {
  const base = SIM_STATUT_LABELS[sim.statut] ?? sim.statut;
  if (sim.statutVente === 'acceptee') return `${base} · Vente acceptée`;
  if (sim.statutVente === 'refusee') return `${base} · Refusée`;
  if (sim.statutVente === 'en-attente') return `${base} · En attente`;
  if (sim.statutVente === 'a-recontacter') return `${base} · À recontacter`;
  return base;
}

function MapAutoFit({ points, fitSignal }: { points: Array<[number, number]>; fitSignal: number }) {
  const map = useMap();
  const initialFittedRef = useRef(false);

  useEffect(() => {
    if (points.length === 0) return;
    if (!initialFittedRef.current || fitSignal > 0) {
      initialFittedRef.current = true;
      if (points.length === 1) {
        map.setView(points[0], 13);
      } else {
        const bounds = L.latLngBounds(points.map((pt) => L.latLng(pt[0], pt[1])));
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 });
      }
    }
  }, [points, fitSignal, map]);

  return null;
}

export default function CarteProspects() {
  const { prospects, simulations, updateProspect, updateSimulation } = useApp();
  const { user } = useAuth();
  const cid = user?.companyId ?? user?.societeId;

  const [commerciaux, setCommerciaux] = useState<Commercial[]>([]);
  const [passages, setPassages] = useState<Passage[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);

  const [commercialFilter, setCommercialFilter] = useState<string>('tous');
  const [simStatutFilter, setSimStatutFilter] = useState<'tous' | SimulationStatut>('tous');
  const [passageStatut, setPassageStatut] = useState<'tous' | StatutPassage>('tous');
  const [layers, setLayers] = useState({ commerciaux: true, simulations: true, prospects: true, passages: true });

  const [selected, setSelected] = useState<{ type: 'commercial' | 'simulation' | 'prospect' | 'passage'; data: any } | null>(null);
  const [fitSignal, setFitSignal] = useState(0);
  const [gpsUpdating, setGpsUpdating] = useState(false);
  const [gpsFeedback, setGpsFeedback] = useState<string | null>(null);
  const geocodeTriedRef = useRef<Set<string>>(new Set());

  const reloadAll = async () => {
    const [comms, appts, props, sls] = await Promise.all([
      fetchCommerciaux(cid).catch(() => []),
      fetchAppointments(cid).catch(() => []),
      fetchProposals(cid).catch(() => []),
      fetchSales(cid).catch(() => []),
    ]);
    setCommerciaux(comms);
    setAppointments(appts);
    setProposals(props);
    setSales(sls);
  };

  useEffect(() => {
    const uPassages = subscribePassages(setPassages, cid);
    const uComms = subscribeCommerciaux(setCommerciaux, cid);
    void reloadAll();
    const timer = window.setInterval(() => {
      void fetchCommerciaux(cid).then(setCommerciaux).catch(() => {});
    }, 15_000);
    return () => {
      uPassages();
      uComms();
      window.clearInterval(timer);
    };
  }, [cid]);

  // Geocode prospects, simulations, and passages lacking valid GPS coordinates
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      for (const p of prospects) {
        if (cancelled) return;
        if (isValidCoords(p.lat, p.lng)) continue;
        const addr = [p.adresse, p.codePostal, p.commune || p.ville].filter(Boolean).join(', ').trim();
        if (!addr || geocodeTriedRef.current.has('prospect:' + p.id)) continue;
        geocodeTriedRef.current.add('prospect:' + p.id);
        const geo = await geocodeAddress(addr);
        if (cancelled) return;
        if (geo) updateProspect(p.id, { lat: geo.lat, lng: geo.lng, locationStatus: 'ok' } as any);
        else updateProspect(p.id, { locationStatus: 'unavailable' } as any);
      }
      for (const s of simulations) {
        if (cancelled) return;
        if (isValidCoords(s.lat, s.lng)) continue;
        const linkedProspect = prospects.find((p) => p.id === s.prospectId || p.simulationId === s.id);
        if (linkedProspect && isValidCoords(linkedProspect.lat, linkedProspect.lng)) {
          updateSimulation(s.id, { lat: linkedProspect.lat, lng: linkedProspect.lng, locationStatus: 'ok' });
          continue;
        }
        const addr = [s.client?.adresse, s.client?.codePostal, s.client?.ville].filter(Boolean).join(', ').trim();
        if (!addr || geocodeTriedRef.current.has('sim:' + s.id)) continue;
        geocodeTriedRef.current.add('sim:' + s.id);
        const geo = await geocodeAddress(addr);
        if (cancelled) return;
        if (geo) updateSimulation(s.id, { lat: geo.lat, lng: geo.lng, locationStatus: 'ok' });
        else updateSimulation(s.id, { locationStatus: 'unavailable' });
      }
      for (const pg of passages) {
        if (cancelled) return;
        if (isValidCoords(pg.lat, pg.lng)) continue;
        const addr = (pg.adresse || '').trim();
        if (!addr || geocodeTriedRef.current.has('passage:' + pg.id)) continue;
        geocodeTriedRef.current.add('passage:' + pg.id);
        const geo = await geocodeAddress(addr);
        if (cancelled) return;
        if (geo) void persistPassage({ ...pg, lat: geo.lat, lng: geo.lng });
      }
    })();
    return () => { cancelled = true; };
  }, [prospects, simulations, passages]);

  // Map commercial identifiers (userId, membership id, email) -> display name & canonical commercial key
  const commercialLookup = useMemo(() => {
    const byKey = new Map<string, Commercial>();
    for (const c of commerciaux) {
      byKey.set(c.id, c);
      if (c.userId) byKey.set(c.userId, c);
      if (c.email) byKey.set(c.email.toLowerCase(), c);
    }
    return byKey;
  }, [commerciaux]);

  const resolveCommercialName = (idOrEmail?: string | null, fallbackName?: string): string => {
    if (idOrEmail) {
      const c = commercialLookup.get(idOrEmail) || commercialLookup.get(String(idOrEmail).toLowerCase());
      if (c) return `${c.prenom} ${c.nom}`.trim() || c.email || c.id;
    }
    return fallbackName || idOrEmail || 'Non assigné';
  };

  const matchesCommercial = (itemOwnerIds: Array<string | null | undefined>, filterKey: string): boolean => {
    if (filterKey === 'tous') return true;
    const selectedComm = commerciaux.find((c) => c.id === filterKey || c.userId === filterKey);
    const candidateKeys = new Set<string>([filterKey]);
    if (selectedComm) {
      candidateKeys.add(selectedComm.id);
      if (selectedComm.userId) candidateKeys.add(selectedComm.userId);
      if (selectedComm.email) candidateKeys.add(selectedComm.email.toLowerCase());
    }
    return itemOwnerIds.some((id) => id && (candidateKeys.has(id) || candidateKeys.has(id.toLowerCase())));
  };

  const commercialOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const c of commerciaux) {
      const key = c.userId || c.id;
      seen.set(key, `${c.prenom} ${c.nom}`.trim() || c.email || key);
    }
    for (const s of simulations) {
      const id = s.assignedTo || s.ownerId || s.createdBy;
      if (id && !commercialLookup.has(id) && !seen.has(id)) {
        seen.set(id, `Commercial (${id.slice(0, 6)})`);
      }
    }
    for (const p of passages) {
      if (p.commercialId && !commercialLookup.has(p.commercialId) && !seen.has(p.commercialId)) {
        seen.set(p.commercialId, p.commercialNom || p.commercialId);
      }
    }
    return Array.from(seen.entries()).map(([id, label]) => ({ id, label }));
  }, [commerciaux, simulations, passages, commercialLookup]);

  const commercialStats = useMemo(() => {
    return commerciaux.map((c) => {
      const keys = [c.userId, c.id, c.email].filter(Boolean) as string[];
      const simCount = simulations.filter((s) => matchesCommercial([s.assignedTo, s.ownerId, s.createdBy], c.userId || c.id)).length;
      const passageCount = passages.filter((pg) => matchesCommercial([pg.commercialId, pg.ownerId], c.userId || c.id)).length;
      const prospectCount = prospects.filter((pr) => matchesCommercial([pr.assignedTo, pr.ownerId, pr.createdBy], c.userId || c.id)).length;
      const hasGps = isValidCoords(c.lastLat, c.lastLng);
      const online = Boolean(c.isOnline && c.lastSeenAt && Date.now() - c.lastSeenAt < 2 * 60 * 1000);
      return { c, keys, simCount, passageCount, prospectCount, hasGps, online };
    });
  }, [commerciaux, simulations, passages, prospects]);

  const filteredSimulations = useMemo(() => {
    return simulations.filter((s) => {
      if (simStatutFilter !== 'tous' && s.statut !== simStatutFilter) return false;
      return matchesCommercial([s.assignedTo, s.ownerId, s.createdBy], commercialFilter);
    });
  }, [simulations, simStatutFilter, commercialFilter, commerciaux]);

  const simulationMarkers = useMemo(() => {
    return filteredSimulations
      .map((s) => {
        const linkedProspect = prospects.find((p) => p.id === s.prospectId || p.simulationId === s.id);
        const lat = isValidCoords(s.lat, s.lng) ? s.lat : (linkedProspect && isValidCoords(linkedProspect.lat, linkedProspect.lng) ? linkedProspect.lat : null);
        const lng = isValidCoords(s.lat, s.lng) ? s.lng : (linkedProspect && isValidCoords(linkedProspect.lat, linkedProspect.lng) ? linkedProspect.lng : null);
        if (!isValidCoords(lat, lng)) return null;
        const color = getSimulationColor(s);
        const commercialNom = resolveCommercialName(s.assignedTo || s.ownerId || s.createdBy);
        const amount = Number(s.resultats?.[0]?.coutInstallationEuros ?? s.resultats?.[0]?.investissement ?? 0) || 0;
        return { s, coords: [lat, lng] as [number, number], color, commercialNom, amount, linkedProspect };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [filteredSimulations, prospects, commercialLookup]);

  const filteredPassages = useMemo(() => {
    return passages.filter((p) => {
      if (passageStatut !== 'tous' && p.statut !== passageStatut) return false;
      return matchesCommercial([p.commercialId, p.ownerId], commercialFilter);
    });
  }, [passages, passageStatut, commercialFilter, commerciaux]);

  const mappablePassages = useMemo(
    () => filteredPassages.filter((p) => isValidCoords(p.lat, p.lng)),
    [filteredPassages],
  );

  const prospectMarkers = useMemo(() => {
    return prospects
      .filter((p) => matchesCommercial([p.assignedTo, p.ownerId, p.createdBy], commercialFilter))
      .map((p) => {
        if (!isValidCoords(p.lat, p.lng)) return null;
        const coords: [number, number] = [Number(p.lat), Number(p.lng)];
        const sim = simulations.find((s) => s.id === p.simulationId || s.prospectId === p.id);
        const color = PROSPECT_STATUS_COLOR[p.statut] ?? '#94A3B8';
        const pPassages = passages.filter((x) => x.prospectId === p.id || (x.adresse && p.adresse && x.adresse.toLowerCase().includes(p.adresse.toLowerCase().slice(0, 12))));
        const lastPassage = [...pPassages].sort((a, b) => b.createdAt - a.createdAt)[0];
        const rdv = appointments.filter((a) => a.prospectId === p.id);
        const prop = proposals.filter((pr) => pr.prospectId === p.id || (p.simulationId && pr.simulationId === p.simulationId));
        const sale = sales.filter((s2) => s2.prospectId === p.id || (p.simulationId && s2.simulationId === p.simulationId));
        const commercialNom = resolveCommercialName(p.assignedTo || p.ownerId || p.createdBy);
        return { p, sim, coords, color, pPassages, lastPassage, rdv, prop, sale, commercialNom };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [prospects, simulations, passages, appointments, proposals, sales, commercialFilter, commercialLookup]);

  const commercialMarkers = useMemo(() => {
    return commercialStats
      .filter((cs) => cs.hasGps && matchesCommercial([cs.c.userId, cs.c.id, cs.c.email], commercialFilter))
      .map((cs) => {
        const initials = `${(cs.c.prenom || cs.c.email || '?')[0] ?? '?'}${(cs.c.nom || '')[0] ?? ''}`.toUpperCase();
        return {
          ...cs,
          initials,
          coords: [cs.c.lastLat as number, cs.c.lastLng as number] as [number, number],
        };
      });
  }, [commercialStats, commercialFilter, commerciaux]);

  const allPoints = useMemo(() => {
    const pts: Array<[number, number]> = [];
    if (layers.commerciaux) commercialMarkers.forEach((m) => pts.push(m.coords));
    if (layers.simulations) simulationMarkers.forEach((m) => pts.push(m.coords));
    if (layers.prospects) prospectMarkers.forEach((m) => pts.push(m.coords));
    if (layers.passages) mappablePassages.forEach((m) => pts.push([m.lat as number, m.lng as number]));
    return pts;
  }, [layers, commercialMarkers, simulationMarkers, prospectMarkers, mappablePassages]);

  const pushMyGpsNow = () => {
    if (!user) return;
    if (!navigator.geolocation) {
      setGpsFeedback('Géolocalisation non supportée sur ce navigateur.');
      return;
    }
    setGpsUpdating(true);
    setGpsFeedback(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await updateCommercialPresence(user, {
          isOnline: true,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
        await reloadAll();
        setGpsUpdating(false);
        setGpsFeedback(`Position GPS enregistrée (${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}).`);
      },
      (err) => {
        setGpsUpdating(false);
        setGpsFeedback(err.code === err.PERMISSION_DENIED ? 'Autorisation GPS refusée par le navigateur.' : 'Position GPS indisponible.');
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const onlineCount = commercialStats.filter((x) => x.online).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-lg font-black tracking-tight text-white">Carte commerciale, GPS & simulations</p>
          <p className="mt-1 text-sm text-slate-400">
            Suivi temps réel des commerciaux (connectés/déconnectés), portes toquées, prospects et intégralité des simulations ({simulations.length}).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="green">{onlineCount} connecté(s)</Badge>
          <Badge tone="blue">{filteredSimulations.length} simulation(s)</Badge>
          <Badge tone="gold">{mappablePassages.length} porte(s) toquée(s) GPS</Badge>
          <Button size="sm" variant="secondary" icon={Crosshair} onClick={pushMyGpsNow} disabled={gpsUpdating}>
            {gpsUpdating ? 'GPS…' : 'Actualiser ma position'}
          </Button>
          <Button size="sm" variant="secondary" icon={RefreshCw} onClick={() => { void reloadAll(); setFitSignal((n) => n + 1); }}>
            Actualiser
          </Button>
        </div>
      </div>

      {gpsFeedback && (
        <p className="rounded-xl border border-sky-400/20 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-200">{gpsFeedback}</p>
      )}

      {/* Filtres commerciaux, couches et statuts */}
      <Card className="p-4 flex flex-col gap-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-400">Filtrer par commercial</span>
            <select
              value={commercialFilter}
              onChange={(e) => setCommercialFilter(e.target.value)}
              className={fieldClass}
              aria-label="Filtrer par commercial"
            >
              <option value="tous">Tous les commerciaux ({commercialOptions.length})</option>
              {commercialOptions.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-400">Statut des simulations</span>
            <select
              value={simStatutFilter}
              onChange={(e) => setSimStatutFilter(e.target.value as any)}
              className={fieldClass}
              aria-label="Filtrer par statut de simulation"
            >
              <option value="tous">Toutes les simulations ({simulations.length})</option>
              <option value="en-cours">En cours</option>
              <option value="enregistrée">Enregistrée</option>
              <option value="proposition-envoyee">Proposition envoyée</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-slate-400">Statut des portes toquées</span>
            <select
              value={passageStatut}
              onChange={(e) => setPassageStatut(e.target.value as any)}
              className={fieldClass}
              aria-label="Filtrer par statut de passage"
            >
              <option value="tous">Tous les passages ({passages.length})</option>
              {(Object.keys(STATUT_LABELS) as StatutPassage[]).map((st) => (
                <option key={st} value={st}>{STATUT_LABELS[st]}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-400 mr-1">Couches :</span>
          {([
            ['commerciaux', `Commerciaux (${commercialMarkers.length}/${commercialStats.length})`, Users],
            ['simulations', `Simulations (${simulationMarkers.length}/${filteredSimulations.length})`, FileText],
            ['prospects', `Prospects (${prospectMarkers.length})`, MapPin],
            ['passages', `Portes toquées (${mappablePassages.length}/${filteredPassages.length})`, MapPin],
          ] as const).map(([key, label, Icon]) => {
            const active = layers[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => setLayers((l) => ({ ...l, [key]: !l[key] }))}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  active ? 'border-[#38BDF8]/50 bg-[#2563EB]/15 text-white' : 'border-white/10 bg-white/[0.03] text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden />
                {label}
              </button>
            );
          })}
          {allPoints.length > 0 && (
            <button
              type="button"
              onClick={() => setFitSignal((n) => n + 1)}
              className="ml-auto rounded-xl border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
            >
              Recentrer la carte
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-400">
          <span><span className="inline-block h-2.5 w-2.5 rounded-full bg-[#10B981] mr-1 align-middle" />Commercial connecté</span>
          <span><span className="inline-block h-2.5 w-2.5 rounded-full bg-[#64748B] mr-1 align-middle" />Commercial déconnecté (dernière position)</span>
          <span><span className="inline-block h-2.5 w-2.5 rounded bg-[#F59E0B] mr-1 align-middle" />Sim. en cours</span>
          <span><span className="inline-block h-2.5 w-2.5 rounded bg-[#3B82F6] mr-1 align-middle" />Sim. enregistrée</span>
          <span><span className="inline-block h-2.5 w-2.5 rounded bg-[#22C55E] mr-1 align-middle" />Proposition envoyée</span>
          <span><span className="inline-block h-2.5 w-2.5 rounded bg-[#8B5CF6] mr-1 align-middle" />Vente acceptée / gagné</span>
          <span><span className="inline-block h-2.5 w-2.5 rounded bg-[#EF4444] mr-1 align-middle" />Refusé / perdu</span>
        </div>
      </Card>

      <Card className="overflow-hidden p-1">
        <div className="mdwn-map overflow-hidden rounded-[1.25rem]" style={{ height: 460 }}>
          <MapContainer center={[43.3, 5.9]} zoom={7} style={{ height: '100%', width: '100%' }}>
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap" />
            <MapAutoFit points={allPoints} fitSignal={fitSignal} />

            {layers.commerciaux && commercialMarkers.map(({ c, initials, coords, online, simCount, passageCount, prospectCount }) => (
              <Marker
                key={`comm-${c.id}`}
                position={coords}
                icon={commercialPin(initials, online)}
                eventHandlers={{ click: () => setSelected({ type: 'commercial', data: { c, online, simCount, passageCount, prospectCount } }) }}
              >
                <Popup>
                  <div className="text-sm min-w-[210px]">
                    <p className="font-bold">{c.prenom} {c.nom}</p>
                    <p>{online ? 'Connecté en ligne' : 'Déconnecté — dernière position connue'}</p>
                    <p>Dernière position : {c.lastPositionAt ? new Date(c.lastPositionAt).toLocaleString('fr-FR') : '—'}</p>
                    <p>Simulations : {simCount} · Portes toquées : {passageCount} · Prospects : {prospectCount}</p>
                  </div>
                </Popup>
              </Marker>
            ))}

            {layers.simulations && simulationMarkers.map(({ s, coords, color, commercialNom, amount }) => (
              <Marker
                key={`sim-${s.id}`}
                position={coords}
                icon={simulationPin(color)}
                eventHandlers={{ click: () => setSelected({ type: 'simulation', data: { s, commercialNom, amount } }) }}
              >
                <Popup>
                  <div className="text-sm min-w-[220px]">
                    <p className="font-bold">Simulation · {s.client.prenom} {s.client.nom}</p>
                    <p>{[s.client.adresse, s.client.codePostal, s.client.ville].filter(Boolean).join(' ') || 'Adresse non renseignée'}</p>
                    <p>Statut : {getSimulationStatusLabel(s)}</p>
                    <p>Commercial : {commercialNom}</p>
                    <p>Solutions : {(s.solutions ?? []).map((sol) => SOLUTION_LABEL[sol] || sol).join(', ') || '—'}</p>
                    <p>Montant estimé : {amount > 0 ? `${Math.round(amount).toLocaleString('fr-FR')} € HT` : '—'}</p>
                    <p className="text-[11px] text-slate-500">Mis à jour : {new Date(s.updatedAt).toLocaleString('fr-FR')}</p>
                  </div>
                </Popup>
              </Marker>
            ))}

            {layers.prospects && prospectMarkers.map(({ p, sim, coords, color, pPassages, lastPassage, rdv, prop, sale, commercialNom }) => (
              <Marker
                key={`prospect-${p.id}`}
                position={coords}
                icon={prospectPin(color)}
                eventHandlers={{ click: () => setSelected({ type: 'prospect', data: { p, sim, pPassages, lastPassage, rdv, prop, sale, commercialNom } }) }}
              >
                <Popup>
                  <div className="text-sm min-w-[220px]">
                    <p className="font-bold">{p.prenom} {p.nom}</p>
                    <p>{[p.adresse, p.codePostal, p.commune || p.ville].filter(Boolean).join(' ')}</p>
                    <p>Tél: {p.telephone || '—'}</p>
                    <p>Commercial: {commercialNom}</p>
                    <p>Statut: {p.statut}</p>
                    <p>Portes toquées: {pPassages.length} {lastPassage ? `(dernier: ${new Date(lastPassage.createdAt).toLocaleDateString('fr-FR')})` : ''}</p>
                    <p>RDV: {rdv.length} · Propositions: {prop.length} · Ventes: {sale.length}</p>
                  </div>
                </Popup>
              </Marker>
            ))}

            {layers.passages && mappablePassages.map((p) => {
              const commName = resolveCommercialName(p.commercialId || p.ownerId, p.commercialNom);
              return (
                <Marker
                  key={`passage-${p.id}`}
                  position={[p.lat as number, p.lng as number]}
                  icon={passagePin(STATUT_COLORS[p.statut])}
                  eventHandlers={{ click: () => setSelected({ type: 'passage', data: { ...p, commercialNom: commName } }) }}
                >
                  <Popup>
                    <div className="text-sm min-w-[190px]">
                      <p className="font-bold">Porte toquée · {p.adresse}</p>
                      <p>Statut : {STATUT_LABELS[p.statut]}</p>
                      <p>Commercial : {commName}</p>
                      <p>{new Date(p.createdAt).toLocaleString('fr-FR')}</p>
                      {p.note && <p className="mt-1">{p.note}</p>}
                      {p.photo && <img src={p.photo} alt="" style={{ marginTop: 6, width: '100%', maxHeight: 120, objectFit: 'cover', borderRadius: 8 }} />}
                    </div>
                  </Popup>
                </Marker>
              );
            })}
          </MapContainer>
        </div>
      </Card>

      {selected && (
        <Card className="p-4 sm:p-5 border-[#38BDF8]/30">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-bold text-white">
              {selected.type === 'commercial' ? 'Détail du commercial' : selected.type === 'simulation' ? 'Détail de la simulation' : selected.type === 'passage' ? 'Détail de la porte toquée' : 'Détail du prospect'}
            </p>
            <button type="button" onClick={() => setSelected(null)} className="text-xs text-slate-400 hover:text-white">Fermer</button>
          </div>
          {selected.type === 'commercial' && (() => {
            const { c, online, simCount, passageCount, prospectCount } = selected.data;
            return (
              <div className="mt-3 grid gap-2 text-sm text-slate-300 sm:grid-cols-2">
                <p><span className="text-slate-500">Commercial :</span> {c.prenom} {c.nom}</p>
                <p><span className="text-slate-500">Statut :</span> <Badge tone={online ? 'green' : 'neutral'}>{online ? 'Connecté' : 'Déconnecté'}</Badge></p>
                <p><span className="text-slate-500">Email :</span> {c.email || '—'}</p>
                <p><span className="text-slate-500">Zone :</span> {c.zone || '—'}</p>
                <p><span className="text-slate-500">Dernière position GPS :</span> {c.lastPositionAt ? new Date(c.lastPositionAt).toLocaleString('fr-FR') : 'Non enregistrée'}</p>
                <p><span className="text-slate-500">Coordonnées :</span> {isValidCoords(c.lastLat, c.lastLng) ? `${c.lastLat.toFixed(5)}, ${c.lastLng.toFixed(5)}` : '—'}</p>
                <p className="sm:col-span-2"><span className="text-slate-500">Activité :</span> {simCount} simulation(s) · {passageCount} porte(s) toquée(s) · {prospectCount} prospect(s)</p>
              </div>
            );
          })()}
          {selected.type === 'simulation' && (() => {
            const { s, commercialNom, amount } = selected.data as { s: Simulation; commercialNom: string; amount: number };
            return (
              <div className="mt-3 grid gap-2 text-sm text-slate-300 sm:grid-cols-2">
                <p><span className="text-slate-500">Client :</span> {s.client.prenom} {s.client.nom}</p>
                <p><span className="text-slate-500">Téléphone :</span> {s.client.telephone || '—'}</p>
                <p><span className="text-slate-500">Adresse :</span> {[s.client.adresse, s.client.codePostal, s.client.ville].filter(Boolean).join(' ') || '—'}</p>
                <p><span className="text-slate-500">Commercial :</span> {commercialNom}</p>
                <p><span className="text-slate-500">Statut :</span> {getSimulationStatusLabel(s)}</p>
                <p><span className="text-slate-500">Montant :</span> {amount > 0 ? `${Math.round(amount).toLocaleString('fr-FR')} € HT` : '—'}</p>
                <p><span className="text-slate-500">Solutions :</span> {(s.solutions ?? []).map((sol) => SOLUTION_LABEL[sol] || sol).join(', ') || '—'}</p>
                <p><span className="text-slate-500">Mis à jour :</span> {new Date(s.updatedAt).toLocaleString('fr-FR')}</p>
              </div>
            );
          })()}
          {selected.type === 'passage' && (() => {
            const p = selected.data as Passage;
            return (
              <div className="mt-3 grid gap-2 text-sm text-slate-300 sm:grid-cols-2">
                <p><span className="text-slate-500">Adresse :</span> {p.adresse}</p>
                <p><span className="text-slate-500">Statut :</span> <span style={{ color: STATUT_COLORS[p.statut] }}>{STATUT_LABELS[p.statut]}</span></p>
                <p><span className="text-slate-500">Commercial :</span> {p.commercialNom}</p>
                <p><span className="text-slate-500">Date :</span> {new Date(p.createdAt).toLocaleString('fr-FR')}</p>
                <p className="sm:col-span-2"><span className="text-slate-500">Note :</span> {p.note || '—'}</p>
                {p.photo && <img src={p.photo} alt="Photo passage" className="mt-2 h-40 w-full rounded-xl border border-white/10 object-cover sm:col-span-2" />}
              </div>
            );
          })()}
          {selected.type === 'prospect' && (() => {
            const d = selected.data;
            const p = d.p;
            return (
              <div className="mt-3 grid gap-2 text-sm text-slate-300 sm:grid-cols-2">
                <p><span className="text-slate-500">Prospect :</span> {p.prenom} {p.nom}</p>
                <p><span className="text-slate-500">Téléphone :</span> {p.telephone || '—'}</p>
                <p><span className="text-slate-500">Adresse :</span> {[p.adresse, p.codePostal, p.commune || p.ville].filter(Boolean).join(' ') || '—'}</p>
                <p><span className="text-slate-500">Statut :</span> {p.statut}</p>
                <p><span className="text-slate-500">Commercial :</span> {d.commercialNom}</p>
                <p><span className="text-slate-500">Portes toquées :</span> {d.pPassages.length} {d.lastPassage ? `(dernier: ${new Date(d.lastPassage.createdAt).toLocaleDateString('fr-FR')})` : ''}</p>
                <p><span className="text-slate-500">RDV :</span> {d.rdv.length} · Propositions : {d.prop.length} · Ventes : {d.sale.length}</p>
                <p><span className="text-slate-500">Simulation :</span> {d.sim?.resultats?.[0]?.coutInstallationEuros?.toLocaleString('fr-FR') ?? '—'} €</p>
              </div>
            );
          })()}
        </Card>
      )}

      {/* Tableau récapitulatif des commerciaux (connectés/déconnectés, GPS, simulations, portes toquées) */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <p className="text-sm font-bold text-white">Commerciaux — statut, positions GPS & activité</p>
            <p className="text-xs text-slate-400">Liaison comptes/identifiants, état connecté/déconnecté, horodatage GPS, simulations et portes toquées.</p>
          </div>
          <Badge tone="neutral">{commercialStats.length} compte(s)</Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-white/10 text-left text-xs text-slate-500">
                <th className="py-2 pr-3">Commercial</th>
                <th className="py-2 pr-3">Connexion</th>
                <th className="py-2 pr-3">Position GPS</th>
                <th className="py-2 pr-3">Horodatage position</th>
                <th className="py-2 pr-3">Simulations</th>
                <th className="py-2 pr-3">Portes toquées</th>
                <th className="py-2">Prospects</th>
              </tr>
            </thead>
            <tbody>
              {commercialStats.map(({ c, simCount, passageCount, prospectCount, hasGps, online }) => (
                <tr key={c.id} className="border-b border-white/[0.06]">
                  <td className="py-2.5 pr-3">
                    <button
                      type="button"
                      onClick={() => setCommercialFilter(c.userId || c.id)}
                      className="text-left font-semibold text-white hover:text-[#7DD3FC]"
                    >
                      {`${c.prenom} ${c.nom}`.trim() || c.email}
                    </button>
                    <p className="text-[11px] text-slate-500">{c.email} · {c.zone || 'Zone non définie'}</p>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${
                      online ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300' : 'border-white/10 bg-white/[0.04] text-slate-400'
                    }`}>
                      {online ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                      {online ? 'Connecté' : 'Déconnecté'}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 text-xs text-slate-300">
                    {hasGps ? `${(c.lastLat as number).toFixed(4)}, ${(c.lastLng as number).toFixed(4)}` : 'Non reçue'}
                  </td>
                  <td className="py-2.5 pr-3 text-xs text-slate-400">
                    {c.lastPositionAt ? new Date(c.lastPositionAt).toLocaleString('fr-FR') : (c.lastSeenAt ? `Vu ${new Date(c.lastSeenAt).toLocaleString('fr-FR')}` : '—')}
                  </td>
                  <td className="py-2.5 pr-3 font-bold text-[#7DD3FC]">{simCount}</td>
                  <td className="py-2.5 pr-3 font-bold text-emerald-300">{passageCount}</td>
                  <td className="py-2.5 text-slate-300">{prospectCount}</td>
                </tr>
              ))}
              {commercialStats.length === 0 && (
                <tr><td colSpan={7} className="py-4 text-slate-500">Aucun commercial enregistré dans l’entreprise.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <p className="text-xs text-slate-500">
        {simulationMarkers.length}/{filteredSimulations.length} simulation(s) géolocalisée(s) · {prospectMarkers.length}/{prospects.length} prospect(s) géolocalisé(s) · {mappablePassages.length}/{filteredPassages.length} porte(s) toquée(s) GPS · {commercialMarkers.length}/{commercialStats.length} commercial(aux) avec position GPS.
      </p>
    </div>
  );
}
