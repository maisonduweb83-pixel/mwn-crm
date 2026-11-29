import { jsPDF } from 'jspdf';
import type { Simulation, SimulationResult } from '../types';

const COORDONNÉES = 'Maison du Web Numérique — 226 rue du Général Michel Audeoud, 83000 Toulon';
const CONTACT = 'maisonduweb83@gmail.com · 06 95 38 63 28 · SIRET 10059780600015';
const MENTIONS = 'Mentions légales : les estimations commerciales (production, économies, aides) sont indicatives et doivent être validées par une étude technique définitive.';
const CONDITIONS = 'Conditions commerciales : à valider selon la convention commerciale en vigueur.';

export function genererPropositionPDF(sim: Simulation, results?: SimulationResult[]): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 40;

  // Logo Maison du Web Numérique
  doc.setFillColor(37, 99, 235);
  doc.roundedRect(margin, 40, 56, 56, 8, 8, 'F');
  doc.setFillColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.moveTo(margin + 24, 58);
  doc.lineTo(margin + 40, 28);
  doc.lineTo(margin + 56, 58);
  doc.lineTo(margin + 24, 58);
  doc.fill();

  // En-tête
  doc.setFontSize(20);
  doc.text('Maison du Web Numérique — Proposition énergétique', margin + 72, 60);
  doc.setFontSize(9);
  doc.text(COORDONNÉES, margin + 72, 76);
  doc.text(CONTACT, margin + 72, 90);

  // Client
  doc.setFontSize(12);
  doc.text(`Client : ${sim.client.prenom} ${sim.client.nom}`, margin, 120);
  doc.text(`Adresse : ${sim.client.adresse}, ${sim.client.codePostal} ${sim.client.ville}`, margin, 136);
  doc.text(`Téléphone : ${sim.client.telephone}`, margin, 152);
  doc.text(`Logement : ${sim.logement.surface} m², ${sim.logement.occupants} occupants`, margin, 168);

  // Résultats
  let y = 200;
  for (const r of results ?? sim.resultats ?? []) {
    doc.setFontSize(12);
    doc.text(`Solution : ${r.solution}`, margin, y);
    if (r.recommandeKwc) doc.text(`Puissance recommandée : ${r.recommandeKwc} kWc`, margin, y + 14);
    if (r.productionAnnuelleKwh) doc.text(`Production annuelle : ${r.productionAnnuelleKwh} kWh`, margin, y + 28);
    if (r.economieAnneeEuros) doc.text(`Économies annuelles : ${r.economieAnneeEuros} €`, margin, y + 42);
    if (r.coutInstallationEuros) doc.text(`Coût d’installation : ${r.coutInstallationEuros} €`, margin, y + 56);
    y += 72;
  }

  // Mentions
  doc.setFontSize(9);
  doc.text(MENTIONS, margin, y + 20);
  doc.text(CONDITIONS, margin, y + 34);

  const safeName = (sim.client.nom || 'client').replace(/[^a-zA-Z0-9-_ ]/g, '').trim().replace(/\s+/g, '-');
  doc.save(`proposition-${safeName}.pdf`);
}
