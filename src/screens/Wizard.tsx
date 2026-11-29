import { useState, type ReactNode } from 'react';
import { Check, ChevronLeft, ChevronRight, Download, Send, Sparkles } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { useAuth } from '../state/AuthContext';
import AdresseAutocomplete from '../components/AdresseAutocomplete';
import { useBranding } from '../state/BrandingContext';
import {
  SOLUTIONS,
  SOLUTION_LABEL,
  type ClientInfo,
  type LogementInfo,
  type LogementType,
  type PacAnswers,
  type PacVariant,
  type Prospect,
  type ProspectStatut,
  type Simulation,
  type SimulationResult,
  type SolutionId,
  type SolarAnswers,
} from '../types';
import { genId } from '../lib/storage';
import { simulerBallon, simulerPAC, simulerPhotovoltaique, simulerGeothermie, simulerSolarothermie, calculerRentabilite, valeurNetteSurAnnees } from '../lib/simulation';
import { calculerPrixTTC, getTarifPAC } from '../lib/tarifs';
import { genererPropositionPDF } from '../lib/pdf';
import { combinerSolutions } from '../lib/projetMixte';
import { extraireFacture } from '../lib/ocr';
import { calculerPacAirAir, type PieceAirAir } from '../lib/pacAirAir';
import { Badge, Button, Card, ProgressBar, fieldClass, choiceCls } from '../components/ui';

const TOTAL_STEPS = 6;
const STEP_TITLES = [
  'Qui est le client ?',
  'Parlez-nous de votre maison',
  'Quelle solution ?',
  'Simulation',
  'Prix & proposition',
  'Finaliser',
];

interface StepProps {
  sim: Simulation;
  update: (patch: Partial<Simulation>) => void;
  onNext: () => void;
  onBack: () => void;
  onRun?: () => void;
  solar?: SolarAnswers;
  pac?: PacAnswers;
  setSolar?: (s: SolarAnswers) => void;
  setPac?: (p: PacAnswers) => void;
  computed?: SimulationResult[] | null;
  syncProspect?: (source: Simulation, statut: ProspectStatut) => void;
}

function computeResults(sim: Simulation, solar: SolarAnswers, pac: PacAnswers): SimulationResult[] {
  const results: SimulationResult[] = [];
  for (const sol of sim.solutions) {
    if (sol === 'pv') {
      results.push(
        simulerPhotovoltaique({
          surfaceM2: solar.surfaceM2,
          orientation: solar.orientation,
          tilt: solar.tilt,
          ombrage: solar.ombrage,
          consommationKwh: solar.consommationKwh,
          batterie: solar.batterie,
        }),
      );
    } else if (sol === 'pac-air-eau' || sol === 'pac-air-air') {
      if (sol === 'pac-air-air') {
        const pieces: PieceAirAir[] = Array.from({ length: Math.max(1, pac.nbPieces || 1) }, (_, i) => ({
          nom: `Pièce ${i + 1}`,
          surface: Math.max(1, Math.round((pac.surfacePieces || 0) / Math.max(1, pac.nbPieces || 1))),
          exposition: 'sud',
          fenetres: 1,
          usage: 'sejour',
        }));
        const r = calculerPacAirAir({ pieces, isolation: pac.isolation || 'moyenne', occupants: sim.logement.occupants });
        results.push({
          solution: 'pac-air-air',
          investissement: getTarifPAC('pac-air-air') ?? 0,
          puissanceThermaleNecessaire: Math.round(r.puissanceExterieureW / 1000),
          puissanceRecommandeeKwc: r.puissanceExterieureW / 1000,
          consommationEstimeeKwh: r.consommationEstimeeKwh,
          economieEstimeeEuros: r.economieEstimeeEuros,
          coutInstallationEuros: getTarifPAC('pac-air-air') ?? 0,
          hypotheses: [
            `Pièces : ${r.nombreUnitesInterieures}.`,
            `Puissance intérieure totale : ${r.puissanceInterieureTotaleW} W.`,
            `Puissance unité extérieure : ${r.puissanceExterieureW} W.`,
            'Estimation commerciale — étude technique définitive requise.',
          ],
        });
      } else {
        results.push(simulerPAC(pac, 'pac-air-eau'));
      }
    } else if (sol === 'ballon') {
      results.push(
        simulerBallon({
          occupants: sim.logement.occupants,
          sallesBains: Math.max(1, Math.round(sim.logement.occupants / 2)),
          typeBallon: sim.logement.eauChaudeActuel,
          emplacement: 'Intérieur',
        }),
      );
    } else if (sol === 'geothermie') {
      results.push(simulerGeothermie({ surface: sim.logement.surface, occupants: sim.logement.occupants }));
    } else if (sol === 'solarothermie') {
      results.push(simulerSolarothermie({ occupants: sim.logement.occupants, surface: sim.logement.surface }));
    } else {
      results.push({ solution: sol, coutInstallationEuros: null, hypotheses: ['Pré-étude de faisabilité terrain nécessaire avant de chiffrer.'] });
    }
  }
  return results;
}

export default function Wizard({ simId }: { simId: string }) {
  const { getSimulation, saveSimulation, updateSimulation, prospects, saveProspect, updateProspect, go } = useApp();
  const { user: authUser } = useAuth();
  const { branding } = useBranding();
  const sim = getSimulation(simId);
  const [step, setStep] = useState(sim?.etape ?? 1);
  const [solar, setSolar] = useState<SolarAnswers>({
    orientation: 'Sud',
    tilt: null,
    ombrage: false,
    surfaceM2: sim?.logement.surface && sim.logement.surface > 0 ? sim.logement.surface : 120,
    consommationKwh: null,
    batterie: false,
  });
  const [pac, setPac] = useState<PacAnswers>({
    chauffageActuel: sim?.logement.chauffageActuel ?? '',
    surfaceChauffee: sim?.logement.surface ?? 0,
    isolation: '',
    radiateurs: true,
    temperatureSouhaitee: 20,
    eauChaudeIntegree: true,
    nbPieces: 2,
    surfacePieces: sim?.logement.surface ?? 0,
    nbUnites: 1,
  });
  const [computed, setComputed] = useState<SimulationResult[] | null>(sim?.resultats ?? null);

  if (!sim) {
    return (
      <div className="mx-auto max-w-xl px-5 py-10">
        <Card className="p-6 text-center">
          <p className="text-lg font-bold text-white">Dossier introuvable.</p>
          <Button className="mt-4" onClick={() => go({ name: 'home' })}>Retour à l’accueil</Button>
        </Card>
      </div>
    );
  }

  const goTo = (n: number) => {
    saveSimulation({ ...sim, etape: n, updatedAt: Date.now() });
    setStep(n);
  };
  const next = () => goTo(Math.min(step + 1, TOTAL_STEPS));
  const back = () => goTo(Math.max(1, step - 1));
  const update = (patch: Partial<Simulation>) => updateSimulation(sim.id, patch);

  const run = () => {
    const results = computeResults(sim, solar, pac);
    update({ resultats: results });
    setComputed(results);
  };

  const syncProspect = (source: Simulation, statut: ProspectStatut) => {
    const nom = source.client.nom.trim();
    const prenom = source.client.prenom.trim();
    const telephone = source.client.telephone.trim();
    const commune = source.client.ville.trim();
    const normalizePhone = (v: string) => v.replace(/\D/g, '');
    const bySim = prospects.find((p) => p.simulationId === source.id);
    const byPhone = !bySim && telephone
      ? prospects.find((p) => normalizePhone(p.telephone) && normalizePhone(p.telephone) === normalizePhone(telephone))
      : undefined;
    const existing = bySim ?? byPhone;
    const ownerId = source.ownerId ?? authUser?.id;
    const societeId = source.societeId ?? authUser?.societeId;
    if (existing) {
      updateProspect(existing.id, {
        nom: nom || existing.nom,
        prenom: prenom || existing.prenom,
        telephone: telephone || existing.telephone,
        commune: commune || existing.commune,
        statut,
        simulationId: source.id,
        ownerId: existing.ownerId ?? ownerId,
        societeId: existing.societeId ?? societeId,
      });
      return;
    }
    const prospect: Prospect = {
      id: genId(),
      nom,
      prenom,
      telephone,
      commune,
      statut,
      createdAt: Date.now(),
      simulationId: source.id,
      ownerId,
      societeId,
    };
    saveProspect(prospect);
  };

  const stepProps: StepProps = { sim, update, onNext: next, onBack: back, onRun: run, solar, pac, setSolar, setPac, computed, syncProspect };

  const canContinue =
    sim.etape === 1
      ? Boolean(sim.client.nom.trim() && sim.client.prenom.trim() && sim.client.telephone.trim() && sim.client.codePostal.trim() && sim.client.ville.trim())
      : sim.etape === 2
        ? sim.logement.surface > 0
        : sim.etape === 3
          ? sim.solutions.length > 0
          : true;

  return (
    <div className="min-h-full pb-24">
      <div className="mx-auto max-w-xl px-5 pt-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg border border-[#38BDF8]/20 bg-[#2563EB]/10 text-[#7DD3FC]">
              <Sparkles className="h-4 w-4" aria-hidden />
            </span>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">{branding.nomCommercial}</p>
          </div>
          <Badge tone="blue">ÉTAPE {step} / {TOTAL_STEPS}</Badge>
        </div>

        <div className="mt-4">
          <ProgressBar value={((step - 1) / (TOTAL_STEPS - 1)) * 100} />
        </div>

        <h1 className="mt-5 text-2xl font-black tracking-tight text-white sm:text-3xl">{STEP_TITLES[step - 1]}</h1>
        <p className="mt-1 text-sm text-slate-400">Dossier client · {sim.client.prenom || 'Nouveau'} {sim.client.nom || 'prospect'}</p>
      </div>

      <div className="mx-auto max-w-xl px-5 pt-5">
        <Card className="p-5 sm:p-6">
          {step === 1 && <StepClient {...stepProps} />}
          {step === 2 && <StepLogement {...stepProps} />}
          {step === 3 && <StepSolutions {...stepProps} />}
          {step === 4 && <StepSimulation {...stepProps} />}
          {step === 5 && <StepPrix {...stepProps} />}
          {step === 6 && <StepRecap sim={sim} update={update} />}
        </Card>
      </div>

      <div className="mx-auto max-w-xl px-5 pt-5">
        <div className="flex gap-3">
          {step === 4 ? (
            <>
              {step > 1 && (
                <Button variant="secondary" onClick={back} icon={ChevronLeft} className="flex-1 justify-center" size="lg">
                  Précédent
                </Button>
              )}
              <Button onClick={run} className="flex-1 justify-center" size="lg">
                LANCER LA SIMULATION
              </Button>
            </>
          ) : step < TOTAL_STEPS ? (
            <>
              {step > 1 && (
                <Button variant="secondary" onClick={back} icon={ChevronLeft} className="flex-1 justify-center" size="lg">
                  Précédent
                </Button>
              )}
              <Button
                onClick={next}
                disabled={!canContinue || (step === 3 && sim.solutions.length === 0)}
                iconRight={ChevronRight}
                className="flex-1 justify-center"
                size="lg"
              >
                Continuer
              </Button>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* ÉTAPE 1 : LE CLIENT                                                */
/* ------------------------------------------------------------------ */

function StepClient({ sim, update }: Pick<StepProps, 'sim' | 'update'>) {
  const c = sim.client;
  const set = (patch: Partial<ClientInfo>) => update({ client: { ...c, ...patch } });

  return (
    <div className="flex flex-col gap-4">
      <Field label="Nom *"><input value={c.nom} onChange={(e) => set({ nom: e.target.value })} placeholder="Dupont" className={fieldClass} /></Field>
      <Field label="Prénom *"><input value={c.prenom} onChange={(e) => set({ prenom: e.target.value })} placeholder="Antoine" className={fieldClass} /></Field>
      <Field label="Téléphone *"><input value={c.telephone} onChange={(e) => set({ telephone: e.target.value })} placeholder="06 12 34 56 78" className={fieldClass} inputMode="tel" /></Field>
      <Field label="Email facultatif"><input value={c.email ?? ''} onChange={(e) => set({ email: e.target.value })} placeholder="client@mail.com" className={fieldClass} type="email" /></Field>
      <Field label="Adresse">
        <AdresseAutocomplete
          value={c.adresse}
          onChange={(v) => set({ adresse: v })}
          onSelect={(s) => set({ adresse: s.label, codePostal: s.codePostal || c.codePostal, ville: s.ville || c.ville })}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Code postal *"><input value={c.codePostal} onChange={(e) => set({ codePostal: e.target.value })} placeholder="83000" className={fieldClass} /></Field>
        <Field label="Ville *"><input value={c.ville} onChange={(e) => set({ ville: e.target.value })} placeholder="Toulon" className={fieldClass} /></Field>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* ÉTAPE 2 : LE LOGEMENT                                              */
/* ------------------------------------------------------------------ */

function StepLogement({ sim, update }: Pick<StepProps, 'sim' | 'update'>) {
  const l = sim.logement;
  const set = (patch: Partial<LogementInfo>) => update({ logement: { ...l, ...patch } });

  const types: { id: LogementType; label: string }[] = [
    { id: 'maison', label: 'Maison' },
    { id: 'appartement', label: 'Appartement' },
    { id: 'professionnel', label: 'Professionnel' },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="mb-2 text-sm font-bold text-white">Type de logement</p>
        <div className="grid grid-cols-3 gap-2">
          {types.map((t) => (
            <button key={t.id} type="button" onClick={() => set({ type: t.id })} className={`rounded-xl border px-3 py-3 text-sm font-bold transition ${choiceCls(l.type === t.id)}`}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <Stepper label="Surface du logement (m²)" value={l.surface} unit="m²" onChange={(v) => set({ surface: Math.max(0, v) })} />
      <Stepper label="Nombre d’occupants" value={l.occupants} unit="" step={1} min={1} onChange={(v) => set({ occupants: Math.max(1, v) })} />

      <Field label="Année de construction"><input value={l.anneeConstruction} onChange={(e) => set({ anneeConstruction: e.target.value })} placeholder="Ex : 1995" className={fieldClass} /></Field>

      <div>
        <p className="mb-2 text-sm font-bold text-white">Propriétaire ou locataire ?</p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => set({ proprietaire: true })} className={`rounded-xl border px-4 py-3 text-sm font-bold transition ${choiceCls(l.proprietaire)}`}>Propriétaire</button>
          <button type="button" onClick={() => set({ proprietaire: false })} className={`rounded-xl border px-4 py-3 text-sm font-bold transition ${choiceCls(!l.proprietaire)}`}>Locataire</button>
        </div>
      </div>

      <Field label="Type de chauffage actuel">
        <select value={l.chauffageActuel} onChange={(e) => set({ chauffageActuel: e.target.value })} className={fieldClass}>
          <option value="">Sélectionner</option>
          <option value="fioul">Fioul</option>
          <option value="gaz">Gaz</option>
          <option value="bois">Bois</option>
          <option value="electricite">Électrique</option>
          <option value="pac">Pompe à chaleur</option>
          <option value="autre">Autre</option>
        </select>
      </Field>

      <Field label="Type d’eau chaude actuel">
        <select value={l.eauChaudeActuel} onChange={(e) => set({ eauChaudeActuel: e.target.value })} className={fieldClass}>
          <option value="">Sélectionner</option>
          <option value="ballon-electrique">Ballon électrique</option>
          <option value="ballon-gaz">Ballon gaz</option>
          <option value="chauffe-eau">Chauffe-eau</option>
          <option value="aucun">Aucun</option>
        </select>
      </Field>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* ÉTAPE 3 : LES SOLUTIONS                                            */
/* ------------------------------------------------------------------ */

function StepSolutions({ sim, update }: Pick<StepProps, 'sim' | 'update'>) {
  const [selected, setSelected] = useState<SolutionId[]>(sim.solutions);
  const [pacVariant, setPacVariant] = useState<PacVariant>(sim.pacVariant ?? 'air-eau');

  const toggle = (id: SolutionId) => {
    const base = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
    const final: SolutionId[] = [];
    for (const s of base) if (s.startsWith('pac-') && !final.includes(s)) final.push(s);
    for (const s of base) if (!s.startsWith('pac-') && !final.includes(s)) final.push(s);
    update({ solutions: final, pacVariant: final.some((s) => s.startsWith('pac-')) ? pacVariant : undefined });
    setSelected(final);
  };

  const hasPac = selected.some((s) => s === 'pac-air-eau' || s === 'pac-air-air');

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-sm font-bold text-white">Solutions possibles (plusieurs possibles)</p>
        <p className="mt-1 text-xs text-slate-500">Sélectionnez une ou plusieurs solutions à simuler.</p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {SOLUTIONS.map((s) => {
          const active = selected.includes(s.id);
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => toggle(s.id)}
              className={`relative rounded-xl border px-3 py-4 text-center text-sm font-bold transition ${choiceCls(active)}`}
            >
              {active && <Check className="absolute right-2 top-2 h-4 w-4 text-[#7DD3FC]" aria-hidden />}
              {s.label}
            </button>
          );
        })}
      </div>

      {hasPac && (
        <div>
          <p className="mb-2 text-sm font-bold text-white">Type de pompe à chaleur</p>
          <div className="grid grid-cols-3 gap-2">
            {(['air-eau', 'air-air', 'hybride'] as PacVariant[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => { setPacVariant(v); update({ pacVariant: v }); }}
                className={`rounded-xl border px-3 py-3 text-sm font-bold transition ${choiceCls(pacVariant === v)}`}
              >
                {v === 'air-eau' ? 'Air / Eau' : v === 'air-air' ? 'Air / Air' : 'Hybride'}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* ÉTAPE 4 : LE SIMULATEUR                                            */
/* ------------------------------------------------------------------ */

function StepSimulation({ sim, onRun, onNext, solar, pac, setSolar, setPac, computed }: StepProps) {
  const questions: ReactNode[] = [];

  if (sim.solutions.includes('pv') && setSolar && solar) {
    questions.push(
      <ChoiceGroup key="pv-orientation" label="Orientation de la toiture" options={['Nord', 'Est', 'Sud', 'Ouest', 'Sud-Est', 'Sud-Ouest']} value={solar.orientation} onChange={(v) => setSolar({ ...solar, orientation: v })} cols={3} />,
      <Field key="pv-tilt" label="Inclinaison (°, si connue)">
        <input type="number" value={solar.tilt ?? ''} onChange={(e) => setSolar({ ...solar, tilt: e.target.value === '' ? null : Number(e.target.value) })} placeholder="Ex : 30" className={fieldClass} />
      </Field>,
      <YesNo key="pv-ombre" label="Présence d’ombres ?" value={solar.ombrage} onChange={(v) => setSolar({ ...solar, ombrage: v })} />,
      <Field key="pv-surface" label="Surface disponible (m²)">
        <input type="number" value={solar.surfaceM2} onChange={(e) => setSolar({ ...solar, surfaceM2: Number(e.target.value) || 0 })} className={fieldClass} />
      </Field>,
      <Field key="pv-conso" label="Consommation électrique (kWh/an, si connue)">
        <input type="number" value={solar.consommationKwh ?? ''} onChange={(e) => setSolar({ ...solar, consommationKwh: e.target.value === '' ? null : Number(e.target.value) })} placeholder="Ex : 3000" className={fieldClass} />
      </Field>,
      <YesNo key="pv-batterie" label="Batterie souhaitée ?" value={solar.batterie} onChange={(v) => setSolar({ ...solar, batterie: v })} />,
      <div key="ocr-facture">
        <p className="mb-2 text-sm font-bold text-white">Facture d’électricité (optionnel)</p>
        <input
          type="file"
          accept="image/*,application/pdf"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const res = await extraireFacture(f);
            if (res.consommationKwh) setSolar({ ...solar, consommationKwh: res.consommationKwh });
          }}
          className={`${fieldClass} file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white`}
        />
        <p className="mt-1 text-xs text-slate-500">Extraction automatique (mode démo si pas d’API configurée). Vérifiez les valeurs.</p>
      </div>,
    );
  }

  if ((sim.solutions.includes('pac-air-eau') || sim.solutions.includes('pac-air-air')) && pac && setPac) {
    questions.push(
      <div key="pac-info" className="flex flex-col gap-4">
        <p className="text-sm font-bold text-white">Questions pour la pompe à chaleur</p>
        <Field label="Surface chauffée (m²)"><input type="number" value={pac.surfaceChauffee} onChange={(e) => setPac({ ...pac, surfaceChauffee: Number(e.target.value) || 0 })} className={fieldClass} /></Field>
        <Field label="Température souhaitée (°C)"><input type="number" value={pac.temperatureSouhaitee} onChange={(e) => setPac({ ...pac, temperatureSouhaitee: Number(e.target.value) || 0 })} className={fieldClass} /></Field>
        <ChoiceGroup label="Isolation du logement" options={['faible', 'moyenne', 'bonne', 'excellente']} value={pac.isolation} onChange={(v) => setPac({ ...pac, isolation: v })} cols={4} capitalize />
        <div>
          <p className="mb-2 text-sm font-bold text-white">Émetteur de chauffage</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setPac({ ...pac, radiateurs: true, emetteur: 'radiateurs-ht' })} className={`rounded-xl border px-3 py-3 text-sm font-bold transition ${choiceCls(pac.radiateurs)}`}>Radiateurs</button>
            <button type="button" onClick={() => setPac({ ...pac, radiateurs: false, emetteur: 'plancher-chauffant' })} className={`rounded-xl border px-3 py-3 text-sm font-bold transition ${choiceCls(!pac.radiateurs)}`}>Plancher chauffant</button>
          </div>
        </div>
        <YesNo label="Eau chaude sanitaire intégrée ?" value={pac.eauChaudeIntegree} onChange={(v) => setPac({ ...pac, eauChaudeIntegree: v })} yesLabel="Intégrée" noLabel="Séparée" />
      </div>,
    );
  }

  if (sim.solutions.includes('pac-air-air') && pac) {
    const n = Math.max(1, pac.nbPieces || 1);
    questions.push(
      <div key="pac-air-air-plan">
        <p className="mb-2 text-sm font-bold text-white">Plan simplifié — position des unités intérieures</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {Array.from({ length: n }).map((_, i) => (
            <div key={i} className="flex h-20 items-center justify-center rounded-xl border border-[#38BDF8]/30 bg-[#2563EB]/10 text-sm font-bold text-[#7DD3FC]">
              Unité {i + 1}
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-500">Positionnement indicatif — à valider sur site.</p>
      </div>,
    );
  }

  if (sim.solutions.includes('ballon')) {
    questions.push(
      <div key="ballon-info" className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-4">
        <p className="text-sm font-bold text-white">Ballon thermodynamique</p>
        <p className="mt-1 text-sm text-slate-400">Le moteur calcule automatiquement le volume recommandé selon le foyer.</p>
      </div>,
    );
  }

  if (questions.length === 0) {
    questions.push(<p key="default" className="text-sm text-slate-400">Aucune question spécifique — simulation de base.</p>);
  }

  if (computed) {
    return (
      <div className="flex flex-col gap-4">
        <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 p-4 text-sm font-semibold text-emerald-200">
          Résultats de simulation générés automatiquement.
        </div>
        {computed.map((r) => (
          <ResultCard key={r.solution} r={r} />
        ))}
        <Button onClick={onNext} size="lg" className="justify-center">
          VOICI LA SOLUTION POUR VOTRE MAISON
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {questions}
      <Button onClick={onRun} size="lg" className="justify-center">LANCER LA SIMULATION</Button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* ÉTAPE 5 : PRIX ET PROPOSITION                                      */
/* ------------------------------------------------------------------ */

function StepPrix({ sim, update }: Pick<StepProps, 'sim' | 'update'>) {
  const results = sim.resultats ?? [];
  const aidesTotales = results.reduce((a, r) => a + (r.aidesEstimeesEuros ?? 0), 0);
  const projet = results.length > 1 ? combinerSolutions(results, aidesTotales) : null;

  const envoyer = () => {
    update({ statut: 'proposition-envoyee' });
    const subject = encodeURIComponent(`Proposition Maison du Web Numérique – ${sim.client.prenom} ${sim.client.nom}`);
    const body = encodeURIComponent(`Bonjour,\n\nVeuillez trouver la proposition énergétique pour ${sim.client.prenom} ${sim.client.nom} (${sim.client.ville}).\n\nCordialement,\nMaison du Web Numérique`);
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xl font-black tracking-tight text-white">VOICI LA SOLUTION POUR VOTRE MAISON</p>

      {projet && (
        <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#D4AF37]/[0.07] p-5">
          <p className="text-base font-black text-[#F0D98A]">Projet mixte — synthèse</p>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <Metric label="Investissement total" value={`${projet.investissementTotal.toLocaleString('fr-FR')} €`} />
            <Metric label="Économies annuelles" value={`${projet.economieAnnuelleTotale.toLocaleString('fr-FR')} €/an`} />
            <Metric label="Reste à charge indicatif" value={`${projet.resteAChargeIndicatif.toLocaleString('fr-FR')} €`} />
            <Metric label="Retour sur investissement" value={projet.retourSurInvestissementAns != null ? `${projet.retourSurInvestissementAns.toFixed(1)} ans` : '—'} />
          </div>
          <div className="mt-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Comparatif sur 10, 15, 20 et 25 ans (€ nets)</p>
            <div className="mt-2 flex items-end gap-2">
              {[10, 15, 20, 25].map((a) => {
                const val = projet.economiesCumulees[a];
                const max = Math.max(...Object.values(projet.economiesCumulees), 1);
                const h = Math.max(8, Math.round((val / max) * 80));
                return (
                  <div key={a} className="flex flex-1 flex-col items-center">
                    <div className="w-full rounded-t-lg bg-gradient-to-t from-[#2563EB] to-[#38BDF8]" style={{ height: `${h}px` }} />
                    <p className="mt-1 text-[11px] font-bold text-slate-300">{a} ans</p>
                    <p className="text-[10px] text-slate-500">{val.toLocaleString('fr-FR')} €</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {results.map((r) => {
        const investissement = r.coutInstallationEuros ?? null;
        const economie = r.economieAnneeEuros ?? r.economieEstimeeEuros ?? null;
        const aide = r.aidesEstimeesEuros ?? null;
        const reste = investissement != null && aide != null ? Math.max(0, investissement - aide) : null;
        const rentabilite = investissement != null && economie != null ? calculerRentabilite(investissement, economie) : null;
        return (
          <div key={r.solution} className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
            <p className="text-base font-bold text-white">{SOLUTION_LABEL[r.solution]}</p>
            <div className="mt-2 space-y-1 text-sm text-slate-300">
              {r.recommandeKwc != null && <p>Puissance : {r.recommandeKwc} kWc</p>}
              {r.productionAnnuelleKwh != null && <p>Production : {r.productionAnnuelleKwh.toLocaleString('fr-FR')} kWh/an</p>}
              {economie != null && <p>Économies : {economie.toLocaleString('fr-FR')} €/an</p>}
              {r.coutActuelEuros != null && <p>Coût actuel estimé : {r.coutActuelEuros.toLocaleString('fr-FR')} €/an</p>}
              {r.coutPacEuros != null && <p>Coût PAC estimé : {r.coutPacEuros.toLocaleString('fr-FR')} €/an</p>}
            </div>
            {investissement != null ? (
              <div className="mt-3 space-y-1">
                <p className="text-base font-black text-white">Prix HT : {investissement.toLocaleString('fr-FR')} €</p>
                <p className="text-sm text-slate-400">Prix TTC (TVA 20 %, à confirmer) : {calculerPrixTTC(investissement, 20).toLocaleString('fr-FR')} €</p>
              </div>
            ) : (
              <p className="mt-3 text-sm font-semibold text-[#F0D98A]">Votre simulation technique est terminée. Le chiffrage personnalisé sera validé par notre direction.</p>
            )}
            {aide != null && <p className="mt-1 text-sm text-slate-300">Aides potentielles (indicatives) : {aide.toLocaleString('fr-FR')} €</p>}
            {reste != null && <p className="mt-1 text-sm font-bold text-white">Reste à charge indicatif : {reste.toLocaleString('fr-FR')} €</p>}
            {rentabilite != null && <p className="mt-2 text-sm text-slate-400">Retour sur investissement : {rentabilite.anneeRetour != null ? `${rentabilite.anneeRetour.toFixed(1)} ans` : '—'}</p>}
            {investissement != null && economie != null && (
              <div className="mt-3">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Comparatives sur 10, 15, 20 et 25 ans</p>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {[10, 15, 20, 25].map((a) => (
                    <div key={a} className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-2 text-center">
                      <p className="text-sm font-black text-white">{a} ans</p>
                      <p className="text-[11px] text-slate-400">{valeurNetteSurAnnees(investissement, economie, a).toLocaleString('fr-FR')} €</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}

      <div className="flex gap-3">
        <Button variant="secondary" icon={Send} onClick={envoyer} className="flex-1 justify-center">ENVOYER</Button>
        <Button variant="secondary" icon={Download} onClick={() => genererPropositionPDF(sim, results)} className="flex-1 justify-center">PDF</Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* ÉTAPE 6 : TERMINER ET ENVOYER                                      */
/* ------------------------------------------------------------------ */

function StepRecap({ sim, update, syncProspect }: Pick<StepProps, 'sim' | 'update' | 'syncProspect'>) {
  const [confirmation, setConfirmation] = useState<string | null>(null);

  if (confirmation) {
    return (
      <div className="py-6 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-emerald-500/15 text-emerald-300">
          <Check className="h-8 w-8" aria-hidden />
        </div>
        <p className="mt-4 text-2xl font-black tracking-tight text-white">SIMULATION ENREGISTRÉE AVEC SUCCÈS</p>
        <p className="mt-2 text-sm text-slate-400">Le dossier et la fiche prospect ont été enregistrés dans le CRM.</p>
        <Button className="mt-6 w-full justify-center" size="lg" onClick={() => { window.location.hash = ''; }}>
          RETOUR À L’ACCUEIL
        </Button>
      </div>
    );
  }

  const enregistrer = () => {
    const next: Simulation = { ...sim, statut: 'enregistrée', updatedAt: Date.now() };
    update({ statut: 'enregistrée' });
    syncProspect?.(next, 'simulation-effectuee');
    setConfirmation('enregistrée');
  };

  const envoyer = () => {
    const next: Simulation = { ...sim, statut: 'proposition-envoyee', updatedAt: Date.now() };
    update({ statut: 'proposition-envoyee' });
    syncProspect?.(next, 'devis-envoye');
    const subject = encodeURIComponent(`Proposition Maison du Web Numérique – ${sim.client.prenom} ${sim.client.nom}`);
    const body = encodeURIComponent(`Bonjour,\n\nVeuillez trouver la proposition énergétique pour ${sim.client.prenom} ${sim.client.nom} (${sim.client.ville}).\n\nCordialement,\nMaison du Web Numérique`);
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-xl font-black tracking-tight text-white">RÉCAPITULATIF DU DOSSIER</p>
        <div className="mt-4 space-y-3 text-sm">
          <RecapRow label="Client" value={`${sim.client.prenom} ${sim.client.nom}`} />
          <RecapRow label="Logement" value={`${sim.logement.surface} m², ${sim.logement.occupants} occupant${sim.logement.occupants > 1 ? 's' : ''}`} />
          <RecapRow label="Solutions" value={(sim.solutions ?? []).map((s) => SOLUTION_LABEL[s]).join(', ') || '—'} />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <Button onClick={enregistrer} size="lg" className="justify-center">ENREGISTRER</Button>
        <Button variant="secondary" icon={Send} onClick={envoyer} size="lg" className="justify-center">ENVOYER À LA DIRECTION</Button>
        <Button variant="secondary" icon={Download} onClick={() => genererPropositionPDF(sim, sim.resultats ?? [])} size="lg" className="justify-center">GÉNÉRER LA PROPOSITION PDF</Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Petits composants                                                   */
/* ------------------------------------------------------------------ */

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-bold text-slate-200">{label}</span>
      {children}
    </label>
  );
}

function Stepper({ label, value, unit, onChange, step = 10, min = 0 }: { label: string; value: number; unit: string; onChange: (v: number) => void; step?: number; min?: number }) {
  return (
    <div>
      <p className="mb-2 text-sm font-bold text-white">{label}</p>
      <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-3">
        <button type="button" onClick={() => onChange(Math.max(min, value - step))} className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-xl font-bold text-slate-200 transition hover:bg-white/[0.08]">−</button>
        <span className="text-xl font-black tabular-nums text-white">{value} {unit}</span>
        <button type="button" onClick={() => onChange(Math.min(5000, value + step))} className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-xl font-bold text-slate-200 transition hover:bg-white/[0.08]">+</button>
      </div>
    </div>
  );
}

function YesNo({ label, value, onChange, yesLabel = 'Oui', noLabel = 'Non' }: { label: string; value: boolean; onChange: (v: boolean) => void; yesLabel?: string; noLabel?: string }) {
  return (
    <div>
      <p className="mb-2 text-sm font-bold text-white">{label}</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => onChange(false)} className={`rounded-xl border px-4 py-3 text-sm font-bold transition ${choiceCls(!value)}`}>{noLabel}</button>
        <button type="button" onClick={() => onChange(true)} className={`rounded-xl border px-4 py-3 text-sm font-bold transition ${choiceCls(value)}`}>{yesLabel}</button>
      </div>
    </div>
  );
}

function ChoiceGroup({ label, options, value, onChange, cols = 3, capitalize }: { label: string; options: string[]; value: string; onChange: (v: string) => void; cols?: number; capitalize?: boolean }) {
  return (
    <div>
      <p className="mb-2 text-sm font-bold text-white">{label}</p>
      <div className={`grid gap-2 ${cols === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
        {options.map((o) => (
          <button key={o} type="button" onClick={() => onChange(o)} className={`rounded-xl border px-3 py-3 text-sm font-bold transition ${capitalize ? 'capitalize' : ''} ${choiceCls(value === o)}`}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

function ResultCard({ r }: { r: SimulationResult }) {
  const rows: Array<[string, ReactNode]> = [];
  if (r.recommandeKwc != null) rows.push(['Puissance recommandée', `${r.recommandeKwc} kWc`]);
  if (r.productionAnnuelleKwh != null) rows.push(['Production annuelle', `${r.productionAnnuelleKwh.toLocaleString('fr-FR')} kWh`]);
  if (r.economieAnneeEuros != null) rows.push(['Économies annuelles estimées', `${r.economieAnneeEuros.toLocaleString('fr-FR')} €`]);
  if (r.coutInstallationEuros != null) rows.push(['Coût d’installation', `${r.coutInstallationEuros.toLocaleString('fr-FR')} €`]);
  if (r.volumeBallon != null) rows.push(['Volume ballon recommandé', `${r.volumeBallon} L`]);
  if (r.besoinJournalierLitres != null) rows.push(['Besoin journalier ECS', `${r.besoinJournalierLitres} L`]);
  if (r.surfaceCaptageM2 != null) rows.push(['Surface captage estimée', `${r.surfaceCaptageM2} m²`]);
  if (r.productionSolaireKwh != null) rows.push(['Production solaire thermique', `${r.productionSolaireKwh.toLocaleString('fr-FR')} kWh/an`]);
  if (r.partCouvertPct != null) rows.push(['Part besoins ECS couverts', `${r.partCouvertPct} %`]);
  if (r.puissanceThermaleNecessaire != null) rows.push(['Puissance thermique nécessaire', `${r.puissanceThermaleNecessaire} kW`]);
  if (r.deperditionsW != null) rows.push(['Déperditions estimées', `${r.deperditionsW} W/K`]);
  if (r.puissancePacKw != null) rows.push(['Puissance PAC recommandée', `${r.puissancePacKw} kW`]);
  if (r.temperatureDepart != null) rows.push(['Température de départ', `${r.temperatureDepart} °C`]);
  if (r.scop != null) rows.push(['SCOP indicatif', `${r.scop}`]);
  if (r.consommationPacKwh != null) rows.push(['Consommation PAC estimée', `${r.consommationPacKwh.toLocaleString('fr-FR')} kWh/an`]);
  if (r.appointKw != null && r.appointKw > 0) rows.push(['Appoint électrique indicatif', `${r.appointKw} kW`]);

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
      <p className="text-base font-bold text-white">{SOLUTION_LABEL[r.solution]}</p>
      <div className="mt-2 space-y-1 text-sm text-slate-300">
        {rows.map(([k, v]) => <p key={k}><span className="text-slate-500">{k} :</span> <span className="font-semibold text-slate-200">{v}</span></p>)}
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-black/20 p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</p>
      <p className="mt-1 text-base font-black text-white">{value}</p>
    </div>
  );
}

function RecapRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-white/[0.06] pb-3 last:border-0 last:pb-0">
      <span className="text-slate-500">{label}</span>
      <span className="text-right font-semibold text-slate-200">{value}</span>
    </div>
  );
}
