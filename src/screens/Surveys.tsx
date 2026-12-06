import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowUpDown, ChevronRight, Download, Eraser, FileText, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { useAuth } from '../state/AuthContext';
import { useBranding } from '../state/BrandingContext';
import { BrandSlot } from '../components/BrandSlot';
import { getImageUrlForZone } from '../lib/branding';
import { SOLUTION_LABEL, type Simulation, type SimulationStatut, type StatutVenteProspect } from '../types';
import { genererPropositionPDF } from '../lib/pdf';
import { Badge, Button, Card, EmptyState, PageHeader, fieldClass } from '../components/ui';
import { CalendarActions } from '../components/CalendarActions';
import { toUserFacingMessage } from '../lib/userErrors';
import { subscribeSales } from '../lib/sales';
import { getValidatedSales } from '../lib/commercialMetrics';
import type { Sale } from '../types';

const STATUT_TONE: Record<SimulationStatut, 'amber' | 'blue' | 'green'> = {
  'en-cours': 'amber',
  'enregistrée': 'blue',
  'proposition-envoyee': 'green',
};

const STATUT_LABEL: Record<SimulationStatut, string> = {
  'en-cours': 'En cours',
  'enregistrée': 'Enregistrée',
  'proposition-envoyee': 'Proposition envoyée',
};

const VENTE_OPTIONS: Array<{ value: StatutVenteProspect; label: string; cls: string }> = [
  { value: 'acceptee', label: 'Validé / Accepté', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  { value: 'refusee', label: 'Refusé', cls: 'bg-red-500/15 text-red-300 border-red-500/30' },
  { value: 'en-attente', label: 'En attente', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  { value: 'a-recontacter', label: 'À recontacter', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
];

export function SimulationBadge({ statut, saleValidated = false }: { statut: SimulationStatut; saleValidated?: boolean }) {
  if (saleValidated) return <Badge tone="green">Vente validée</Badge>;
  return <Badge tone={STATUT_TONE[statut]}>{STATUT_LABEL[statut]}</Badge>;
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function Simulations() {
  const { simulations, go, deleteSimulation, createSimulation, updateSimulation } = useApp();
  const { user } = useAuth();
  const { branding } = useBranding();
  const [sales, setSales] = useState<Sale[]>([]);
  const cid = user?.companyId ?? user?.societeId;
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'date-desc' | 'date-asc' | 'alpha-asc' | 'alpha-desc'>('date-desc');
  const [dedupOpen, setDedupOpen] = useState(false);
  const [dedupSelected, setDedupSelected] = useState<string[]>([]);
  const [aSupprimer, setASupprimer] = useState<Simulation | null>(null);
  const scrollRef = useRef<number>(0);
  const validatedSaleSimulationIds = useMemo(
    () => new Set(getValidatedSales(sales).map((sale) => sale.simulationId).filter((id): id is string => Boolean(id))),
    [sales],
  );

  useEffect(() => {
    setSales([]);
    const unsubscribe = subscribeSales(setSales, cid);
    return unsubscribe;
  }, [cid]);
  useLayoutEffect(() => {
    const onScroll = () => { scrollRef.current = window.scrollY; };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = q
      ? simulations.filter((s) => `${s.client.prenom} ${s.client.nom} ${s.client.ville} ${s.client.codePostal} ${s.client.telephone} ${s.client.email ?? ''}`.toLowerCase().includes(q))
      : [...simulations];
    base.sort((a, b) => {
      if (sortBy === 'date-desc') return (b.updatedAt ?? 0) - (a.updatedAt ?? 0);
      if (sortBy === 'date-asc') return (a.updatedAt ?? 0) - (b.updatedAt ?? 0);
      const an = `${a.client.nom ?? ''} ${a.client.prenom ?? ''}`.trim().toLowerCase();
      const bn = `${b.client.nom ?? ''} ${b.client.prenom ?? ''}`.trim().toLowerCase();
      const cmp = an.localeCompare(bn, 'fr');
      return sortBy === 'alpha-asc' ? cmp : -cmp;
    });
    return base;
  }, [simulations, query, sortBy]);

  const dedupGroups = useMemo(() => {
    const norm = (v: unknown) => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
    const keyOf = (s: Simulation) => {
      const phone = norm(s.client.telephone).replace(/\D/g, '');
      const email = norm(s.client.email);
      const name = `${norm(s.client.nom)}|${norm(s.client.prenom)}`;
      const city = `${norm(s.client.codePostal)}|${norm(s.client.ville)}`;
      if (phone) return `p:${name}|${phone}`;
      if (email) return `e:${name}|${email}`;
      if (norm(s.client.nom) || norm(s.client.prenom)) return `n:${name}|${city}`;
      return '';
    };
    const map = new Map<string, Simulation[]>();
    for (const s of simulations) {
      const k = keyOf(s);
      if (!k) continue;
      const arr = map.get(k) ?? [];
      arr.push(s);
      map.set(k, arr);
    }
    return Array.from(map.values())
      .filter((g) => g.length > 1)
      .map((g) => [...g].sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0)));
  }, [simulations]);

  const dedupCandidates = useMemo(() => dedupGroups.flatMap((g) => g.slice(1)), [dedupGroups]);
  useLayoutEffect(() => { if (scrollRef.current > 0) window.scrollTo({ top: scrollRef.current, behavior: 'auto' }); }, [filtered]);

  const resume = (s: Simulation) => go({ name: 'wizard', simId: s.id });

  const nouvelle = () => {
    const sim = createSimulation();
    go({ name: 'wizard', simId: sim.id });
  };

  const setStatutVente = (s: Simulation, value: StatutVenteProspect) => {
    const patch: Partial<Simulation> = { statutVente: value };
    if (value === 'acceptee') patch.statut = 'proposition-envoyee';
    if (value !== 'a-recontacter' && value !== 'acceptee') { patch.dateRappelVente = undefined; patch.rappelVenteAt = undefined; patch.canalSuivi = undefined; }
    updateSimulation(s.id, patch);
  };

  return (
    <div className="min-h-full pb-16">
      <PageHeader
        eyebrow="Dossiers clients"
        title="Mes simulations"
        subtitle="Retrouvez vos dossiers, reprenez une simulation, exportez le PDF et suivez le statut de vente."
        icon={FileText}
        logoUrl={branding.logoUrl && branding.logoPosition !== 'none' ? branding.logoUrl : undefined}
        companyName={branding.nomCommercial || undefined}
        actions={<Button icon={Plus} onClick={nouvelle}>Nouvelle simulation</Button>}
      />

      <main className="mx-auto max-w-6xl px-5 pt-6">
        <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
          <div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un client, une ville, un téléphone…"
              className={`${fieldClass} !pl-11`}
              aria-label="Rechercher une simulation"
            />
          </div>
          <label className="flex items-center gap-2 sm:w-64">
            <ArrowUpDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className={`${fieldClass} !py-2.5`} aria-label="Trier les simulations">
              <option value="date-desc">Date : plus récent</option>
              <option value="date-asc">Date : plus ancien</option>
              <option value="alpha-asc">Alphabétique : A → Z</option>
              <option value="alpha-desc">Alphabétique : Z → A</option>
            </select>
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" icon={Eraser} onClick={() => { setDedupSelected(dedupCandidates.map((s) => s.id)); setDedupOpen((v) => !v); }}>
            Faire le ménage {dedupGroups.length > 0 ? `(${dedupCandidates.length} doublon${dedupCandidates.length > 1 ? 's' : ''})` : ''}
          </Button>
          {dedupGroups.length === 0 && <span className="text-xs text-slate-500">Aucun doublon détecté.</span>}
        </div>

        {dedupOpen && (
          <Card className="mt-3 p-4 border-sky-500/20 bg-sky-500/[0.04]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-white flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-sky-300" /> Doublons détectés</p>
                <p className="mt-1 text-xs text-slate-400">Les doublons sont identifiés par nom/prénom + téléphone/email/adresse. Le dossier le plus récent de chaque groupe est conservé par défaut.</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setDedupOpen(false)}>Fermer</Button>
            </div>
            {dedupGroups.length === 0 ? (
              <p className="mt-3 text-sm text-slate-300">Aucun doublon à nettoyer.</p>
            ) : (
              <div className="mt-3 space-y-3">
                {dedupGroups.map((group, gi) => (
                  <div key={gi} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                    <p className="text-xs font-semibold text-slate-300 mb-2">Groupe {gi + 1} — {group[0].client.prenom} {group[0].client.nom}</p>
                    <div className="space-y-2">
                      {group.map((s, idx) => {
                        const checked = dedupSelected.includes(s.id);
                        const keep = idx === 0;
                        return (
                          <label key={s.id} className="flex items-start gap-2 text-xs text-slate-300">
                            <input type="checkbox" className="mt-0.5" checked={checked} disabled={keep} onChange={(e) => setDedupSelected((prev) => e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id))} />
                            <span>
                              <span className="font-semibold text-white">{s.client.prenom} {s.client.nom}</span> — {s.client.ville || 'Ville ?'} — {formatDate(s.updatedAt)}
                              {keep ? <span className="ml-2 text-sky-300">(conservé)</span> : <span className="ml-2 text-amber-300">(doublon possible)</span>}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setDedupOpen(false)}>Annuler</Button>
                  <Button variant="danger" size="sm" icon={Trash2} disabled={dedupSelected.length === 0} onClick={() => {
                    const count = dedupSelected.length;
                    if (!window.confirm(`Supprimer ${count} doublon${count > 1 ? 's' : ''} ? Cette action est irréversible.`)) return;
                    dedupSelected.forEach((id) => deleteSimulation(id));
                    setDedupSelected([]);
                    setDedupOpen(false);
                  }}>Supprimer les doublons sélectionnés</Button>
                </div>
              </div>
            )}
          </Card>
        )}

        {filtered.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={FileText}
              title={simulations.length === 0 ? 'Aucune simulation' : 'Aucun résultat'}
              description={
                simulations.length === 0
                  ? 'Créez votre première simulation client pour démarrer un dossier.'
                  : 'Aucune simulation ne correspond à votre recherche.'
              }
              action={
                simulations.length === 0 ? (
                  <Button icon={Plus} onClick={nouvelle}>Créer ma première simulation</Button>
                ) : (
                  <Button variant="secondary" onClick={() => setQuery('')}>Effacer la recherche</Button>
                )
              }
            />
          </div>
        ) : (
          <div className="mdwn-stagger mt-4 flex flex-col gap-3">
            {filtered.map((s) => (
              <Card key={s.id} hover className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-lg font-bold text-white">
                      {s.client.prenom} {s.client.nom}
                    </p>
                    <p className="mt-0.5 truncate text-sm text-slate-400">
                      {s.client.ville || 'Ville non renseignée'} · {s.client.codePostal || '—'}
                    </p>
                  </div>
                  <SimulationBadge statut={s.statut} saleValidated={validatedSaleSimulationIds.has(s.id)} />
                </div>

                {s.solutions.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {s.solutions.map((sol) => (
                      <span key={sol} className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-1 text-[10px] font-semibold text-slate-300">
                        {SOLUTION_LABEL[sol]}
                      </span>
                    ))}
                  </div>
                )}

                <p className="mt-3 text-xs text-slate-500">Mis à jour le {formatDate(s.updatedAt)}</p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Button iconRight={ChevronRight} onClick={() => resume(s)} className="flex-1">
                    Reprendre
                  </Button>
                  <Button
                    variant="secondary"
                    icon={Download}
                    onClick={() => { void genererPropositionPDF(s).catch((e) => alert(toUserFacingMessage(e, 'Impossible de générer le document.'))); }}
                    disabled={!s.resultats || s.resultats.length === 0}
                    title={!s.resultats || s.resultats.length === 0 ? 'Lancez la simulation pour générer le PDF' : 'Exporter la proposition PDF'}
                  >
                    PDF
                  </Button>
                </div>

                <div className="mt-3 rounded-xl border border-[#4285F4]/15 bg-[#4285F4]/[0.04] p-3">
                  <p className="text-xs font-semibold text-slate-300 mb-2">RDV qualifié ? Ajoutez-le à votre agenda en un clic.</p>
                  <CalendarActions
                    compact
                    appointment={{
                      id: `rdv-qualifie-${s.id}`,
                      clientNom: `${s.client.prenom} ${s.client.nom}`.trim() || 'Client',
                      date: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
                      adresse: [s.client.adresse, s.client.codePostal, s.client.ville].filter(Boolean).join(' '),
                      objet: `RDV qualifié – ${s.client.prenom} ${s.client.nom}`.trim(),
                      commentaire: 'Rendez-vous qualifié à planifier/confirmer.',
                      type: 'rdv-commercial',
                    }}
                  />
                </div>

                <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.02] p-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Statut proposition / vente</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {VENTE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setStatutVente(s, opt.value)}
                        className={`rounded-lg border px-3 py-2 text-xs font-bold transition ${s.statutVente === opt.value || (opt.value === 'acceptee' && validatedSaleSimulationIds.has(s.id)) ? opt.cls : 'border-white/10 bg-white/[0.03] text-slate-300 hover:text-white'}`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  {(s.statutVente === 'a-recontacter' || s.statutVente === 'acceptee' || validatedSaleSimulationIds.has(s.id)) && (
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <label className="text-[11px] text-slate-400">
                        Date et heure précises du rappel
                        <input
                          type="datetime-local"
                          value={s.rappelVenteAt ? new Date(s.rappelVenteAt).toISOString().slice(0,16) : (s.dateRappelVente ? `${s.dateRappelVente}T09:00` : '')}
                          onChange={(e) => { const v = e.target.value; updateSimulation(s.id, { rappelVenteAt: v ? new Date(v).toISOString() : undefined, dateRappelVente: v ? v.slice(0,10) : undefined }); }}
                          className="mdwn-input mt-1 w-full px-3 py-1.5 text-xs"
                          aria-label="Date et heure de rappel"
                        />
                      </label>
                      <label className="text-[11px] text-slate-400">
                        Mode d'échange
                        <select
                          value={s.canalSuivi ?? 'telephone'}
                          onChange={(e) => updateSimulation(s.id, { canalSuivi: e.target.value as 'telephone' | 'visite' })}
                          className="mdwn-input mt-1 w-full px-3 py-1.5 text-xs"
                        >
                          <option value="telephone">Appel téléphonique</option>
                          <option value="visite">Visite physique avec un commercial</option>
                        </select>
                      </label>
                      {(s.rappelVenteAt || s.dateRappelVente) && <p className="sm:col-span-2 text-[11px] text-sky-300">Rappel prévu le {new Date(s.rappelVenteAt || s.dateRappelVente!).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}</p>}
                      {s.canalSuivi === 'visite' && <p className="sm:col-span-2 text-[11px] text-slate-300"><span className="text-slate-400">Adresse : </span>{[s.client.adresse, s.client.codePostal, s.client.ville].filter(Boolean).join(' ') || 'Non renseignée'}</p>}
                    </div>
                  )}
                  <div className="mt-3">
                    <label className="mb-1 block text-[11px] text-slate-400">Description du suivi</label>
                    <textarea
                      value={s.noteVente ?? ''}
                      onChange={(e) => updateSimulation(s.id, { noteVente: e.target.value })}
                      placeholder={`Ex: Par téléphone ou rendez-vous à l'adresse ${[s.client.adresse, s.client.codePostal, s.client.ville].filter(Boolean).join(' ') || ''}`.trim()}
                      className="mdwn-input min-h-[64px] w-full px-3 py-2 text-xs"
                      aria-label="Description du suivi"
                    />
                    <p className="mt-1 text-[11px] text-slate-500">Adresse client : {[s.client.adresse, s.client.codePostal, s.client.ville].filter(Boolean).join(' ') || 'Non renseignée'}</p>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => { updateSimulation(s.id, { statutVente: s.statutVente, noteVente: s.noteVente ?? '', dateRappelVente: s.dateRappelVente, rappelVenteAt: s.rappelVenteAt, canalSuivi: s.canalSuivi, updatedAt: Date.now() }); alert('Suivi validé. Visible dans le tableau de bord Direction.'); }}
                      className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/20"
                    >
                      Valider le suivi
                    </button>
                    <button type="button" onClick={() => setASupprimer(s)} className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-red-300 transition">
                      <Trash2 className="h-3.5 w-3.5" /> Supprimer le dossier
                    </button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        <p className="mt-5 text-center text-xs text-slate-500">
          {filtered.length} dossier{filtered.length > 1 ? 's' : ''} affiché{filtered.length > 1 ? 's' : ''} · Les PDF sont générés localement, sans envoi de données.
        </p>
          </div>
          <aside>
            {(() => { const p = getImageUrlForZone(branding, 'partners'); return (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 lg:sticky lg:top-24">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Nos partenaires</p>
                <p className="mt-1 text-xs text-slate-500">Un gage de confiance pour vos clients.</p>
                <div className="mt-3 flex min-h-[120px] items-center justify-center rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                  <BrandSlot src={p} alt="Nos partenaires" className="h-24 w-full" imgClassName="max-h-24" fallback="partner" />
                </div>
              </div>
            ); })()}
          </aside>
        </div>
      </main>

      {aSupprimer && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-5 backdrop-blur-sm">
          <Card className="w-full max-w-md p-6">
            <p className="text-lg font-black text-white">Supprimer ce dossier ?</p>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              La simulation de {aSupprimer.client.prenom} {aSupprimer.client.nom} sera définitivement supprimée de cet appareil.
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={() => setASupprimer(null)}>Annuler</Button>
              <Button
                variant="danger"
                icon={Trash2}
                onClick={() => {
                  deleteSimulation(aSupprimer.id);
                  setASupprimer(null);
                }}
              >
                Supprimer définitivement
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
