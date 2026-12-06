import { useState, type ReactNode } from 'react';
import { CalendarClock, Camera, Check, ChevronLeft, ChevronRight, Download, Play, Sparkles, X } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { useAuth } from '../state/AuthContext';
import AdresseAutocomplete from '../components/AdresseAutocomplete';
import { useBranding } from '../state/BrandingContext';
import { BrandSlot } from '../components/BrandSlot';
import { getLogoSizePreset } from '../lib/branding';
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
import { persistConsentRecord } from '../lib/consent';
import { genId } from '../lib/storage';
import { simulerBallon, simulerPAC, simulerPhotovoltaique, simulerGeothermie, simulerSolarothermie, calculerRentabilite, valeurNetteSurAnnees } from '../lib/simulation';
import { calculerPrixTTC, getTarifPAC } from '../lib/tarifs';
import { genererPropositionPDF } from '../lib/pdf';
import { CalendarActions } from '../components/CalendarActions';
import { combinerSolutions } from '../lib/projetMixte';
import { createDraftProposal, createProposalRef, saveProposal } from '../lib/proposals';
import { uploadPassagePhoto } from '../lib/prospection';
import { geocodeAddress } from '../lib/geocode';
import { calculerAidesPossibles } from '../lib/aides';
import { createAppointment, saveAppointment, fetchAppointments } from '../lib/appointments';
import { extraireFacture } from '../lib/ocr';
import { calculerPacAirAir, type PieceAirAir } from '../lib/pacAirAir';
import { Badge, Button, Card, ProgressBar, fieldClass, choiceCls } from '../components/ui';
import { toUserFacingMessage } from '../lib/userErrors';

const TOTAL_STEPS = 6;
const STEP_TITLES = [
  'Qui est le client ?',
  'Parlez-nous de votre maison',
  'Quelle solution ?',
  'Simulation',
  'Prix & proposition',
  'Finaliser',
];
const CGU_VERSION = '2026-11-30';
const CONSENT_VERSION = '2026-11-30';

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
        const pieces: PieceAirAir[] = Array.from({ length: Math.max(1, pac.nbPieces || 1) }, (_, k) => ({
          nom: `Pièce ${k + 1}`,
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

  const annee = parseInt(String(sim.logement.anneeConstruction || '2000'), 10);
  const aidesCtx = calculerAidesPossibles({
    souhaiteAidesEtat: sim.souhaiteAidesEtat,
    revenuFiscalReference: sim.revenuFiscalReference,
    proprietaire: sim.logement.proprietaire,
    residencePrincipale: true,
    ancienneteLogement: Number.isFinite(annee) ? Math.max(0, new Date().getFullYear() - annee) : 20,
  });
  const aidesTotal = aidesCtx.total;
  return results.map((r) => ({ ...r, aidesEstimeesEuros: aidesTotal }));
}

function resolveSimulationVideo(url: string): { kind: 'embed' | 'file'; src: string; thumb?: string } {
  const raw = (url || '').trim();
  try {
    const u = new URL(raw);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = u.pathname.split('/').filter(Boolean)[0];
      if (id) return { kind: 'embed', src: `https://www.youtube.com/embed/${id}?autoplay=1&rel=0`, thumb: `https://img.youtube.com/vi/${id}/hqdefault.jpg` };
    }
    if (host.endsWith('youtube.com')) {
      const id = u.searchParams.get('v') || (u.pathname.startsWith('/embed/') ? u.pathname.split('/')[2] : '') || (u.pathname.startsWith('/shorts/') ? u.pathname.split('/')[2] : '');
      if (id) return { kind: 'embed', src: `https://www.youtube.com/embed/${id}?autoplay=1&rel=0`, thumb: `https://img.youtube.com/vi/${id}/hqdefault.jpg` };
    }
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const id = u.pathname.split('/').filter(Boolean).pop();
      if (id && /^\d+$/.test(id)) return { kind: 'embed', src: `https://player.vimeo.com/video/${id}?autoplay=1`, thumb: undefined };
    }
  } catch { /* not a URL */ }
  return { kind: 'file', src: raw };
}

export default function Wizard({ simId }: { simId: string }) {
  const { getSimulation, saveSimulation, updateSimulation, prospects, saveProspect, updateProspect, go } = useApp();
  const { user: authUser } = useAuth();
  const { branding } = useBranding();
  const logoPreset = getLogoSizePreset(branding);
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
  const [playingVideoUrl, setPlayingVideoUrl] = useState<string | null>(null);
  const partnerImages = [
    [branding.imageZone1, branding.imageUrl1],
    [branding.imageZone2, branding.imageUrl2],
    [branding.imageZone3, branding.imageUrl3],
  ].filter(([z, u]) => z === 'partners' && typeof u === 'string' && u.trim()).map(([, u]) => String(u).trim());
  const [selectedPartner, setSelectedPartner] = useState<string>('');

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
    if (step === 1 && n >= 2 && (sim.client.nom.trim() || sim.client.prenom.trim())) {
      syncProspect(sim, 'nouveau');
      void persistConsentRecord(sim);
    }
    saveSimulation({ ...sim, etape: n, updatedAt: Date.now(), lastSavedAt: Date.now(), draft: n < TOTAL_STEPS });
    setStep(n);
  };
  const next = () => goTo(Math.min(step + 1, TOTAL_STEPS));
  const back = () => goTo(Math.max(1, step - 1));
  const update = (patch: Partial<Simulation>) => updateSimulation(sim.id, patch);

  const run = () => {
    const results = computeResults(sim, solar, pac);
    const nextStatut = sim.statut === 'en-cours' ? 'enregistrée' : sim.statut;
    update({ resultats: results, statut: nextStatut });
    syncProspect({ ...sim, resultats: results, statut: nextStatut }, 'simulation-effectuee');
    setComputed(results);
  };

  const syncProspect = (source: Simulation, statut: ProspectStatut) => {
    const nom = source.client.nom.trim();
    const prenom = source.client.prenom.trim();
    const telephone = source.client.telephone.trim();
    const commune = source.client.ville.trim();
    const adresse = source.client.adresse?.trim() || '';
    const codePostal = source.client.codePostal?.trim() || '';
    const ville = source.client.ville?.trim() || '';
    const normalizePhone = (v: string) => v.replace(/\D/g, '');
    const bySim = prospects.find((p) => (source.prospectId && p.id === source.prospectId) || p.simulationId === source.id);
    const byPhone = !bySim && telephone
      ? prospects.find((p) => normalizePhone(p.telephone) && normalizePhone(p.telephone) === normalizePhone(telephone))
      : undefined;
    const existing = bySim ?? byPhone;
    const ownerId = source.ownerId ?? authUser?.id;
    const societeId = source.companyId ?? source.societeId ?? authUser?.companyId ?? authUser?.societeId;
    const fullAddress = [adresse, codePostal, ville].filter(Boolean).join(', ');

    const applyGeocode = (prospectId: string) => {
      if (!fullAddress) {
        updateProspect(prospectId, { locationStatus: 'unavailable', updatedAt: Date.now() });
        return;
      }
      void geocodeAddress(fullAddress).then((geo) => {
        if (geo) {
          updateProspect(prospectId, { lat: geo.lat, lng: geo.lng, locationStatus: 'ok', updatedAt: Date.now() });
          updateSimulation(source.id, { lat: geo.lat, lng: geo.lng, locationStatus: 'ok', prospectId });
        } else {
          updateProspect(prospectId, { locationStatus: 'unavailable', updatedAt: Date.now() });
          updateSimulation(source.id, { locationStatus: 'unavailable', prospectId });
        }
      });
    };

    if (existing) {
      updateProspect(existing.id, {
        nom: nom || existing.nom,
        prenom: prenom || existing.prenom,
        telephone: telephone || existing.telephone,
        commune: commune || existing.commune,
        adresse: adresse || existing.adresse,
        codePostal: codePostal || existing.codePostal,
        ville: ville || existing.ville,
        email: source.client.email || existing.email,
        statut,
        simulationId: source.id,
        ownerId: existing.ownerId ?? ownerId,
        societeId: existing.societeId ?? societeId,
        companyId: existing.companyId ?? societeId,
        consent: source.consent ?? existing.consent,
        updatedAt: Date.now(),
      });
      if (source.prospectId !== existing.id) {
        updateSimulation(source.id, { prospectId: existing.id });
      }
      if (fullAddress && (existing.lat == null || existing.lng == null || existing.adresse !== adresse || existing.codePostal !== codePostal || existing.ville !== ville)) {
        applyGeocode(existing.id);
      }
      return;
    }
    const prospect: Prospect = {
      id: genId(),
      nom,
      prenom,
      telephone,
      commune,
      adresse: adresse || undefined,
      codePostal: codePostal || undefined,
      ville: ville || undefined,
      lat: null,
      lng: null,
      locationStatus: fullAddress ? 'pending' : 'unavailable',
      email: source.client.email || undefined,
      statut,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      simulationId: source.id,
      ownerId,
      societeId,
      companyId: source.companyId ?? societeId,
      assignedTo: source.assignedTo ?? ownerId,
      createdBy: source.createdBy ?? ownerId,
      consent: source.consent,
    };
    saveProspect(prospect);
    updateSimulation(source.id, { prospectId: prospect.id });
    applyGeocode(prospect.id);
  };

  const stepProps: StepProps = { sim, update, onNext: next, onBack: back, onRun: run, solar, pac, setSolar, setPac, computed, syncProspect };

  const consentOk = Boolean(sim.consent?.acceptedCGU && sim.consent?.acceptedContact);
  const canContinue =
    sim.etape === 1
      ? Boolean(sim.client.nom.trim() && sim.client.prenom.trim() && sim.client.telephone.trim() && sim.client.codePostal.trim() && sim.client.ville.trim()) && consentOk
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
            {branding.logoUrl && branding.logoPosition !== 'none' ? (
              <span className="grid shrink-0 place-items-center overflow-hidden rounded-lg border border-white/10 bg-white/[0.04] p-0.5" style={{ width: logoPreset.slotPx, height: logoPreset.slotPx }}>
                <img src={branding.logoUrl} alt={branding.nomCommercial ? `Logo ${branding.nomCommercial}` : ''} className="object-contain" style={{ width: logoPreset.imgPx, height: logoPreset.imgPx, maxWidth: '100%', maxHeight: '100%' }} onError={(e)=>{ (e.currentTarget as HTMLImageElement).style.display='none'; }} />
              </span>
            ) : (
              <span className="grid h-8 w-8 place-items-center rounded-lg border border-[#38BDF8]/20 bg-[#2563EB]/10 text-[#7DD3FC]">
                <Sparkles className="h-4 w-4" aria-hidden />
              </span>
            )}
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

      <div className="mx-auto max-w-7xl px-5 pt-5">
        {(() => {
          const partnersSide = (branding.simulationPartnersSide ?? branding.simulationMediaSide ?? 'right') as 'left'|'right';
          const videoSide = (branding.simulationVideoSide ?? branding.simulationMediaSide ?? 'right') as 'left'|'right';
          const partnersSize = (branding.simulationPartnersSize ?? 'medium') as 'small'|'medium'|'large';
          const videoSize = (branding.simulationVideoSize ?? 'medium') as 'small'|'medium'|'large';
          const sizePx = (sz: 'small'|'medium'|'large') => sz === 'small' ? 260 : sz === 'large' ? 400 : 320;
          const partnersW = sizePx(partnersSize);
          const videoW = sizePx(videoSize);
          const partnersBlock = (() => {
            const current = selectedPartner && partnerImages.includes(selectedPartner) ? selectedPartner : (partnerImages[0] ?? '');
            const imgH = partnersSize === 'small' ? 'h-16' : partnersSize === 'large' ? 'h-32' : 'h-24';
            const minH = partnersSize === 'small' ? 'min-h-[84px]' : partnersSize === 'large' ? 'min-h-[160px]' : 'min-h-[120px]';
            return (
              <div className={`mb-4 rounded-2xl border border-white/10 bg-white/[0.03] ${partnersSize === 'small' ? 'p-3' : 'p-4'}`}>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Nos partenaires</p>
                <p className="mt-1 text-xs text-slate-500">Un gage de confiance pour vos clients.</p>
                <div className={`mt-3 flex ${minH} items-center justify-center rounded-xl border border-white/[0.06] bg-white/[0.02] p-3`}>
                  <BrandSlot src={current} alt="Nos partenaires" className={`${imgH} w-full`} imgClassName={partnersSize === 'small' ? 'max-h-16' : partnersSize === 'large' ? 'max-h-32' : 'max-h-24'} fallback="partner" />
                </div>
                {partnerImages.length > 1 && (
                  <div className="mt-3">
                    <p className="mb-2 text-[11px] font-semibold text-slate-400">Sélectionner le logo partenaire à afficher</p>
                    <div className="flex flex-wrap gap-2">
                      {partnerImages.map((url, i) => (
                        <button
                          key={url + i}
                          type="button"
                          onClick={() => setSelectedPartner(url)}
                          className={`rounded-lg border p-1.5 transition ${current === url ? 'border-[#38BDF8] bg-[#2563EB]/15' : 'border-white/10 bg-white/[0.02] hover:border-white/20'}`}
                          aria-label={`Sélectionner partenaire ${i + 1}`}
                        >
                          <img src={url} alt={`Partenaire ${i + 1}`} className="h-10 w-16 object-contain" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })();
          const videoBlock = (() => {
            const stepKey = String(step);
            const vids = [
              { url: branding.videoUrl1, page: branding.videoPage1 },
              { url: branding.videoUrl2, page: branding.videoPage2 },
              { url: branding.videoUrl3, page: branding.videoPage3 },
            ].filter((v) => Boolean(v.url && v.url.trim()) && String(v.page) === stepKey);
            if (vids.length === 0) return null;
            return (
              <div className={`mb-4 rounded-2xl border border-[#38BDF8]/20 bg-[#2563EB]/[0.06] ${videoSize === 'small' ? 'p-3' : 'p-4'}`}>
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-sky-200">Vidéo commerciale</p>
                <div className={`grid gap-3 ${vids.length > 1 && videoSize === 'large' ? 'sm:grid-cols-2 xl:grid-cols-1' : ''}`}>
                  {vids.map((v, i) => {
                    const url = String(v.url);
                    return (
                      <button
                        key={url + i}
                        type="button"
                        onClick={() => setPlayingVideoUrl(url)}
                        className="group relative overflow-hidden rounded-xl border border-white/10 bg-black text-left"
                        aria-label={`Lancer la vidéo commerciale ${i + 1}`}
                      >
                        {(() => {
                          const info = resolveSimulationVideo(url);
                          if (info.kind === 'embed' && info.thumb) return <img src={info.thumb} alt="" className="aspect-video w-full object-contain bg-black opacity-90 transition group-hover:opacity-100" loading="lazy" />;
                          if (info.kind === 'embed') return <div className="aspect-video w-full bg-slate-900/80" />;
                          return <video src={url} preload="metadata" muted playsInline className="aspect-video w-full object-contain bg-black opacity-90 transition group-hover:opacity-100" />;
                        })()}
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className={`grid place-items-center rounded-full bg-[#2563EB]/90 text-white shadow-lg ring-2 ring-white/20 transition group-hover:scale-105 ${videoSize === 'small' ? 'h-10 w-10' : 'h-12 w-12'}`}>
                            <Play className={`${videoSize === 'small' ? 'h-4 w-4' : 'h-5 w-5'} translate-x-0.5`} fill="currentColor" />
                          </span>
                        </div>
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 py-2">
                          <p className={`${videoSize === 'small' ? 'text-[11px]' : 'text-xs'} font-semibold text-white`}>Cliquer pour présenter la vidéo</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })();
          const mainCol = (
            <div className="order-2 min-w-0 xl:order-none">
              <Card className="p-5 sm:p-6">
                {step === 1 && <StepClient {...stepProps} />}
                {step === 2 && <StepLogement {...stepProps} />}
                {step === 3 && <StepSolutions {...stepProps} />}
                {step === 4 && <StepSimulation {...stepProps} />}
                {step === 5 && <StepPrix {...stepProps} />}
                {step === 6 && <StepRecap sim={sim} update={update} syncProspect={syncProspect} />}
              </Card>
              <div className="pt-5">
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

          const sameSide = partnersSide === videoSide;
          if (sameSide) {
            const sideW = Math.max(partnersW, videoW);
            const mediaCol = <aside className="order-1 min-w-0 xl:order-none">{partnersBlock}{videoBlock}</aside>;
            const left = partnersSide === 'left';
            return (
              <div className="grid gap-5 xl:items-start" style={{ gridTemplateColumns: undefined }}>
                <div className={`grid gap-5 xl:items-start ${left ? 'xl:grid-cols-[var(--mw)_minmax(0,1fr)]' : 'xl:grid-cols-[minmax(0,1fr)_var(--mw)]'}`} style={{ ['--mw' as any]: `${sideW}px` }}>
                  {left ? <>{mediaCol}{mainCol}</> : <>{mainCol}{mediaCol}</>}
                </div>
              </div>
            );
          }

          const leftCol = (
            <aside className="order-1 min-w-0 xl:order-none">
              {partnersSide === 'left' ? partnersBlock : null}
              {videoSide === 'left' ? videoBlock : null}
            </aside>
          );
          const rightCol = (
            <aside className="order-3 min-w-0 xl:order-none">
              {partnersSide === 'right' ? partnersBlock : null}
              {videoSide === 'right' ? videoBlock : null}
            </aside>
          );
          return (
            <div className="grid gap-5 xl:items-start xl:grid-cols-[var(--lw)_minmax(0,1fr)_var(--rw)]" style={{ ['--lw' as any]: `${partnersSide === 'left' ? partnersW : videoW}px`, ['--rw' as any]: `${partnersSide === 'right' ? partnersW : videoW}px` }}>
              {leftCol}{mainCol}{rightCol}
            </div>
          );
        })()}
      </div>

      {playingVideoUrl && (() => {
        const info = resolveSimulationVideo(playingVideoUrl);
        return (
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-label="Vidéo commerciale" onClick={() => setPlayingVideoUrl(null)}>
            <div className="relative w-full max-w-4xl rounded-2xl border border-white/10 bg-[#0B1220] p-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <button type="button" onClick={() => setPlayingVideoUrl(null)} className="absolute -right-2 -top-2 z-10 grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-[#111827] text-slate-200 hover:text-white" aria-label="Fermer la vidéo">
                <X className="h-4 w-4" />
              </button>
              <div className="overflow-hidden rounded-xl bg-black">
                {info.kind === 'embed' ? (
                  <iframe
                    src={info.src}
                    title="Vidéo commerciale"
                    className="aspect-video w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                ) : (
                  <video
                    src={info.src}
                    controls
                    autoPlay
                    playsInline
                    preload="metadata"
                    className="max-h-[75vh] w-full object-contain bg-black"
                  />
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* ÉTAPE 1 : LE CLIENT                                                */
/* ------------------------------------------------------------------ */

function StepClient({ sim, update }: Pick<StepProps, 'sim' | 'update'>) {
  const { branding } = useBranding();
  const c = sim.client;
  const set = (patch: Partial<ClientInfo>) => update({ client: { ...c, ...patch } });
  const consent = sim.consent;
  const setConsent = (patch: Partial<NonNullable<Simulation['consent']>>) => {
    const next = {
      acceptedCGU: consent?.acceptedCGU ?? false,
      acceptedContact: consent?.acceptedContact ?? false,
      cguVersion: CGU_VERSION,
      consentVersion: CONSENT_VERSION,
      consentText: (branding.texteConsentementContact || `Vos informations sont utilisées uniquement pour vous recontacter au sujet de votre projet. En cochant cette case, vous confirmez vouloir être rappelé(e) pour une simulation gratuite et sans engagement.`).replace('{entreprise}', branding.nomCommercial || 'Mon organisation'),
      consentedAt: Date.now(),
      source: 'simulation' as const,
      ...consent,
      ...patch,
    };
    update({ consent: next });
  };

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

      <div className="rounded-xl border border-sky-400/20 bg-sky-500/5 p-4">
        <p className="text-sm font-bold text-white">Consentement obligatoire</p>
        <p className="mt-1 text-xs text-slate-400">
          Avant de valider, merci d’accepter les conditions et de confirmer que nous pouvons vous recontacter.
        </p>
        <label className="mt-3 flex items-start gap-3 text-sm text-slate-200">
          <input
            type="checkbox"
            className="mt-1"
            checked={Boolean(consent?.acceptedCGU)}
            onChange={(e) => setConsent({ acceptedCGU: e.target.checked, consentedAt: Date.now() })}
          />
          <span>
            J’accepte les <a href="#/cgu" className="text-[#7DD3FC] underline">CGU</a> et les informations contractuelles applicables (version {CGU_VERSION}). *
          </span>
        </label>
        <label className="mt-3 flex items-start gap-3 text-sm text-slate-200">
          <input
            type="checkbox"
            className="mt-1"
            checked={Boolean(consent?.acceptedContact)}
            onChange={(e) => setConsent({ acceptedContact: e.target.checked, consentedAt: Date.now() })}
          />
          <span>
            {(branding.texteConsentementContact || `Vos informations sont utilisées uniquement pour vous recontacter au sujet de votre projet. En cochant cette case, vous confirmez vouloir être rappelé(e) pour une simulation gratuite et sans engagement.`).replace('{entreprise}', branding.nomCommercial || 'Mon organisation')} (version {CONSENT_VERSION}). *
          </span>
        </label>
        {!(consent?.acceptedCGU && consent?.acceptedContact) && (
          <p className="mt-3 text-xs font-medium text-sky-200/90">Vos informations sont utilisées uniquement pour vous recontacter au sujet de votre projet, sans engagement. Cochez les cases pour continuer.</p>
        )}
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

      <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.04] p-4">
        <p className="text-sm font-bold text-white">Souhaitez-vous les aides de l'État ?</p>
        <p className="mt-1 text-xs text-slate-400">Si oui, renseignez le revenu fiscal de référence du foyer pour estimer automatiquement les aides possibles.</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => update({ souhaiteAidesEtat: true })} className={`rounded-xl border px-4 py-3 text-sm font-bold transition ${choiceCls(sim.souhaiteAidesEtat === true)}`}>Oui</button>
          <button type="button" onClick={() => update({ souhaiteAidesEtat: false, revenuFiscalReference: undefined })} className={`rounded-xl border px-4 py-3 text-sm font-bold transition ${choiceCls(sim.souhaiteAidesEtat === false)}`}>Non</button>
        </div>
        {sim.souhaiteAidesEtat === true && (
          <div className="mt-3">
            <Field label="Revenu fiscal de référence du foyer (€)">
              <input
                type="number"
                min={0}
                value={sim.revenuFiscalReference ?? ''}
                onChange={(e) => update({ revenuFiscalReference: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)) })}
                placeholder="Ex : 32000"
                className={fieldClass}
              />
            </Field>
            <p className="mt-2 text-[11px] text-slate-500">Estimation indicative uniquement. L'éligibilité définitive dépend des conditions officielles en vigueur.</p>
          </div>
        )}
      </div>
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
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrStatus, setOcrStatus] = useState<string | null>(null);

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
            setOcrBusy(true);
            setOcrStatus(null);
            try {
              const res = await extraireFacture(f);
              if (res.mode === 'unavailable') {
                setOcrStatus("L’analyse automatique n’est pas disponible. Saisissez les informations manuellement.");
                return;
              }
              if (res.consommationKwh !== null) setSolar({ ...solar, consommationKwh: res.consommationKwh });
              const details = [
                res.consommationKwh !== null ? `${res.consommationKwh.toLocaleString('fr-FR')} kWh/an` : null,
                res.montantEuros !== null ? `${res.montantEuros.toLocaleString('fr-FR')} €` : null,
                res.fournisseur,
              ].filter(Boolean).join(' · ');
              setOcrStatus(details ? `Analyse terminée : ${details}. Vérifiez les informations.` : 'Aucune information détectée. Saisissez les valeurs manuellement.');
            } catch (error) {
              setOcrStatus(toUserFacingMessage(error, "Impossible d’analyser cette facture. Saisissez les informations manuellement."));
            } finally {
              setOcrBusy(false);
            }
          }}
          disabled={ocrBusy}
          className={`${fieldClass} file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white`}
        />
        <p role="status" className="mt-1 text-xs text-slate-500">{ocrBusy ? 'Analyse de la facture…' : ocrStatus ?? 'Vérifiez les valeurs saisies avant de poursuivre.'}</p>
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

function StepPrix({ sim }: Pick<StepProps, 'sim'>) {
  const results = sim.resultats ?? [];
  const aidesTotales = results.length > 0 ? (results[0]?.aidesEstimeesEuros ?? 0) : 0;
  const projet = results.length > 1 ? combinerSolutions(results, aidesTotales) : null;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xl font-black tracking-tight text-white">VOICI LA SOLUTION POUR VOTRE MAISON</p>

      {projet && (
        <div className="rounded-2xl border border-[#00E5FF]/25 bg-[#00E5FF]/[0.07] p-5">
          <p className="text-base font-black text-[#7DD3FC]">Projet mixte — synthèse</p>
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
              <p className="mt-3 text-sm font-semibold text-[#7DD3FC]">Votre simulation technique est terminée. Le chiffrage personnalisé sera validé par notre direction.</p>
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
        <Button variant="secondary" icon={Download} onClick={() => { void genererPropositionPDF(sim, results).catch((e) => alert(toUserFacingMessage(e, 'Impossible de générer le document.'))); }} className="flex-1 justify-center">TÉLÉCHARGER LE PDF</Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* ÉTAPE 6 : TERMINER ET ENVOYER                                      */
/* ------------------------------------------------------------------ */

function StepRecap({ sim, update, syncProspect }: Pick<StepProps, 'sim' | 'update' | 'syncProspect'>) {
  const { updateProspect, prospects } = useApp();
  const { branding } = useBranding();
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [proposalRef, setProposalRef] = useState<string | null>(null);
  const [createdProposalId, setCreatedProposalId] = useState<string | null>(null);
  const [propPhotos, setPropPhotos] = useState<string[]>(sim.photos ?? []);
  const [propPhotoUploading, setPropPhotoUploading] = useState(false);
  const [propVideos, setPropVideos] = useState<string[]>(sim.videos ?? []);
  const [propVideoUploading, setPropVideoUploading] = useState(false);
  const [showRdv, setShowRdv] = useState(false);
  const [rdvSaving, setRdvSaving] = useState(false);
  const [rdvSaved, setRdvSaved] = useState(false);
  const [proposalGenerating, setProposalGenerating] = useState(false);
  const [rdvForm, setRdvForm] = useState({
    date: '',
    heure: '09:00',
    intervenant: 'technicien',
    objet: '',
    adresse: [sim.client.adresse, sim.client.codePostal, sim.client.ville].filter(Boolean).join(', '),
  });

  const addProposalPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setPropPhotoUploading(true);
    try {
      const next: string[] = [...propPhotos];
      for (const file of files) {
        if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) continue;
        const dataUrl = await new Promise<string>((resolve, reject) => { const r = new FileReader(); r.onerror = () => reject(new Error('Lecture image impossible')); r.onload = () => resolve(r.result as string); r.readAsDataURL(file); });
        const img = await new Promise<HTMLImageElement>((resolve, reject) => { const i = new Image(); i.onerror = () => reject(new Error('Image invalide')); i.onload = () => resolve(i); i.src = dataUrl; });
        const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas'); canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d'); if (!ctx) { next.push(dataUrl); continue; }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        let photoUrl = compressed;
        if (createdProposalId) {
          const blob = await (await fetch(compressed)).blob();
          const f = new File([blob], (file.name.replace(/\.[^.]+$/, '') || 'photo') + '.jpg', { type: 'image/jpeg' });
          const up = await uploadPassagePhoto(createdProposalId, f);
          if (up?.url) photoUrl = up.url;
        }
        next.push(photoUrl);
      }
      setPropPhotos(next);
      update({ photos: next });
      if (createdProposalId) {
        try { await saveProposal({ id: createdProposalId, reference: proposalRef ?? createProposalRef(), status: 'brouillon', totalHT: (sim.resultats ?? []).reduce((a,r)=>a+(r.coutInstallationEuros ?? r.investissement ?? 0),0), totalTVA: Math.round((sim.resultats ?? []).reduce((a,r)=>a+(r.coutInstallationEuros ?? r.investissement ?? 0),0)*0.055*100)/100, totalTTC: (sim.resultats ?? []).reduce((a,r)=>a+(r.coutInstallationEuros ?? r.investissement ?? 0),0) + Math.round((sim.resultats ?? []).reduce((a,r)=>a+(r.coutInstallationEuros ?? r.investissement ?? 0),0)*0.055*100)/100, photos: next, simulationId: sim.id, prospectId: sim.prospectId, companyId: sim.companyId ?? sim.societeId, ownerId: sim.createdBy ?? sim.ownerId, createdAt: Date.now(), updatedAt: Date.now() } as any); } catch {}
      }
    } finally { setPropPhotoUploading(false); e.target.value = ''; }
  };

  const addProposalVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setPropVideoUploading(true);
    try {
      const next: string[] = [...propVideos];
      for (const file of files) {
        if (!/^video\/(mp4|webm|quicktime|x-m4v)$/i.test(file.type) && !/\.(mp4|webm|mov|m4v)$/i.test(file.name)) continue;
        if (file.size > 25 * 1024 * 1024) { alert('Vidéo trop volumineuse (max 25 Mo).'); continue; }
        let videoUrl = '';
        try {
          const up = await uploadPassagePhoto(createdProposalId || sim.id, file);
          if (up?.url) videoUrl = up.url;
        } catch {}
        if (!videoUrl) {
          // fallback small local blob URL (session) - not persisted as dataURL to avoid huge storage
          videoUrl = URL.createObjectURL(file);
        }
        next.push(videoUrl);
      }
      setPropVideos(next);
      update({ videos: next });
    } finally { setPropVideoUploading(false); e.target.value = ''; }
  };

  if (confirmation) {
    const isProp = confirmation === 'proposition';
    return (
      <div className="py-6">
        <div className="text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-emerald-500/15 text-emerald-300"><Check className="h-8 w-8" aria-hidden /></div>
          <p className="mt-4 text-2xl font-black tracking-tight text-white">{isProp ? 'PROPOSITION CRÉÉE' : 'SIMULATION ENREGISTRÉE AVEC SUCCÈS'}</p>
          <p className="mt-2 text-sm text-slate-400">{isProp ? `La proposition ${proposalRef ?? ''} a été créée et liée au dossier. Ajoutez des photos, générez le PDF ou finalisez.` : 'Le dossier et la fiche prospect ont été enregistrés dans le CRM.'}</p>
        </div>

        {isProp && (
          <Card className="mt-6 p-5 border-[#00E5FF]/20 bg-[#00E5FF]/[0.03]">
            <p className="text-sm font-bold text-white flex items-center gap-2"><Camera className="h-4 w-4 text-[#7DD3FC]" /> Dossier photo (PNG/JPG)</p>
            <p className="mt-1 text-xs text-slate-400">Ajoutez des photos du dossier (façade, toiture, compteur, justificatif...). Elles sont liées à la simulation/proposition.</p>
            <input type="file" accept="image/png,image/jpeg,image/jpg,image/webp" multiple onChange={(e) => void addProposalPhoto(e)} className={fieldClass + ' mt-3 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white'} />
            {propPhotoUploading && <p className="mt-2 text-xs text-slate-400">Téléversement/compression en cours...</p>}
            {propPhotos.length > 0 && (
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {propPhotos.map((url, i) => <img key={i} src={url} alt={`Photo ${i + 1}`} className="h-28 w-full rounded-xl border border-white/10 object-cover" />)}
              </div>
            )}
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Button variant="secondary" icon={Download} onClick={() => { void genererPropositionPDF(sim, sim.resultats ?? []).catch((err) => alert(toUserFacingMessage(err, 'Impossible de générer le document.'))); }} className="justify-center">Générer la proposition PDF</Button>
              </div>
          </Card>
        )}

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          {isProp && <Button variant="secondary" onClick={() => setConfirmation(null)} className="justify-center">Retour au récapitulatif</Button>}
          <Button className="justify-center flex-1" size="lg" onClick={() => { window.location.hash = '#/'; window.dispatchEvent(new HashChangeEvent('hashchange')); window.scrollTo({ top: 0, behavior: 'auto' }); }}>RETOUR À L'ACCUEIL</Button>
        </div>
      </div>
    );
  }

  const planifierRdv = async () => {
    if (!rdvForm.date) { alert('Veuillez choisir une date de rendez-vous.'); return; }
    if (rdvSaving) return;
    setRdvSaving(true);
    try {
      const intervenantLabel: Record<string, string> = { technicien: 'Technicien', installateur: 'Installateur / poseur', poseur: 'Poseur', commercial: 'Commercial', autre: 'Autre intervenant' };
      const rdvDate = new Date(`${rdvForm.date}T${rdvForm.heure || '09:00'}:00`);
      const isoDate = Number.isNaN(rdvDate.getTime()) ? new Date(rdvForm.date).toISOString() : rdvDate.toISOString();
      const existing = await fetchAppointments(sim.companyId ?? sim.societeId);
      const dup = existing.find((x) => x.simulationId === sim.id && x.date?.slice(0,16) === isoDate.slice(0,16));
      if (dup) { alert('Un rendez-vous existe déjà pour ce créneau.'); setRdvSaving(false); return; }
      const a = createAppointment({
        prospectId: sim.prospectId,
        simulationId: sim.id,
        clientNom: `${sim.client.prenom ?? ''} ${sim.client.nom ?? ''}`.trim() || 'Client',
        date: isoDate,
        heure: rdvForm.heure || undefined,
        adresse: rdvForm.adresse?.trim() || [sim.client.adresse, sim.client.codePostal, sim.client.ville].filter(Boolean).join(', ') || undefined,
        canal: 'adresse',
        type: rdvForm.intervenant === 'commercial' ? 'rdv-commercial' : 'visite-technique',
        objet: rdvForm.objet.trim() || `Rendez-vous ${intervenantLabel[rdvForm.intervenant] ?? rdvForm.intervenant}`,
        commentaire: `Intervenant demandé : ${intervenantLabel[rdvForm.intervenant] ?? rdvForm.intervenant}`,
        statut: 'programme',
        companyId: sim.companyId ?? sim.societeId,
        ownerId: sim.createdBy ?? sim.ownerId,
      });
      await saveAppointment(a);
      setRdvSaved(true);
      setShowRdv(false);
    } catch (e) {
      console.error('[MDWN] planifierRdv failed:', e);
      alert(toUserFacingMessage(e, 'Impossible de planifier le rendez-vous. Vérifiez les informations puis réessayez.'));
    } finally {
      setRdvSaving(false);
    }
  };

  const genererPropositionPDFAction = async () => {
    if (proposalGenerating) return;
    setProposalGenerating(true);
    try {
      const results = sim.resultats ?? [];
      const totalHT = results.reduce((a, r) => a + (r.coutInstallationEuros ?? r.investissement ?? 0), 0);
      const totalTVA = Math.round(totalHT * 0.055 * 100) / 100;
      const totalTTC = totalHT + totalTVA;
      const aidesIndicatives = results.length > 0 ? (results[0]?.aidesEstimeesEuros ?? 0) : 0;
      const proposalId = createdProposalId ?? genId();
      const reference = proposalRef ?? createProposalRef();
      const proposal = createDraftProposal({
        id: proposalId,
        reference,
        simulationId: sim.id,
        prospectId: sim.prospectId,
        companyId: sim.companyId ?? sim.societeId,
        ownerId: sim.createdBy ?? sim.ownerId,
        status: 'brouillon',
        totalHT,
        totalTVA,
        totalTTC,
        aidesIndicatives,
        photos: propPhotos,
        videos: propVideos,
      });
      await saveProposal(proposal);
      const next: Simulation = { ...sim, statut: 'proposition-envoyee', updatedAt: Date.now(), photos: propPhotos, videos: propVideos };
      update({ statut: 'proposition-envoyee', photos: propPhotos, videos: propVideos });
      syncProspect?.(next, 'devis-envoye');
      setProposalRef(reference);
      setCreatedProposalId(proposalId);
      await genererPropositionPDF({ ...sim, photos: propPhotos, videos: propVideos }, results);
      setConfirmation('proposition');
    } catch (e) {
      console.error('[MDWN] genererPropositionPDFAction failed:', e);
      alert(toUserFacingMessage(e, 'Impossible de générer le document.'));
    } finally {
      setProposalGenerating(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-xl font-black tracking-tight text-white">RÉCAPITULATIF DU DOSSIER</p>
        <div className="mt-4 space-y-3 text-sm">
          <RecapRow label="Client" value={`${sim.client.prenom} ${sim.client.nom}`} />
          <RecapRow label="Logement" value={`${sim.logement.surface} m², ${sim.logement.occupants} occupant${sim.logement.occupants > 1 ? 's' : ''}`} />
          <RecapRow label="Solutions" value={(sim.solutions ?? []).map((s) => SOLUTION_LABEL[s]).join(', ') || '—'} />
          <RecapRow label="Consentement" value={sim.consent?.acceptedCGU && sim.consent?.acceptedContact ? `Accepté (${sim.consent.cguVersion})` : 'Manquant'} />
        </div>
      </div>

      <Card className="p-4 sm:p-5 border-white/10 bg-white/[0.02]">
        <p className="text-sm font-bold text-white">Dossier média (photos & vidéos)</p>
        <p className="mt-1 text-xs text-slate-400">Ajoutez des photos et vidéos au dossier. Ils sont sauvegardés et synchronisés avec la direction.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-300">Ajouter des photos (PNG/JPG)</span>
            <input type="file" accept="image/png,image/jpeg,image/jpg,image/webp" multiple onChange={(e) => void addProposalPhoto(e)} className={fieldClass + ' file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white'} />
            {propPhotoUploading && <p className="mt-1 text-xs text-slate-400">Téléversement photos...</p>}
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-300">Ajouter des vidéos (MP4/WebM/Mov, max 25 Mo)</span>
            <input type="file" accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v" multiple onChange={(e) => void addProposalVideo(e)} className={fieldClass + ' file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white'} />
            {propVideoUploading && <p className="mt-1 text-xs text-slate-400">Téléversement vidéos...</p>}
          </label>
        </div>
        {propPhotos.length > 0 && (
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {propPhotos.map((url, i) => (
              <div key={i} className="relative">
                <img src={url} alt={`Photo ${i + 1}`} className="h-28 w-full rounded-xl border border-white/10 object-cover" />
                <button type="button" onClick={() => { const next = propPhotos.filter((_, j) => j !== i); setPropPhotos(next); update({ photos: next }); }} className="absolute right-1 top-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] text-white">Retirer</button>
              </div>
            ))}
          </div>
        )}
        {propVideos.length > 0 && (
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {propVideos.map((url, i) => (
              <div key={i} className="relative rounded-xl border border-white/10 bg-black/20 p-1">
                <video src={url} controls className="h-36 w-full rounded-lg object-cover" />
                <button type="button" onClick={() => { const next = propVideos.filter((_, j) => j !== i); setPropVideos(next); update({ videos: next }); }} className="absolute right-2 top-2 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] text-white">Retirer</button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="flex flex-col gap-3">
        <Button onClick={() => void genererPropositionPDFAction()} size="lg" icon={Download} className="justify-center" disabled={proposalGenerating}>{proposalGenerating ? 'Génération en cours...' : 'GÉNÉRER ET TÉLÉCHARGER LA PROPOSITION PDF'}</Button>
      </div>
            {(() => { const p = prospects.find((x) => x.id === sim.prospectId); if (!p) return null; return (
        <Card className="p-4 sm:p-5 border-white/10 bg-white/[0.02]">
          <p className="text-sm font-bold text-white">Suivi vente (après bon pour accord)</p>
          <p className="mt-1 text-xs text-slate-400">Marquez le statut de la vente pour ce client. Il sera visible dans Mes prospects.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {([
              ['acceptee','Accepté','bg-emerald-500/15 text-emerald-300 border-emerald-500/30'],
              ['refusee','Refusé','bg-red-500/15 text-red-300 border-red-500/30'],
              ['en-attente','En attente','bg-sky-500/15 text-sky-300 border-sky-500/30'],
              ['a-recontacter','À recontacter','bg-sky-500/15 text-sky-300 border-sky-500/30'],
            ] as const).map(([val,label,cls]) => (
              <button key={val} type="button" onClick={() => {
                const patch: any = { statutVente: val };
                if (val === 'acceptee') patch.statut = 'gagne';
                if (val === 'refusee') patch.statut = 'perdu';
                if (val === 'a-recontacter') patch.statut = 'a-rappeler';
                if (val !== 'a-recontacter') patch.dateRappelVente = undefined;
                updateProspect(p.id, patch);
              }} className={`rounded-lg border px-3 py-2 text-xs font-bold transition ${p.statutVente===val ? cls : 'border-white/10 bg-white/[0.03] text-slate-300 hover:text-white'}`}>{label}</button>
            ))}
          </div>
          {p.statutVente === 'a-recontacter' && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <label className="text-[11px] text-slate-400">Date de rappel :</label>
              <input type="date" value={p.dateRappelVente ?? ''} onChange={(e) => updateProspect(p.id, { dateRappelVente: e.target.value || undefined })} className={fieldClass + ' w-auto px-3 py-1.5 text-xs'} />
              {p.dateRappelVente && <span className="text-[11px] text-sky-300">Rappel prévu le {new Date(p.dateRappelVente).toLocaleDateString('fr-FR')}</span>}
            </div>
          )}
          <div className="mt-3">
            <label className="mb-1 block text-[11px] text-slate-400">Description du suivi</label>
            <textarea value={p.noteVente ?? ''} onChange={(e) => updateProspect(p.id, { noteVente: e.target.value })} placeholder={`Ex: Par téléphone ou rendez-vous à l'adresse ${[p.adresse,p.codePostal,p.ville].filter(Boolean).join(' ') || ''}`.trim()} className={fieldClass + ' min-h-[64px] w-full px-3 py-2 text-xs'} />
            <p className="mt-1 text-[11px] text-slate-500">Adresse client : {[p.adresse, p.codePostal, p.ville].filter(Boolean).join(' ') || 'Non renseignée'}</p>
          </div>
          <div className="mt-3 flex justify-end">
            <button type="button" onClick={() => { updateProspect(p.id, { statutVente: p.statutVente, noteVente: p.noteVente ?? '', dateRappelVente: p.dateRappelVente, updatedAt: Date.now() } as any); alert('Suivi validé. Visible dans le tableau de bord Direction.'); }} className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/20">Valider le suivi</button>
          </div>
        </Card>
      ); })()}

      <Card className="p-4 sm:p-5 border-emerald-500/20 bg-emerald-500/[0.04]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-white flex items-center gap-2"><CalendarClock className="h-4 w-4 text-emerald-300" /> Proposer un rendez-vous</p>
            <p className="mt-1 text-xs text-slate-400">Planifiez une visite avec un technicien, installateur/poseur ou un autre commercial.</p>
          </div>
          {!rdvSaved && (
            <Button variant="secondary" size="sm" onClick={() => setShowRdv((v) => !v)}>{showRdv ? 'Fermer' : 'Planifier'}</Button>
          )}
        </div>

        {rdvSaved && (
          <div className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-3 text-sm text-emerald-200">
            <p>Rendez-vous planifié. Ajoutez-le à votre agenda pour ne pas l'oublier.</p>
            <div className="mt-3">
              <CalendarActions
                appointment={{
                  id: `rdv-${sim.id}-${rdvForm.date}`,
                  clientNom: `${sim.client.prenom} ${sim.client.nom}`.trim() || 'Client',
                  date: (() => { const d = new Date(`${rdvForm.date}T${rdvForm.heure || '09:00'}:00`); return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString(); })(),
                  adresse: [sim.client.adresse, sim.client.codePostal, sim.client.ville].filter(Boolean).join(' '),
                  objet: rdvForm.objet || `RDV qualifié – ${sim.client.prenom} ${sim.client.nom}`.trim(),
                  commentaire: 'Rendez-vous qualifié planifié depuis la simulation.',
                  type: 'rdv-commercial',
                }}
              />
            </div>
          </div>
        )}

        {showRdv && !rdvSaved && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-300">Date</span>
              <input type="date" className={fieldClass} value={rdvForm.date} onChange={(e) => setRdvForm((f) => ({ ...f, date: e.target.value }))} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-300">Heure</span>
              <input type="time" className={fieldClass} value={rdvForm.heure} onChange={(e) => setRdvForm((f) => ({ ...f, heure: e.target.value }))} />
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-xs font-bold text-slate-300">Intervenant</span>
              <select className={fieldClass} value={rdvForm.intervenant} onChange={(e) => setRdvForm((f) => ({ ...f, intervenant: e.target.value }))}>
                <option value="technicien">Technicien</option>
                <option value="installateur">Installateur / poseur</option>
                <option value="poseur">Poseur</option>
                <option value="commercial">Autre commercial</option>
                <option value="autre">Autre intervenant</option>
              </select>
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-xs font-bold text-slate-300">Adresse du rendez-vous</span>
              <div className="flex gap-2">
                <input className={fieldClass} value={rdvForm.adresse} onChange={(e) => setRdvForm((f) => ({ ...f, adresse: e.target.value }))} placeholder="Adresse du client" />
                <button type="button" onClick={() => { const a = [sim.client.adresse, sim.client.codePostal, sim.client.ville].filter(Boolean).join(', '); setRdvForm((f)=>({ ...f, adresse: a })); navigator.clipboard?.writeText(a).catch(()=>{}); }} className="shrink-0 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-xs text-slate-300 hover:text-white">Auto/Copier</button>
              </div>
            </label>
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-xs font-bold text-slate-300">Objet / notes (optionnel)</span>
              <input className={fieldClass} value={rdvForm.objet} onChange={(e) => setRdvForm((f) => ({ ...f, objet: e.target.value }))} placeholder="Ex. Visite technique pour validation installation" />
            </label>
            <div className="sm:col-span-2 flex justify-end">
              <Button onClick={() => void planifierRdv()} disabled={rdvSaving}>{rdvSaving ? 'Planification...' : 'Confirmer le rendez-vous'}</Button>
            </div>
          </div>
        )}
      </Card>

      {([branding.videoUrl1, branding.videoUrl2, branding.videoUrl3].filter((u): u is string => Boolean(u && u.trim()))) .length > 0 && (
        <Card className="p-4 sm:p-5 border-[#4285F4]/20 bg-[#4285F4]/[0.04]">
          <p className="text-sm font-bold text-white">Vidéos utiles pour votre projet</p>
          <p className="mt-1 text-xs text-slate-400">Ressources vidéo sélectionnées par votre entreprise pour vous guider.</p>
          <div className="mt-3 flex flex-col gap-2">
            {[branding.videoUrl1, branding.videoUrl2, branding.videoUrl3].filter((u): u is string => Boolean(u && u.trim())).map((url, i) => (
              <a key={url + i} href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-[#7DD3FC] hover:bg-white/[0.06] hover:text-white transition break-all">
                <span className="shrink-0 text-xs font-bold text-slate-400">Vidéo {i + 1}</span>
                <span className="underline underline-offset-2">{url}</span>
              </a>
            ))}
          </div>
        </Card>
      )}

      <p className="text-xs text-slate-500">La proposition est créée en brouillon. La signature électronique et l’envoi automatique ne sont pas encore disponibles.</p>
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
