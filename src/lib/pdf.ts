import { jsPDF } from 'jspdf';
import type { Invoice, Simulation, SimulationResult } from '../types';
import { loadBranding, type SocieteParametres } from './branding';

export interface PdfOptions {
  branding?: SocieteParametres;
  reference?: string;
  mode?: 'simulation' | 'proposition';
}

function eur(n?: number | null): string {
  if (n == null || !Number.isFinite(n)) return '-';
  const v = Math.round(n);
  const parts = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const sign = v < 0 ? '-' : '';
  return `${sign}${parts} EUR`;
}

export function sanitizePdfText(input: unknown): string {
  let t = String(input ?? '');
  t = t.replace(/[\u202F\u00A0\u2007\u2060]/g, ' ');
  t = t.replace(/€/g, 'EUR').replace(/â‚¬/g, 'EUR');
  t = t.replace(/Ã©/g, 'é').replace(/Ã¨/g, 'è').replace(/Ãª/g, 'ê').replace(/Ã«/g, 'ë').replace(/Ã /g, 'à').replace(/Ã¢/g, 'â');
  t = t.replace(/Ã´/g, 'ô').replace(/Ã¶/g, 'ö').replace(/Ã¹/g, 'ù').replace(/Ã»/g, 'û').replace(/Ã¼/g, 'ü');
  t = t.replace(/Ã§/g, 'ç').replace(/Ã®/g, 'î').replace(/Ã¯/g, 'ï').replace(/Ã‰/g, 'É').replace(/Ã€/g, 'À').replace(/Ã"/g, 'Ô');
  t = t.replace(/Â°/g, '°').replace(/Â²/g, '²').replace(/â€™/g, "'").replace(/â€“/g, '-').replace(/â€”/g, '-').replace(/Å"/g, 'œ');
  t = t.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
  t = t.replace(/[ ]{2,}/g, ' ');
  return t.trim();
}

function safeFile(s: string): string {
  return s.replace(/[^a-zA-Z0-9-_ ]/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'document';
}

function hexToRgb(hex?: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex || '').trim());
  if (!m) return [37, 99, 235];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function createPdfBlobUrl(doc: jsPDF): string {
  const blob = doc.output('blob');
  if (!blob || blob.size === 0) throw new Error('Le PDF généré est vide.');
  return URL.createObjectURL(blob);
}

export async function downloadPdfDoc(doc: jsPDF, filename: string): Promise<void> {
  const safeName = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
  const blob = doc.output('blob');
  if (!blob || blob.size === 0) throw new Error('Le PDF généré est vide.');

  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = safeName;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}

function solutionLabel(id: string): string {
  const map: Record<string, string> = { pv: 'Photovoltaïque', 'pac-air-eau': 'PAC Air/Eau', 'pac-air-air': 'PAC Air/Air', geothermie: 'Géothermie', solarothermie: 'Solarothermie', ballon: 'Ballon thermodynamique' };
  return map[id] ?? id;
}

function annualSaving(r: SimulationResult): number {
  return r.economieAnneeEuros ?? r.economieEstimeeEuros ?? (r.economieAnnuelleKwh ? Math.round(r.economieAnnuelleKwh * 0.25) : 0);
}
function invest(r: SimulationResult): number { return r.coutInstallationEuros ?? r.investissement ?? 0; }
function aides(r: SimulationResult): number { return r.aidesEstimeesEuros ?? 0; }

export function buildPropositionPDF(sim: Simulation, results?: SimulationResult[], options: PdfOptions = {}): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const _origText = doc.text.bind(doc);
  const _origSplit = doc.splitTextToSize.bind(doc);
  (doc as any).text = (text: any, x: any, y: any, options?: any, transform?: any) => {
    const t = Array.isArray(text) ? text.map(sanitizePdfText) : sanitizePdfText(text);
    return _origText(t as any, x, y, options, transform);
  };
  (doc as any).splitTextToSize = (text: any, maxLen: number, options?: any) => _origSplit(sanitizePdfText(text), maxLen, options);
  const margin = 34;
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const contentW = pageW - margin * 2;
  const branding = options.branding ?? loadBranding();
  const res = results ?? sim.resultats ?? [];
  const client = sim.client ?? ({ prenom: '', nom: '', adresse: '', codePostal: '', ville: '', telephone: '', email: '' } as Simulation['client']);
  const logement = sim.logement ?? ({ type: '', surface: 0, occupants: 0 } as unknown as Simulation['logement']);
  const dateStr = new Date(sim.updatedAt || sim.createdAt || Date.now()).toLocaleDateString('fr-FR');
  const ref = options.reference ?? ('PROP-' + new Date(sim.createdAt || Date.now()).toISOString().slice(0,10).replace(/-/g,'') + '-' + (sim.id || '0000').slice(0,4).toUpperCase());
  const primary: [number, number, number] = hexToRgb(branding.couleurPrimaire);
  const dark: [number, number, number] = [15, 23, 42];
  const muted: [number, number, number] = [71, 85, 105];
  const light: [number, number, number] = [241, 245, 249];
  const warn: [number, number, number] = [180, 83, 9];

  const totalInvest = res.reduce((a, r) => a + invest(r), 0);
  const totalAides = res.reduce((a, r) => a + aides(r), 0);
  const totalEco = res.reduce((a, r) => a + annualSaving(r), 0);
  const tvaRate = 0.055;
  const tva = Math.round(totalInvest * tvaRate);
  const totalTTC = totalInvest + tva;
  const roiYear = totalEco > 0 ? totalInvest / totalEco : null;
  const company = branding.nomCommercial || 'Organisation';
  const companyAddr = [branding.adresse, [branding.codePostal, branding.ville].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const companyContact = [branding.telephone, branding.email, branding.siteWeb].filter(Boolean).join(' · ');
  const clientName = `${client.prenom ?? ''} ${client.nom ?? ''}`.trim() || '—';
  const projectAddr = [client.adresse, client.codePostal, client.ville].filter(Boolean).join(', ') || '—';

  const txt = (text: string, x: number, yPos: number, opts2: { size?: number; bold?: boolean; color?: [number,number,number]; align?: 'left'|'right'|'center'; maxW?: number } = {}) => {
    doc.setFont('helvetica', opts2.bold ? 'bold' : 'normal');
    doc.setFontSize(opts2.size ?? 9);
    doc.setTextColor(...(opts2.color ?? muted));
    const lines = opts2.maxW ? doc.splitTextToSize(text, opts2.maxW) : [text];
    doc.text(lines, x, yPos, { align: opts2.align ?? 'left' });
    return lines.length;
  };

  const box = (x: number, by: number, w: number, h: number, fill: [number,number,number] = light) => {
    doc.setFillColor(...fill);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, by, w, h, 4, 4, 'FD');
  };

  // ===================== PAGE 1 =====================
  doc.setFillColor(...primary);
  doc.rect(0, 0, pageW, 92, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(22);
  doc.text(company, margin, 38);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
  const headerContact = [companyAddr, companyContact].filter(Boolean).join(' | ');
  doc.text(doc.splitTextToSize(headerContact, contentW * 0.62), margin, 54);

  doc.setFillColor(255, 255, 255);
  doc.roundedRect(pageW - margin - 210, 14, 210, 64, 4, 4, 'F');
  doc.setTextColor(...dark); doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
  doc.text('PROPOSITION COMMERCIALE', pageW - margin - 200, 30);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...muted);
  doc.text(`N° : ${ref}`, pageW - margin - 200, 44);
  doc.text(`Date : ${dateStr}`, pageW - margin - 200, 56);
  doc.text(doc.splitTextToSize(`Projet : ${projectAddr}`, 190).slice(0, 1), pageW - margin - 200, 68);

  // Logo (data URL only for sync rendering)
  const logoPos = branding.logoPosition ?? 'top-left';
  const logoUrl = (branding.logoUrl || '').trim();
  if (logoUrl && logoPos !== 'none' && logoUrl.startsWith('data:image/')) {
    try {
      const fmt = logoUrl.includes('image/png') ? 'PNG' : logoUrl.includes('image/webp') ? 'WEBP' : 'JPEG';
      const lw = Math.max(40, Math.min(180, branding.logoWidth ?? 120));
      const lh = lw * 0.45;
      const lm = Math.max(0, Math.min(60, branding.logoMargin ?? 24));
      let lx = margin; let ly = 18;
      if (logoPos.endsWith('center')) lx = (pageW - lw) / 2;
      if (logoPos.endsWith('right')) lx = pageW - margin - lw;
      if (logoPos.startsWith('bottom')) ly = pageH - lm - lh;
      else ly = Math.max(10, lm - 6);
      doc.addImage(logoUrl, fmt as any, lx, ly, lw, lh);
    } catch { /* ignore logo render errors */ }
  }

  let y = 108;
  const col1 = margin + 10; const col2 = margin + contentW / 2;
  const addrLines = doc.splitTextToSize(`Adresse du projet : ${projectAddr}`, contentW - 24);
  const addrBlockH = Math.max(1, addrLines.length) * 10;
  const clientBoxH = Math.max(74, 56 + addrBlockH);
  box(margin, y, contentW, clientBoxH);
  txt('CLIENT & PROJET', margin + 10, y + 14, { size: 9, bold: true, color: dark });
  txt(`Client : ${clientName}`, col1, y + 28, { size: 8.5, color: dark, maxW: contentW / 2 - 20 });
  txt(`Téléphone : ${client.telephone || '-'}`, col1, y + 40, { size: 8, maxW: contentW / 2 - 20 });
  txt(`Email : ${client.email || '-'}`, col1, y + 52, { size: 8, maxW: contentW / 2 - 20 });
  doc.setFont('helvetica','normal'); doc.setFontSize(8); doc.setTextColor(...muted);
  doc.text(addrLines, col1, y + 64);
  txt(`Logement : ${logement.type || '-'} ? ${logement.surface ? logement.surface + ' m2' : '-'} ? ${logement.occupants ? logement.occupants + ' occupant(s)' : '-'}`, col2, y + 28, { size: 8, maxW: contentW / 2 - 20 });
  const solutionsText = (sim.solutions ?? []).map(solutionLabel).join(', ') || '-';
  txt(`Solutions : ${solutionsText}`, col2, y + 40, { size: 8, maxW: contentW / 2 - 20 });
  y += clientBoxH + 12;

  txt('PRÉSENTATION DU PROJET ET DES PRESTATIONS', margin, y, { size: 10, bold: true, color: dark }); y += 14;
  for (const r of res.slice(0, 2)) {
    box(margin, y, contentW, 44);
    txt(solutionLabel(r.solution), margin + 8, y + 13, { size: 9, bold: true, color: dark });
    const details: string[] = [];
    if (r.recommandeKwc) details.push(`Puissance ${r.recommandeKwc} kWc`);
    if (r.nbPanneaux) details.push(`${r.nbPanneaux} panneaux (est.)`);
    if (r.puissancePacKw) details.push(`PAC ${r.puissancePacKw} kW`);
    if (r.scop) details.push(`SCOP ${r.scop}`);
    if (r.volumeBallon) details.push(`Ballon ${r.volumeBallon} L`);
    if (r.surfaceNecessaireM2) details.push(`Surface ${r.surfaceNecessaireM2} m²`);
    if (r.productionAnnuelleKwh) details.push(`Prod. ${r.productionAnnuelleKwh.toLocaleString('fr-FR')} kWh/an`);
    if (r.autoconsommationPct) details.push(`Autoconso ${r.autoconsommationPct}%`);
    txt(details.join(' · ') || 'Caractéristiques selon simulation', margin + 8, y + 26, { size: 7.8, maxW: contentW - 16 });
    txt('Prestations incluses : étude, fourniture, installation, mise en service (selon devis définitif et visite technique).', margin + 8, y + 37, { size: 7.2, color: muted, maxW: contentW - 16 });
    y += 49;
  }
  if (res.length === 0) { txt('Aucun résultat de simulation disponible.', margin, y + 10, { size: 8, color: warn }); y += 20; }
  y += 4;

  txt('TABLEAU FINANCIER (INDICATIF)', margin, y, { size: 10, bold: true, color: dark }); y += 10;
  const finRows: Array<[string, string, boolean?]> = [
    ['Prix total installation HT (indicatif)', eur(totalInvest)],
    [`TVA indicative (${Math.round(tvaRate * 1000) / 10}% à confirmer)`, eur(tva)],
    ['Prix total TTC indicatif', eur(totalTTC), true],
    ['Aides possibles estimées (indicatif, à confirmer)', totalAides > 0 ? eur(totalAides) : 'Aucune aide estimée'],
    ['Reste à charge estimé après aides possibles', eur(Math.max(0, totalTTC - totalAides)), true],
    ['Solutions de financement', 'Comptant, autofinancement par économies, ou crédit partenaire (à confirmer)'],
  ];
  const rowH = 18;
  finRows.forEach(([k, v, emph], idx) => {
    const yy = y + idx * rowH;
    doc.setFillColor(...(idx % 2 === 0 ? [255,255,255] as [number,number,number] : light));
    doc.rect(margin, yy, contentW, rowH, 'F');
    doc.setDrawColor(226,232,240); doc.rect(margin, yy, contentW, rowH);
    txt(k, margin + 6, yy + 12, { size: 8.2, bold: !!emph, color: dark, maxW: contentW * 0.58 });
    txt(v, margin + contentW - 6, yy + 12, { size: 8.2, bold: !!emph, color: emph ? primary : dark, align: 'right', maxW: contentW * 0.38 });
  });
  y += finRows.length * rowH + 10;

  txt('ANALYSE DE RENTABILITÉ (ESTIMATIONS NON GARANTIES)', margin, y, { size: 10, bold: true, color: dark }); y += 10;
  const yearsList = [5,10,15,20,25];
  const coutActuel = res.reduce((a, r) => a + (r.coutActuelEuros ?? 0), 0);
  const coutAvec = res.reduce((a, r) => a + (r.coutPacEuros ?? 0), 0);
  const hasCosts = coutActuel > 0 || coutAvec > 0;
  const tY = y;
  const cols = [margin, margin+48, margin+130, margin+220, margin+320, margin+420, margin+490];
  doc.setFillColor(...light); doc.rect(margin, tY, contentW, 15, 'F');
  ['Période','Sans installation','Avec l\'équipement','Économies cumulées','Gain net','ROI'].forEach((h,ci)=> txt(h, cols[ci]+2, tY+10, {size:6.8, bold:true, color:dark, maxW: (cols[ci+1]??margin+contentW)-cols[ci]-4}));
  yearsList.forEach((yr, i2) => {
    const yy = tY + 15 + i2 * 13;
    if (i2 % 2 === 0) { doc.setFillColor(252,253,255); doc.rect(margin, yy, contentW, 13, 'F'); }
    const ecoCum = totalEco * yr;
    const gainNet = ecoCum - totalInvest;
    const roi = roiYear ? (yr >= roiYear ? 'Atteint' : `${roiYear.toFixed(1)}a`) : '—';
    const vals = [`${yr} ans`, hasCosts ? eur(coutActuel*yr) : '—', hasCosts ? eur(coutAvec*yr) : '—', eur(ecoCum), eur(gainNet), i2===0 ? (roiYear? `${roiYear.toFixed(1)} ans`:'—') : roi];
    vals.forEach((v, ci) => txt(v, cols[ci]+2, yy+9, { size: 6.7, color: ci===4 ? (gainNet>=0?[22,163,74]:[220,38,38]) as [number,number,number] : muted, maxW: (cols[ci+1]??margin+contentW)-cols[ci]-4 }));
  });
  y = tY + 15 + yearsList.length * 13 + 6;
  txt(`Économies annuelles estimées : ${eur(totalEco)} · Gains cumulés 25 ans : ${eur(totalEco*25)} · Rentabilité globale 25 ans : ${eur(totalEco*25-totalInvest)}`, margin, y, { size: 7, color: dark, maxW: contentW });
  y += 10;
  txt('Hypothèses : données saisies, tarifs/usage moyens, performance réelle variable. Aucune projection n\'est une économie garantie.', margin, y, { size: 6.5, color: warn, maxW: contentW });
  y += 10;

  // Bar chart économies par paliers (5,10,15,20,25 ans)
  const chartH = 88; const chartW2 = contentW; const chartX = margin; const chartY = y;
  doc.setDrawColor(226,232,240); doc.setFillColor(255,255,255); doc.rect(chartX, chartY, chartW2, chartH, 'FD');
  const maxV = Math.max(totalEco * 25, totalInvest, 1);
  const plotL = chartX + 36; const plotR = chartX + chartW2 - 10; const plotT = chartY + 14; const plotB = chartY + chartH - 22;
  const plotW = plotR - plotL; const plotH2 = plotB - plotT;
  doc.setDrawColor(241,245,249); doc.setLineWidth(0.5);
  for (let g=0; g<=4; g++) { const gy = plotB - (g/4)*plotH2; doc.line(plotL, gy, plotR, gy); }
  doc.setFont('helvetica','normal'); doc.setFontSize(6); doc.setTextColor(100,116,139);
  for (let g=0; g<=4; g++) {
    const val = (maxV*g/4); const gy = plotB - (g/4)*plotH2;
    const label = val >= 1000 ? `${Math.round(val/1000)} k EUR` : `${Math.round(val)} EUR`;
    doc.text(label, chartX + 2, gy + 2);
  }
  const yearsAll = [5,10,15,20,25];
  const barGap = plotW / yearsAll.length;
  const barW = Math.min(52, barGap * 0.5);
  const invY = plotB - (totalInvest/maxV)*plotH2;
  doc.setDrawColor(148,163,184); doc.setLineWidth(0.9);
  doc.line(plotL, invY, plotR, invY);
  for (let idx2=0; idx2<yearsAll.length; idx2++) {
    const yr = yearsAll[idx2];
    const val = totalEco * yr;
    const x = plotL + idx2 * barGap + (barGap - barW) / 2;
    const h = Math.max(0, (val/maxV) * plotH2);
    const topY = plotB - h;
    doc.setFillColor(37, 99, 235); doc.rect(x, topY, barW, h, 'F');
    doc.setDrawColor(30, 64, 175); doc.setLineWidth(0.3); doc.rect(x, topY, barW, h);
    doc.setDrawColor(147, 197, 253); doc.setLineWidth(1);
    doc.line(x + barW/2, Math.max(plotT, topY - 4), x + barW/2, topY);
    doc.line(x + 2, Math.max(plotT, topY - 4), x + barW - 2, Math.max(plotT, topY - 4));
    doc.setFont('helvetica','bold'); doc.setFontSize(6.5); doc.setTextColor(15,23,42);
    doc.text(`${yr} ans`, x + barW/2, plotB + 9, { align: 'center' });
    doc.setFont('helvetica','normal'); doc.setFontSize(6); doc.setTextColor(37,99,235);
    doc.text(eur(val), x + barW/2, plotB + 17, { align: 'center' });
  }
  doc.setFillColor(37,99,235); doc.rect(plotL, chartY+2, 7, 3, 'F');
  doc.setFont('helvetica','normal'); doc.setFontSize(5.8); doc.setTextColor(37,99,235);
  doc.text('Économies cumulées', plotL+10, chartY+5);
  doc.setDrawColor(148,163,184); doc.setLineWidth(0.8); doc.line(plotL+82, chartY+3.5, plotL+90, chartY+3.5);
  doc.setTextColor(100,116,139); doc.text('Investissement initial', plotL+93, chartY+5);
  y = chartY + chartH + 8;

  txt('PRÉVISIONS D\'ÉCONOMIES', margin, y, { size: 10, bold: true, color: dark }); y += 10;
  const pedo = [
    `Économies annuelles estimées : ${eur(totalEco)} par an, selon les données saisies et les hypothèses de calcul.`,
    `Économies cumulées estimées : ${eur(totalEco * 5)} à 5 ans, ${eur(totalEco * 15)} à 15 ans, ${eur(totalEco * 25)} à 25 ans (indicatif, non garanti).`,
    `Aides et financement : ${totalAides > 0 ? `aides possibles estimées à ${eur(totalAides)} (indicatif, sous réserve d'éligibilité)` : 'aides à vérifier selon éligibilité'}. Financement possible : comptant, autofinancement par économies, ou crédit partenaire (conditions à confirmer).`,
  ];
  for (const pLine of pedo) {
    if (y > pageH - 36) break;
    const lines = doc.splitTextToSize(`• ${pLine}`, contentW);
    doc.setFont('helvetica','normal'); doc.setFontSize(7.2); doc.setTextColor(...muted);
    doc.text(lines, margin, y);
    y += lines.length * 8.5 + 2;
  }

  doc.setFont('helvetica','normal'); doc.setFontSize(7); doc.setTextColor(148,163,184);
  doc.text(`${company} · ${ref} · ${dateStr} · Document indicatif non contractuel`, margin, pageH - 20);
  doc.text('Page 1/2', pageW - margin - 30, pageH - 20);

  // ===================== PAGE 2 =====================
  doc.addPage();
  doc.setFillColor(...primary); doc.rect(0, 0, pageW, 50, 'F');
  doc.setTextColor(255,255,255); doc.setFont('helvetica','bold'); doc.setFontSize(16);
  doc.text('BON POUR ACCORD / BON DE COMMANDE', margin, 32);
  doc.setFont('helvetica','normal'); doc.setFontSize(8);
  doc.text(`${company} · Réf. ${ref} · ${dateStr}`, pageW - margin, 32, { align: 'right' });

  y = 62;
  // Identification parties
  const leftX = margin + 8; const rightX = margin + contentW/2 + 6;
  const colW = contentW/2 - 18;
  const companyAddrLines = doc.splitTextToSize(`Adresse : ${companyAddr || '-'}`, colW);
  const clientAddrLines = doc.splitTextToSize(`Adresse : ${projectAddr}`, colW);
  const leftAddrH = Math.max(1, companyAddrLines.length) * 8;
  const rightAddrH = Math.max(1, clientAddrLines.length) * 8;
  const partiesH = Math.max(78, 44 + Math.max(leftAddrH + 28, rightAddrH + 20));
  box(margin, y, contentW, partiesH);
  txt('IDENTIFICATION DES PARTIES', margin + 8, y + 12, { size: 8.5, bold: true, color: dark });
  txt(`Émetteur : ${company}`, leftX, y + 24, { size: 7.2, color: dark, maxW: colW });
  doc.setFont('helvetica','normal'); doc.setFontSize(6.6); doc.setTextColor(...muted);
  doc.text(companyAddrLines, leftX, y + 34);
  const leftAfterAddr = y + 34 + leftAddrH;
  txt(`SIRET/SIREN : ${branding.siret || 'À compléter'}`, leftX, leftAfterAddr + 2, { size: 6.4, maxW: colW });
  txt(`TVA : ${branding.tvaIntracom || 'À compléter / exonération le cas échéant'}`, leftX, leftAfterAddr + 11, { size: 6.4, maxW: colW });
  txt(`Contact : ${[branding.telephone, branding.email].filter(Boolean).join(' · ') || '-'}`, leftX, leftAfterAddr + 20, { size: 6.4, maxW: colW });
  txt(`Client : ${clientName}`, rightX, y + 24, { size: 7.2, color: dark, maxW: colW });
  doc.setFont('helvetica','normal'); doc.setFontSize(6.6); doc.setTextColor(...muted);
  doc.text(clientAddrLines, rightX, y + 34);
  const rightAfterAddr = y + 34 + rightAddrH;
  txt(`SIREN (si société) : à compléter le cas échéant`, rightX, rightAfterAddr + 2, { size: 6.4, maxW: colW });
  txt(`Tél/Email : ${[client.telephone, client.email].filter(Boolean).join(' · ') || '-'}`, rightX, rightAfterAddr + 11, { size: 6.4, maxW: colW });
  y += partiesH + 6;
  const prestations = res.map(r => solutionLabel(r.solution)).join(', ') || solutionsText || 'Selon simulation';
  const rows2: Array<[string,string]> = [
    ['Objet / prestations', prestations],
    ['Quantités / détail', res.length ? res.map(r => `${solutionLabel(r.solution)} (qté 1)`).join(' ; ') : 'Selon devis détaillé'],
    ['Prix total HT indicatif', eur(totalInvest)],
    ['TVA indicative', eur(tva)],
    ['Prix total TTC indicatif', eur(totalTTC)],
    ['Modalités de paiement', branding.conditionsPaiement || 'À définir contractuellement (acompte/solde selon accord)'],
    ['Délai livraison/exécution', 'À définir contractuellement après étude technique'],
  ];
  let ry2 = y + 24;
  for (const [k,v] of rows2) {
    txt(`${k} :`, margin + 8, ry2, { size: 6.8, bold: true, color: dark });
    const vLines = doc.splitTextToSize(String(v), contentW - 150);
    doc.setFont('helvetica','normal'); doc.setFontSize(6.8); doc.setTextColor(...muted);
    doc.text(vLines.slice(0,1), margin + 140, ry2);
    ry2 += 7.2;
  }
  y += 80;

  // Legal mentions
  box(margin, y, contentW, 118, [255,255,255]);
  txt('MENTIONS LÉGALES ET CONFORMITÉ (CADRE INFORMATIF - À VALIDER JURIDIQUEMENT)', margin + 8, y + 12, { size: 7.8, bold: true, color: dark });
  const legalBlocks = [
    `Valeur contractuelle : ce document, lorsqu'il est daté, signé/accepté et qu'il précise l'objet, les prestations, les prix et conditions essentielles, peut engager les parties. Les éléments indicatifs/prévisionnels (économies, aides, performances) ne constituent pas un engagement ferme.`,
    `B2C / Porte-à-porte (hors établissement) : si applicable, remettre les informations précontractuelles Code de la consommation (caractéristiques, prix TTC, paiement, délai, frais). Droit de rétractation 14 jours + formulaire type ; garanties légales ; médiateur de la consommation : ${branding.email || 'à compléter'}. Alerte : aucun paiement/contrepartie avant expiration du délai légal de 7 jours en démarchage à domicile, sauf exceptions légales strictes. Prudence : prospection énergie/travaux encadrée ; aides/économies indicatives, non garanties.`,
    `B2B (professionnels) : conditions/délais de règlement selon Code de commerce (limites légales). Pénalités de retard et indemnité forfaitaire de recouvrement 40 EUR applicables de plein droit selon règles légales. Réserve de propriété jusqu'au complet paiement ; transfert des risques et traitement des litiges à définir contractuellement.`,
    `Ce modèle est un cadre structuré à titre informatif. Il doit être relu et validé par un conseil juridique selon l'activité exacte et les conditions d'exploitation.`
  ];
  let ly = y + 24;
  for (const lb of legalBlocks) {
    const lines = doc.splitTextToSize(`• ${lb}`, contentW - 16);
    doc.setFont('helvetica','normal'); doc.setFontSize(5.8); doc.setTextColor(...muted);
    const use = lines.slice(0, 4);
    doc.text(use, margin + 8, ly);
    ly += use.length * 6.6 + 2;
    if (ly > y + 112) break;
  }
  y += 124;

  // Signature / validation
  box(margin, y, contentW, pageH - y - 34, [255,255,255]);
  txt('VALIDATION / BON POUR ACCORD', margin + 8, y + 12, { size: 8.5, bold: true, color: dark });
  const accord = '« Bon pour accord » – Je reconnais avoir pris connaissance de la proposition/bon de commande, de son objet, de ses caractéristiques, prix, conditions essentielles et mentions applicables.';
  const accordLines = doc.splitTextToSize(accord, contentW - 16);
  doc.setFont('helvetica','normal'); doc.setFontSize(7.2); doc.setTextColor(...dark);
  doc.text(accordLines, margin + 8, y + 25);
  let ay = y + 25 + accordLines.length * 8.5 + 6;
  txt('Nom / qualité du signataire :', margin + 8, ay, { size: 7, bold: true, color: dark });
  doc.setDrawColor(148,163,184); doc.line(margin + 120, ay + 2, margin + contentW/2 - 8, ay + 2);
  txt('Date :', margin + contentW/2, ay, { size: 7, bold: true, color: dark });
  doc.line(margin + contentW/2 + 28, ay + 2, pageW - margin - 8, ay + 2);
  ay += 12;
  txt('Lieu :', margin + 8, ay, { size: 7, bold: true, color: dark });
  doc.setDrawColor(148,163,184); doc.line(margin + 35, ay + 2, pageW - margin - 8, ay + 2);
  ay += 12;
  txt('Mention manuscrite « Bon pour accord » :', margin + 8, ay, { size: 7, bold: true, color: dark });
  doc.line(margin + 195, ay + 2, pageW - margin - 8, ay + 2);
  ay += 14;
  const sigH = 48;
  const sigW = (contentW - 24) / 2;
  doc.setDrawColor(100,116,139); doc.setFillColor(248,250,252);
  doc.roundedRect(margin + 8, ay, sigW, sigH, 3, 3, 'FD');
  doc.roundedRect(margin + 16 + sigW, ay, sigW, sigH, 3, 3, 'FD');
  txt('Signature client (précédée de « Bon pour accord »)', margin + 12, ay + 11, { size: 6.5, bold: true, color: muted, maxW: sigW - 8 });
  txt("Signature représentant l'entreprise", margin + 20 + sigW, ay + 11, { size: 6.5, bold: true, color: muted, maxW: sigW - 8 });

  doc.setFont('helvetica','normal'); doc.setFontSize(6.5); doc.setTextColor(148,163,184);
  doc.text(`${company} · ${ref} · ${dateStr} · Cadre informatif à valider juridiquement`, margin, pageH - 18);
  doc.text('Page 2/2', pageW - margin - 30, pageH - 18);

  return doc;
}

export async function genererPropositionPDF(sim: Simulation, results?: SimulationResult[], options: PdfOptions = {}): Promise<void> {
  const ref = options.reference ?? ('PROP-' + new Date(sim.createdAt || Date.now()).toISOString().slice(0,10).replace(/-/g,'') + '-' + (sim.id || '0000').slice(0,4).toUpperCase());
  const doc = buildPropositionPDF(sim, results, { ...options, reference: ref });
  const client = sim.client ?? ({ prenom: '', nom: '' } as Simulation['client']);
  const name = safeFile(`${client.prenom || ''}-${client.nom || 'client'}`.trim());
  await downloadPdfDoc(doc, `proposition-${name}-${ref}.pdf`);
}

export function buildInvoicePDF(inv: Invoice, opts: { branding?: SocieteParametres; clientNom?: string; clientAdresse?: string; clientEmail?: string; clientTelephone?: string } = {}): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const _origText = doc.text.bind(doc);
  const _origSplit = doc.splitTextToSize.bind(doc);
  (doc as any).text = (text: any, x: any, y: any, options?: any, transform?: any) => {
    const t = Array.isArray(text) ? text.map(sanitizePdfText) : sanitizePdfText(text);
    return _origText(t as any, x, y, options, transform);
  };
  (doc as any).splitTextToSize = (text: any, maxLen: number, options?: any) => _origSplit(sanitizePdfText(text), maxLen, options);

  const margin = 40;
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const contentW = pageW - margin * 2;
  const branding = opts.branding ?? loadBranding();
  const typeLabel = inv.type === 'avoir' ? 'AVOIR' : inv.type === 'acompte' ? "FACTURE D'ACOMPTE" : inv.type === 'solde' ? 'FACTURE DE SOLDE' : 'FACTURE';
  const fmtDate = (v?: string | number) => v ? new Date(v).toLocaleDateString('fr-FR') : '—';
  const money = (n: number) => eur(Number.isFinite(n) ? n : 0);

  const drawFooter = () => {
    const fy = pageH - 28;
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, fy - 10, pageW - margin, fy - 10);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(100, 116, 139);
    const left = [branding.nomCommercial, branding.siret ? `SIRET ${branding.siret}` : null, branding.tvaIntracom ? `TVA ${branding.tvaIntracom}` : null].filter(Boolean).join(' · ');
    doc.text(sanitizePdfText(left), margin, fy);
    doc.text(`Page ${doc.getNumberOfPages()}`, pageW - margin - 30, fy);
  };

  let y = margin;
  const logoW = 46;
  doc.setFillColor(37, 99, 235);
  doc.roundedRect(margin, y, logoW, logoW, 8, 8, 'F');
  doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(20);
  doc.text('M', margin + 15, y + 30);

  const companyX = margin + logoW + 14;
  doc.setTextColor(15, 23, 42); doc.setFont('helvetica', 'bold'); doc.setFontSize(16);
  doc.text(sanitizePdfText(branding.nomCommercial || 'Maison du Web Numérique'), companyX, y + 14);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(71, 85, 105);
  const companyLines = [
    [branding.adresse, [branding.codePostal, branding.ville].filter(Boolean).join(' ')].filter(Boolean).join(', '),
    [branding.telephone, branding.email, branding.siteWeb].filter(Boolean).join(' · '),
    [branding.siret ? `SIRET : ${branding.siret}` : null, branding.tvaIntracom ? `TVA intracom. : ${branding.tvaIntracom}` : null, branding.rcs ? `RCS : ${branding.rcs}` : null].filter(Boolean).join(' · '),
    [branding.formeJuridique, branding.capitalSocial ? `Capital ${branding.capitalSocial}` : null].filter(Boolean).join(' · '),
  ].filter(Boolean) as string[];
  let cy = y + 28;
  companyLines.forEach((line) => { doc.text(sanitizePdfText(line), companyX, cy); cy += 12; });

  const boxW = 210; const boxX = pageW - margin - boxW; const boxY = y;
  doc.setFillColor(248, 250, 252); doc.setDrawColor(226, 232, 240);
  doc.roundedRect(boxX, boxY, boxW, 98, 6, 6, 'FD');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(15, 23, 42);
  doc.text(typeLabel, boxX + 12, boxY + 22);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(51, 65, 85);
  const meta = [
    `N° : ${inv.numero || 'BROUILLON'}`,
    `Date : ${fmtDate(inv.issuedAt ?? inv.createdAt)}`,
    `Échéance : ${fmtDate(inv.echeance)}`,
    `Statut : ${inv.statut}`,
  ];
  if (inv.reference) meta.push(`Référence : ${inv.reference}`);
  if (inv.relatedInvoiceId) meta.push(`Facture origine : ${inv.relatedInvoiceId}`);
  let my = boxY + 38;
  meta.forEach((m) => { doc.text(sanitizePdfText(m), boxX + 12, my); my += 12; });

  y = Math.max(cy, boxY + 108) + 18;
  doc.setFillColor(255, 255, 255); doc.setDrawColor(226, 232, 240);
  const clientBoxH = 74;
  doc.roundedRect(margin, y, contentW, clientBoxH, 6, 6, 'S');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(37, 99, 235);
  doc.text('FACTURER À', margin + 12, y + 16);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(15, 23, 42);
  doc.text(sanitizePdfText(opts.clientNom || inv.clientNom || 'Client'), margin + 12, y + 32);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(71, 85, 105);
  const clientAddr = opts.clientAdresse || [inv.clientAdresse, [inv.clientCodePostal, inv.clientVille].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  const clientContact = [opts.clientEmail || inv.clientEmail, opts.clientTelephone || inv.clientTelephone].filter(Boolean).join(' · ');
  let cly = y + 46;
  if (clientAddr) { doc.text(sanitizePdfText(clientAddr), margin + 12, cly); cly += 12; }
  if (clientContact) { doc.text(sanitizePdfText(clientContact), margin + 12, cly); }

  y += clientBoxH + 22;
  const cols = [
    { label: 'Désignation', x: margin + 8, w: 230, align: 'left' as const },
    { label: 'Qté', x: margin + 250, w: 35, align: 'right' as const },
    { label: 'Unité', x: margin + 292, w: 40, align: 'left' as const },
    { label: 'PU HT', x: margin + 345, w: 55, align: 'right' as const },
    { label: 'TVA', x: margin + 408, w: 35, align: 'right' as const },
    { label: 'Total HT', x: margin + 470, w: 60, align: 'right' as const },
  ];
  const drawTableHead = () => {
    doc.setFillColor(15, 23, 42); doc.rect(margin, y, contentW, 22, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(255, 255, 255);
    cols.forEach((c) => {
      if (c.align === 'right') doc.text(c.label, c.x + c.w, y + 14, { align: 'right' });
      else doc.text(c.label, c.x, y + 14);
    });
    y += 22;
  };

  drawTableHead();
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(30, 41, 59);
  const lignes = (inv.lignes && inv.lignes.length > 0)
    ? inv.lignes
    : [{ designation: `Prestation / ${typeLabel.toLowerCase()}`, quantite: 1, unite: 'forfait', prixUnitaireHT: inv.montantHT, tauxTVA: inv.montantHT ? (inv.montantTVA / inv.montantHT) * 100 : 0, totalHT: inv.montantHT }];

  lignes.forEach((l, idx) => {
    const qty = Number(l.quantite ?? 1);
    const pu = Number(l.prixUnitaireHT ?? 0);
    const tvaRate = Number(l.tauxTVA ?? 0);
    const lineHT = Number(l.totalHT ?? qty * pu);
    const descLines = doc.splitTextToSize(sanitizePdfText(l.designation || 'Prestation'), cols[0].w);
    const rowH = Math.max(20, descLines.length * 11 + 8);
    if (y + rowH > pageH - 150) { drawFooter(); doc.addPage(); y = margin; drawTableHead(); doc.setFont('helvetica','normal'); doc.setFontSize(8.5); doc.setTextColor(30,41,59); }
    if (idx % 2 === 0) { doc.setFillColor(248, 250, 252); doc.rect(margin, y, contentW, rowH, 'F'); }
    doc.setDrawColor(241, 245, 249); doc.line(margin, y + rowH, pageW - margin, y + rowH);
    doc.text(descLines, cols[0].x, y + 13);
    doc.text(String(qty), cols[1].x + cols[1].w, y + 13, { align: 'right' });
    doc.text(sanitizePdfText(l.unite || ''), cols[2].x, y + 13);
    doc.text(money(pu), cols[3].x + cols[3].w, y + 13, { align: 'right' });
    doc.text(`${tvaRate.toFixed(2).replace(/\.00$/, '')}%`, cols[4].x + cols[4].w, y + 13, { align: 'right' });
    doc.text(money(lineHT), cols[5].x + cols[5].w, y + 13, { align: 'right' });
    y += rowH;
  });

  y += 14;
  const totalsX = pageW - margin - 220;
  const totalsW = 220;
  const acompte = Number(inv.acompteVerse ?? 0);
  const netAPayer = Math.max(0, inv.montantTTC - acompte);
  const totalRows: Array<[string, string, boolean?]> = [
    ['Total HT', money(inv.montantHT)],
    ['Total TVA', money(inv.montantTVA)],
    ['Total TTC', money(inv.montantTTC), true],
  ];
  if (acompte > 0) totalRows.push(['Acompte versé', `- ${money(acompte)}`]);
  if (acompte > 0 || inv.type === 'solde' || inv.type === 'acompte') totalRows.push(['Net à payer', money(netAPayer), true]);

  totalRows.forEach(([label, value, strong]) => {
    if (strong) {
      doc.setFillColor(15, 23, 42); doc.rect(totalsX, y - 10, totalsW, 20, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(255, 255, 255);
    } else {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(51, 65, 85);
    }
    doc.text(label, totalsX + 10, y + 3);
    doc.text(value, totalsX + totalsW - 10, y + 3, { align: 'right' });
    y += strong ? 24 : 18;
  });

  if (y > pageH - 170) { drawFooter(); doc.addPage(); y = margin; }
  y += 8;
  doc.setDrawColor(226, 232, 240); doc.roundedRect(margin, y, contentW, 112, 6, 6, 'S');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(15, 23, 42);
  doc.text('Conditions et mentions légales', margin + 10, y + 16);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(71, 85, 105);
  const legal = [
    branding.conditionsPaiement ? `Conditions de paiement : ${branding.conditionsPaiement}` : 'Conditions de paiement : selon conditions convenues.',
    branding.penalitesRetard ? `Pénalités de retard : ${branding.penalitesRetard}` : 'Pénalités de retard : taux légal en vigueur, exigibles sans rappel.',
    branding.indemniteRecouvrement ? `Indemnité forfaitaire de recouvrement : ${branding.indemniteRecouvrement}` : 'Indemnité forfaitaire de recouvrement : 40 € (art. L441-10 / D441-5 C. com.).',
    branding.iban ? `IBAN : ${branding.iban}${branding.bic ? ` · BIC : ${branding.bic}` : ''}` : null,
    branding.mentionsLegales || null,
  ].filter(Boolean) as string[];
  let ly = y + 30;
  for (const part of legal) {
    const lines = doc.splitTextToSize(sanitizePdfText(part), contentW - 20);
    if (ly + lines.length * 9 > y + 104) break;
    doc.text(lines, margin + 10, ly);
    ly += lines.length * 9 + 3;
  }

  const sigY = y + 122;
  if (sigY + 45 < pageH - 40) {
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(margin, sigY, contentW / 2 - 6, 45, 4, 4, 'S');
    doc.roundedRect(margin + contentW / 2 + 6, sigY, contentW / 2 - 6, 45, 4, 4, 'S');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(100, 116, 139);
    doc.text("Cachet / signature de l'entreprise", margin + 8, sigY + 12);
    doc.text('Bon pour accord / signature client', margin + contentW / 2 + 14, sigY + 12);
  }

  drawFooter();
  return doc;
}

export function buildSignedProposalPDF(sim: Simulation, results: SimulationResult[] | undefined, options: PdfOptions = {}, evidence: { signerName?: string; signedAt?: string; reference?: string; signatureDataUrl?: string } = {}): jsPDF {
  const doc = buildPropositionPDF(sim, results, { ...options, mode: 'proposition' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 40;
  let y = pageH - 170;
  if (y < 120) { doc.addPage(); y = 60; }
  doc.setDrawColor(226,232,240); doc.line(margin, y, pageW-margin, y); y += 16;
  doc.setFont('helvetica','bold'); doc.setFontSize(11); doc.setTextColor(15,23,42);
  doc.text('Signature électronique simple (interne)', margin, y); y += 14;
  doc.setFont('helvetica','normal'); doc.setFontSize(9); doc.setTextColor(71,85,105);
  doc.text('Avertissement: signature simple interne, non qualifiée eIDAS.', margin, y); y += 14;
  if (evidence.signerName) { doc.text('Signataire: ' + evidence.signerName, margin, y); y += 12; }
  if (evidence.signedAt) { doc.text('Date: ' + new Date(evidence.signedAt).toLocaleString('fr-FR'), margin, y); y += 12; }
  if (evidence.reference) { doc.text('Référence: ' + evidence.reference, margin, y); y += 12; }
  if (evidence.signatureDataUrl) {
    try { doc.addImage(evidence.signatureDataUrl, 'PNG', margin, y, 180, 60); } catch {}
  }
  doc.setFontSize(8); doc.setTextColor(100,116,139);
  doc.text('Preuve interne: nom, horodatage, user-agent, image de signature.', margin, pageH - 30);
  return doc;
}
