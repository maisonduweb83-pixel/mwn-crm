import { saveJSON, LS } from './storage';
import type { Prospect, Simulation } from '../types';

export function seedDemoData(): void {
  // Prospects
  const prospects: Prospect[] = [
    { id: 'demo_p1', nom: 'Bernard', prenom: 'Claire', telephone: '06 10 20 30 40', commune: 'Toulon', statut: 'simulation-effectuee', createdAt: Date.now() - 86400000 * 3 },
    { id: 'demo_p2', nom: 'Martin', prenom: 'Jean', telephone: '06 20 30 40 50', commune: 'Hyères', statut: 'rendez-vous', createdAt: Date.now() - 86400000 * 5 },
    { id: 'demo_p3', nom: 'Dubois', prenom: 'Marie', telephone: '06 30 40 50 60', commune: 'Fréjus', statut: 'devis-envoye', createdAt: Date.now() - 86400000 * 7 },
    { id: 'demo_p4', nom: 'Petit', prenom: 'Luc', telephone: '06 40 50 60 70', commune: 'Draguignan', statut: 'gagne', createdAt: Date.now() - 86400000 * 10, simulationId: 'demo_s1' },
    { id: 'demo_p5', nom: 'Moreau', prenom: 'Sophie', telephone: '06 50 60 70 80', commune: 'Aix-en-Provence', statut: 'nouveau', createdAt: Date.now() - 86400000 * 1 },
    { id: 'demo_p6', nom: 'Leroy', prenom: 'Pierre', telephone: '06 60 70 80 90', commune: 'Marseille', statut: 'perdu', createdAt: Date.now() - 86400000 * 14 },
  ];
  saveJSON(LS.prospects, prospects);

  // Simulations
  const sims: Simulation[] = [
    {
      id: 'demo_s1', client: { nom: 'Petit', prenom: 'Luc', telephone: '06 40 50 60 70', adresse: '5 rue des Pins', codePostal: '83300', ville: 'Draguignan' },
      logement: { type: 'maison', surface: 120, occupants: 4, anneeConstruction: '2005', proprietaire: true, chauffageActuel: 'gaz', eauChaudeActuel: 'ballon-gaz' },
      solutions: ['pv'], statut: 'enregistrée', etape: 6, createdAt: Date.now() - 86400000 * 10, updatedAt: Date.now() - 86400000 * 10, options: [],
      resultats: [{ solution: 'pv', recommandeKwc: 6, nbPanneaux: 14, surfaceNecessaireM2: 25, productionAnnuelleKwh: 6300, productionMensuelleKwh: [], autoconsommationPct: 80, surplusKwh: 1500, economieAnneeEuros: 375, retourSurInvestissementAns: 48, coutInstallationEuros: 18000, aidesEstimeesEuros: 2500, investissement: 18000, hypotheses: ['Estimation commerciale.'] }],
    },
    {
      id: 'demo_s2', client: { nom: 'Bernard', prenom: 'Claire', telephone: '06 10 20 30 40', adresse: '12 avenue de la République', codePostal: '83000', ville: 'Toulon' },
      logement: { type: 'maison', surface: 95, occupants: 3, anneeConstruction: '1998', proprietaire: true, chauffageActuel: 'fioul', eauChaudeActuel: 'ballon-electrique' },
      solutions: ['pac-air-eau'], statut: 'en-cours', etape: 4, createdAt: Date.now() - 86400000 * 3, updatedAt: Date.now() - 86400000 * 3, options: [],
    },
    {
      id: 'demo_s3', client: { nom: 'Dubois', prenom: 'Marie', telephone: '06 30 40 50 60', adresse: '8 rue du Port', codePostal: '83600', ville: 'Fréjus' },
      logement: { type: 'maison', surface: 140, occupants: 5, anneeConstruction: '2010', proprietaire: true, chauffageActuel: 'gaz', eauChaudeActuel: 'ballon-gaz' },
      solutions: ['pv', 'pac-air-eau', 'ballon'], statut: 'proposition-envoyee', etape: 6, createdAt: Date.now() - 86400000 * 7, updatedAt: Date.now() - 86400000 * 7, options: [],
      resultats: [
        { solution: 'pv', recommandeKwc: 9, productionAnnuelleKwh: 9450, economieAnneeEuros: 500, coutInstallationEuros: 24000, aidesEstimeesEuros: 2500, investissement: 24000, hypotheses: [] },
        { solution: 'pac-air-eau', puissanceThermaleNecessaire: 9, economieEstimeeEuros: 800, coutInstallationEuros: 6900, aidesEstimeesEuros: 2500, investissement: 6900, hypotheses: [] },
        { solution: 'ballon', volumeBallon: 250, coutInstallationEuros: 900, aidesEstimeesEuros: 0, investissement: 900, hypotheses: [] },
      ],
    },
  ];
  saveJSON(LS.sims, sims);

  // Link prospect to simulation
  prospects[3].simulationId = 'demo_s1';
  saveJSON(LS.prospects, prospects);
}

export function resetDemoData(): void {
  saveJSON(LS.sims, []);
  saveJSON(LS.prospects, []);
}
