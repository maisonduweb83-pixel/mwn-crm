import { useEffect, useRef, useState } from 'react';
import { subscribeAppointments } from '../lib/appointments';
import { getActiveAppointments } from '../lib/commercialMetrics';
import {
  BadgeEuro,
  BarChart3,
  Building2,
  CalendarClock,
  Download,
  Euro,
  FileText,
  LayoutDashboard,
  Map as MapIcon,
  MapPin,
  Package,
  ScrollText,
  ShieldCheck,
  Trash2,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import { testBackendConnection, type BackendHealth } from '../lib/firebaseClient';
import { useBranding } from '../state/BrandingContext';
import { useAuth } from '../state/AuthContext';
import { fetchCommerciaux, type Commercial } from '../lib/admin';
import { exporterDonneesUtilisateur, supprimerDonneesUtilisateur } from '../lib/rgpd';
import { fetchProposals, subscribeProposals } from '../lib/proposals';
import { fetchInvoices, subscribeInvoices, createInvoiceFromSale } from '../lib/invoices';
import { fetchSales, subscribeSales } from '../lib/sales';
import { fetchPayments, savePayment, createPayment, subscribePayments } from '../lib/payments';
import { saveInvoice } from '../lib/invoices';
import type { Appointment, Invoice, Payment, Proposal, Sale } from '../types';
import UsersManager from './admin/UsersManager';
import CommerciauxManager from './admin/CommerciauxManager';
import ZonesManager from './admin/ZonesManager';
import EquipementsManager from './admin/EquipementsManager';
import AidesManager from './admin/AidesManager';
import CarteProspects from './admin/CarteProspects';
import AuditLogViewer from './admin/AuditLogViewer';
import EntrepriseSettings from './admin/EntrepriseSettings';
import TarifsManager from './admin/TarifsManager';
import RendezVousManager from './admin/RendezVousManager';
import PropositionsManager from './admin/PropositionsManager';
import FacturesManager from './admin/FacturesManager';
import VentesManager from './admin/VentesManager';
import { Badge, Button, Card, PageHeader, ProgressBar, StatCard, fieldClass } from '../components/ui';
import { Funnel, GoalGauge, LiveUsers, PerformanceWidget, Revenue } from '../components/widgets/commercial';
import { DirectionInspiration } from '../components/DirectionInspiration';
import { toUserFacingMessage } from '../lib/userErrors';

type TabId = 'dashboard' | 'users' | 'commerciaux' | 'zones' | 'catalogue' | 'tarifs' | 'aides' | 'carte' | 'rendez-vous' | 'propositions' | 'ventes' | 'factures' | 'audit' | 'entreprise';

function tabFromHash(): TabId {
  const h = window.location.hash;
  const m = /^#\/admin\/([a-z-]+)$/.exec(h);
  const valid: TabId[] = ['dashboard', 'users', 'commerciaux', 'zones', 'catalogue', 'tarifs', 'aides', 'carte', 'rendez-vous', 'propositions', 'ventes', 'factures', 'audit', 'entreprise'];
  if (m && valid.includes(m[1] as TabId)) return m[1] as TabId;
  return 'dashboard';
}

const TAB_GROUPS: Array<{ label: string; items: Array<{ id: TabId; label: string; icon: typeof LayoutDashboard }> }> = [
  {
    label: 'Équipe et accès',
    items: [
      { id: 'users', label: 'Utilisateurs', icon: Users },
      { id: 'commerciaux', label: 'Commerciaux', icon: Users },
    ],
  },
  {
    label: 'Pilotage et activité',
    items: [
      { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
      { id: 'carte', label: 'Carte', icon: MapIcon },
      { id: 'rendez-vous', label: 'Rendez-vous', icon: CalendarClock },
      { id: 'propositions', label: 'Propositions', icon: FileText },
      { id: 'ventes', label: 'Ventes', icon: BadgeEuro },
    ],
  },
  {
    label: 'Gestion et facturation client',
    items: [
      { id: 'factures', label: 'Factures', icon: FileText },
      { id: 'entreprise', label: 'Entreprise', icon: Building2 },
      { id: 'audit', label: 'Audit', icon: ScrollText },
    ],
  },
  {
    label: 'Configuration',
    items: [
      { id: 'zones', label: 'Zones', icon: MapPin },
      { id: 'catalogue', label: 'Catalogue', icon: Package },
      { id: 'tarifs', label: 'Tarifs', icon: Euro },
      { id: 'aides', label: 'Aides', icon: Euro },
    ],
  },
];



export default function AdminDashboard() {
  const { prospects, simulations } = useApp();
  const { branding } = useBranding();
  const { user: authUser } = useAuth();
  const [health, setHealth] = useState<BackendHealth | null>(null);
  const [testing, setTesting] = useState(false);
  const [tab, setTab] = useState<TabId>(tabFromHash);
  useEffect(() => {
    const onHash = () => {
      if (window.location.hash.startsWith('#/admin/')) setTab(tabFromHash());
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  const [biz, setBiz] = useState<{ proposals: Proposal[]; invoices: Invoice[]; sales: Sale[]; payments: Payment[]; appointments: Appointment[] }>({ proposals: [], invoices: [], sales: [], payments: [], appointments: [] });
  const [commerciauxList, setCommerciauxList] = useState<Commercial[]>([]);
  const [financeDetail, setFinanceDetail] = useState<'signe'|'facture'|'encaisse'|'reste'|null>(null);
  const [payForm, setPayForm] = useState<{ open: boolean; saleId?: string; invoiceId?: string; prospectId?: string; simulationId?: string; clientNom?: string; commercialId?: string; max?: number }>({ open: false });
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0,10));
  const [payMethod, setPayMethod] = useState<Payment['moyenPaiement']>('virement');
  const [payRef, setPayRef] = useState('');
  const [payNote, setPayNote] = useState('');
  const [paySaving, setPaySaving] = useState(false);
  const paySavingRef = useRef(false);
  const [payFeedback, setPayFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const runHealth = async () => {
    setTesting(true);
    const h = await testBackendConnection();
    setHealth(h);
    setTesting(false);
  };

  useEffect(() => { void runHealth(); }, []);
  useEffect(() => {
    void (async () => {
      try {
        const cid = authUser?.companyId ?? authUser?.societeId;
        const [proposals, invoices, sales, payments, comms] = await Promise.all([fetchProposals(cid), fetchInvoices(cid), fetchSales(cid), fetchPayments(cid), fetchCommerciaux(cid).catch(() => [])]);
        setBiz((b) => ({ ...b, proposals, invoices, sales, payments }));
        setCommerciauxList(Array.isArray(comms) ? comms : []);
      } catch { /* ignore */ }
    })();
  }, [tab, authUser?.companyId, authUser?.societeId]);

  useEffect(() => {
    const cid = authUser?.companyId ?? authUser?.societeId;
    const unsubs = [
      subscribeProposals((proposals) => setBiz((b) => ({ ...b, proposals: proposals as any })), cid),
      subscribeInvoices((invoices) => setBiz((b) => ({ ...b, invoices: invoices as any })), cid),
      subscribeSales((sales) => setBiz((b) => ({ ...b, sales: sales as any })), cid),
      subscribePayments((payments) => setBiz((b) => ({ ...b, payments: payments as any })), cid),
      subscribeAppointments((appointments: any[]) => setBiz((b) => ({ ...b, appointments: appointments as any })), cid),
    ];
    return () => { unsubs.forEach((u) => u()); };
  }, [authUser?.companyId, authUser?.societeId]);

  const isWon = (s: string) => s === 'signe' || s === 'gagne';
  const isLost = (s: string) => s === 'perdu';
  const ventesSimulations = simulations.filter((s) => s.statutVente === 'acceptee');
  const validatedSales = biz.sales.filter((s) => s.statut === 'validee');
  const ventesCount = validatedSales.length;
  const simulationsTerminees = simulations.filter((s) => s.statut !== 'en-cours' || (s.resultats?.length ?? 0) > 0);
  const devis = prospects.filter((p) => p.statut === 'devis-envoye' || p.statut === 'negociation');
  const activeAppointments = getActiveAppointments(biz.appointments);
  const appointmentProspectIds = new Set(biz.appointments.map((appointment) => appointment.prospectId).filter(Boolean));
  const legacyRendezVous = prospects.filter((p) => p.statut === 'rendez-vous' && !appointmentProspectIds.has(p.id));
  const rendezVous = [...activeAppointments, ...legacyRendezVous];
  const rendezVousValides = biz.appointments.filter((a) => (a as any).valideDirection).length;
  const prospectsActifs = prospects.filter((p) => !isWon(p.statut) && !isLost(p.statut));

  const getSimAmount = (sim: typeof simulations[number]) => {
    const r = sim.resultats?.[0];
    return Number(r?.coutInstallationEuros ?? r?.investissement ?? r?.resteChargeEuros ?? 0) || 0;
  };
  const acceptedSimAmount = ventesSimulations.reduce((a, s) => a + getSimAmount(s), 0);
  const validatedSalesAmount = validatedSales.reduce((a, s) => a + (s.montantTTC || 0), 0);

  // Déclencheurs: Signé = proposition signée OU vente validée OU simulation acceptée.
  const signedProposals = biz.proposals.filter((p) => p.status === 'signee');
  const signedProposalsAmount = signedProposals.reduce((a, p) => a + (p.totalTTC || 0), 0);
  const signedAmount = signedProposalsAmount > 0 ? signedProposalsAmount : (validatedSalesAmount > 0 ? validatedSalesAmount : acceptedSimAmount);

  // Déclencheur Facturé: facture émise/envoyée/partiellement payée/payée/en retard (hors brouillon/annulée). Pas de fallback.
  const billedInvoices = biz.invoices.filter((i) => ['emise', 'envoyee', 'partiellement-payee', 'payee', 'en-retard'].includes(i.statut));
  const billedAmount = billedInvoices.reduce((a, i) => a + (i.type === 'avoir' ? -Math.abs(i.montantTTC) : i.montantTTC), 0);

  // Déclencheur Encaissé: paiements réellement enregistrés (remboursements déduits).
  const paymentsNet = biz.payments.reduce((a, p) => a + (p.remboursement ? -Math.abs(p.montant) : Math.abs(p.montant)), 0);
  const paidInvoicesFallback = biz.invoices.filter((i) => i.statut === 'payee');
  const paidInvoicesFallbackAmount = paidInvoicesFallback.reduce((a, i) => a + (i.type === 'avoir' ? -Math.abs(i.montantTTC) : i.montantTTC), 0);
  const collectedAmount = biz.payments.length > 0 ? paymentsNet : paidInvoicesFallbackAmount;

  // Reste à encaisser = Signé - Encaissé (jamais négatif en affichage)
  const resteAEncaisser = Math.max(0, signedAmount - collectedAmount);

  const tauxTransformation = simulationsTerminees.length > 0 ? Math.round((ventesCount / simulationsTerminees.length) * 100) : 0;

  const fmtEur = (n: number) => `${Math.round(n).toLocaleString('fr-FR')} €`;
  const paymentsForSale = (saleId?: string) => biz.payments.filter((p) => p.saleId === saleId);
  const paymentsForInvoice = (invoiceId?: string) => biz.payments.filter((p) => p.invoiceId === invoiceId);
  const paymentsForSimulation = (simulationId?: string) => biz.payments.filter((p) => p.simulationId === simulationId);
  const paidForSale = (saleId?: string) => paymentsForSale(saleId).reduce((a, p) => a + (p.remboursement ? -Math.abs(p.montant) : Math.abs(p.montant)), 0);
  const paidForInvoice = (invoiceId?: string, saleId?: string) => {
    const byInv = paymentsForInvoice(invoiceId);
    const bySale = saleId ? biz.payments.filter((p) => p.saleId === saleId) : [];
    const merged = [...byInv, ...bySale].filter((p, i, arr) => arr.findIndex(x => x.id === p.id) === i);
    return merged.reduce((a, p) => a + (p.remboursement ? -Math.abs(p.montant) : Math.abs(p.montant)), 0);
  };
  const paidForSimulation = (simulationId?: string) => paymentsForSimulation(simulationId).reduce((a, p) => a + (p.remboursement ? -Math.abs(p.montant) : Math.abs(p.montant)), 0);
  const invoicedForSale = (saleId?: string) => biz.invoices.filter((i) => i.saleId === saleId && ['emise','envoyee','partiellement-payee','payee','en-retard'].includes(i.statut)).reduce((a, i) => a + (i.type === 'avoir' ? -Math.abs(i.montantTTC) : i.montantTTC), 0);

  const signedRows = [
    ...biz.sales.filter((s) => s.statut === 'validee').map((s) => {
      const invoiced = invoicedForSale(s.id);
      const paid = paidForSale(s.id);
      return { kind: 'sale' as const, id: s.id, client: s.clientNom, commercial: s.commercialId || s.ownerId || '', date: s.validatedAt || s.createdAt, ref: s.reference, montant: s.montantTTC, invoiced, paid, resteFacturer: Math.max(0, s.montantTTC - invoiced), resteEncaisser: Math.max(0, s.montantTTC - paid), statut: s.statut };
    }),
    ...biz.proposals.filter((p) => p.status === 'signee' && !biz.sales.some((s) => s.proposalId === p.id)).map((p) => { const paid = Math.max(paidForSimulation(p.simulationId), p.prospectId ? biz.payments.filter((pay:any)=>pay.prospectId===p.prospectId).reduce((a:number,pay:any)=>a+(pay.remboursement?-Math.abs(pay.montant):Math.abs(pay.montant)),0) : 0); const invoiced = biz.invoices.filter((i:any)=> (i as any).proposalId===p.id && ['emise','envoyee','partiellement-payee','payee','en-retard'].includes(i.statut)).reduce((a:number,i:any)=>a+(i.type==='avoir'?-Math.abs(i.montantTTC):i.montantTTC),0); return { kind: 'proposal' as const, id: p.id, client: p.reference, commercial: p.ownerId || '', date: p.signedAt || p.createdAt, ref: p.reference, montant: p.totalTTC, invoiced, paid, resteFacturer: Math.max(0, p.totalTTC - invoiced), resteEncaisser: Math.max(0, p.totalTTC - paid), statut: p.status }; }),
    ...simulations.filter((sim) => sim.statutVente === 'acceptee').map((sim) => {
      const r = sim.resultats?.[0];
      const montant = Number(r?.coutInstallationEuros ?? r?.investissement ?? 0) || 0;
      const paid = paidForSimulation(sim.id);
      return { kind: 'simulation' as const, id: sim.id, prospectId: sim.prospectId, simulationId: sim.id, client: `${sim.client.prenom} ${sim.client.nom}`.trim(), commercial: sim.assignedTo || sim.ownerId || '', date: sim.updatedAt, ref: sim.id.slice(0, 8), montant, invoiced: 0, paid, resteFacturer: montant, resteEncaisser: Math.max(0, montant - paid), statut: 'acceptée' };
    }),
  ];

  const openPayment = (opts: { saleId?: string; invoiceId?: string; prospectId?: string; simulationId?: string; clientNom?: string; commercialId?: string; max?: number }) => {
    setPayFeedback(null);
    setPayForm({ open: true, ...opts });
    setPayAmount(opts.max ? String(Math.round(opts.max)) : '');
    setPayDate(new Date().toISOString().slice(0,10));
    setPayMethod('virement');
    setPayRef('');
    setPayNote('');
  };

  const submitPayment = async () => {
    console.info('[MDWN][payment] click');
    if (paySavingRef.current) { console.warn('[MDWN][payment] blocked: already saving'); return; }
    setPayFeedback(null);

    const montant = Number(String(payAmount).replace(/\s/g, '').replace(',', '.'));
    console.info('[MDWN][payment] input amount=', payAmount, 'parsed=', montant);
    if (!Number.isFinite(montant) || montant <= 0) {
      setPayFeedback({ type: 'error', text: 'Montant invalide. Saisissez un montant supérieur à 0.' });
      return;
    }
    if (payForm.max !== undefined && Number.isFinite(payForm.max) && montant > payForm.max + 0.01) {
      setPayFeedback({ type: 'error', text: `Montant invalide. Le reste à encaisser est de ${Math.round(payForm.max).toLocaleString('fr-FR')} €.` });
      return;
    }

    // Workflow strict: encaissement conditionnel à une facture générée ET validée
    const linkedInvoice = payForm.invoiceId
      ? biz.invoices.find((i) => i.id === payForm.invoiceId)
      : payForm.saleId
        ? biz.invoices.find((i) => i.saleId === payForm.saleId && i.statut !== 'annulee' && i.type !== 'avoir')
        : undefined;
    if (payForm.saleId || payForm.invoiceId) {
      if (!linkedInvoice) {
        setPayFeedback({ type: 'error', text: "Encaissement impossible : vous devez d'abord générer une facture pour cette vente." });
        return;
      }
      if (linkedInvoice.statut === 'brouillon') {
        setPayFeedback({ type: 'error', text: "Encaissement impossible : la facture doit être validée (émise/envoyée) avant l'encaissement." });
        return;
      }
      const alreadyPaid = paidForInvoice(linkedInvoice.id, linkedInvoice.saleId);
      const remaining = Math.max(0, linkedInvoice.montantTTC - alreadyPaid);
      if (remaining <= 0.01) {
        setPayFeedback({ type: 'error', text: 'Cette facture est déjà soldée.' });
        return;
      }
      if (montant > remaining + 0.01) {
        setPayFeedback({ type: 'error', text: `Montant invalide. Le reste à encaisser est de ${Math.round(remaining).toLocaleString('fr-FR')} €.` });
        return;
      }
    }

    paySavingRef.current = true;
    setPaySaving(true);
    try {
      console.info('[MDWN][payment] building payment', { saleId: payForm.saleId, invoiceId: payForm.invoiceId, montant });
      const payment = createPayment({
        saleId: payForm.saleId,
        invoiceId: payForm.invoiceId,
        prospectId: payForm.prospectId,
        simulationId: payForm.simulationId,
        clientNom: payForm.clientNom,
        commercialId: payForm.commercialId,
        montant,
        datePaiement: payDate,
        moyenPaiement: payMethod,
        reference: payRef || undefined,
        commentaire: payNote || undefined,
        companyId: authUser?.companyId ?? authUser?.societeId,
        ownerId: authUser?.id,
        createdBy: authUser?.id,
      });

      console.info('[MDWN][payment] saving to PocketBase', { id: payment.id, montant: payment.montant });
      await savePayment(payment);
      console.info('[MDWN][payment] saved OK', { id: payment.id });

      // if invoice fully paid, update status (by invoiceId or by saleId)
      const targetInvoice = payForm.invoiceId
        ? biz.invoices.find((i) => i.id === payForm.invoiceId)
        : payForm.saleId
          ? biz.invoices.find((i) => i.saleId === payForm.saleId && i.statut !== 'annulee' && i.type !== 'avoir')
          : undefined;
      if (targetInvoice) {
        const totalPaid = paidForInvoice(targetInvoice.id, targetInvoice.saleId) + montant;
        const newStatus = totalPaid >= targetInvoice.montantTTC - 0.01 ? 'payee' : 'partiellement-payee';
        console.info('[MDWN][payment] updating invoice status', { invoiceId: targetInvoice.id, totalPaid, newStatus });
        await saveInvoice({ ...targetInvoice, statut: newStatus, paidAt: newStatus === 'payee' ? Date.now() : targetInvoice.paidAt, updatedAt: Date.now() });
        console.info('[MDWN][payment] invoice status updated');
      } else {
        console.info('[MDWN][payment] no target invoice to update');
      }

      // refresh (best-effort, do not block UI on a hanging request)
      const cid = authUser?.companyId ?? authUser?.societeId;
      console.info('[MDWN][payment] refreshing data');
      const withTimeout = <T,>(p: Promise<T>, ms: number, fallback: T): Promise<T> =>
        Promise.race([p.catch(() => fallback), new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))]);
      const [proposals, invoices, sales, payments] = await Promise.all([
        withTimeout(fetchProposals(cid), 8000, biz.proposals),
        withTimeout(fetchInvoices(cid), 8000, biz.invoices),
        withTimeout(fetchSales(cid), 8000, biz.sales),
        withTimeout(fetchPayments(cid), 8000, biz.payments),
      ]);
      setBiz((b) => ({ ...b, proposals, invoices, sales, payments }));
      console.info('[MDWN][payment] refresh done', { payments: payments.length });

      setPayForm({ open: false });
      setPayFeedback({ type: 'success', text: `Paiement de ${Math.round(montant).toLocaleString('fr-FR')} € enregistré.` });
      console.info('[MDWN][payment] done');
    } catch (e) {
      console.error('[MDWN][payment] error', e);
      const msg = toUserFacingMessage(e, 'une erreur est survenue');
      setPayFeedback({ type: 'error', text: `Impossible d'enregistrer le paiement : ${msg}` });
    } finally {
      paySavingRef.current = false;
      setPaySaving(false);
      console.info('[MDWN][payment] end');
    }
  };

  const createInvoiceForSale = async (saleId: string) => {
    const sale = biz.sales.find((s) => s.id === saleId);
    if (!sale) return;
    const cid = authUser?.companyId ?? authUser?.societeId;
    try {
      const prospect = prospects.find((p) => p.id === sale.prospectId) ?? null;
      const simulation = simulations.find((si) => si.id === sale.simulationId) ?? null;
      const inv = await createInvoiceFromSale(sale, {
        companyId: sale.companyId ?? cid,
        ownerId: authUser?.id ?? sale.ownerId,
        prospect,
        simulation,
        initialStatus: 'brouillon',
      });
      const [proposals, invoices, sales, payments] = await Promise.all([fetchProposals(cid), fetchInvoices(cid), fetchSales(cid), fetchPayments(cid)]);
      setBiz((b) => ({ ...b, proposals, invoices, sales, payments }));
      setPayFeedback({ type: 'success', text: `Facture en attente ${inv.numero} créée. Retrouvez-la dans l'onglet Factures.` });
    } catch (e) {
      setPayFeedback({ type: 'error', text: toUserFacingMessage(e, 'Impossible de créer la facture. Réessayez.') });
    }
  };

  const resolveCommercialLabel = (idOrEmail?: string | null) => {
    if (!idOrEmail) return '—';
    const match = commerciauxList.find((c) => c.id === idOrEmail || c.userId === idOrEmail || (c.email && c.email.toLowerCase() === String(idOrEmail).toLowerCase()));
    return match ? `${match.prenom} ${match.nom}`.trim() || match.email : idOrEmail;
  };

  const commercialPerf: Array<{ id: string; nom: string; simulations: number; rdv: number; ventes: number; ca: number }> = (() => {
    const map: Map<string, { id: string; nom: string; simulations: number; rdv: number; ventes: number; ca: number }> = new Map();
    const canonicalKey = (rawId?: string | null) => {
      if (!rawId) return 'non-assigne';
      const m = commerciauxList.find((c) => c.userId === rawId || c.id === rawId || (c.email && c.email.toLowerCase() === rawId.toLowerCase()));
      return m ? (m.userId || m.id) : rawId;
    };
    const ensure = (rawId: string, nom?: string) => {
      const id = canonicalKey(rawId);
      if (!map.has(id)) map.set(id, { id, nom: nom || 'Non assigné', simulations: 0, rdv: 0, ventes: 0, ca: 0 });
      const row = map.get(id)!;
      if (nom && row.nom === 'Non assigné') row.nom = nom;
      return row;
    };
    commerciauxList.forEach((c) => ensure(c.userId || c.id, [c.prenom, c.nom].filter(Boolean).join(' ') || c.email || c.id));
    simulations.forEach((sim) => {
      const id = sim.assignedTo || sim.ownerId || sim.createdBy || 'non-assigne';
      const row = ensure(id);
      row.simulations += 1;
    });
    activeAppointments.forEach((appointment) => {
      const prospect = prospects.find((p) => p.id === appointment.prospectId);
      const id = appointment.commercialId || appointment.ownerId || prospect?.assignedTo || prospect?.ownerId || prospect?.createdBy || 'non-assigne';
      ensure(id).rdv += 1;
    });
    legacyRendezVous.forEach((p) => {
      const id = p.assignedTo || p.ownerId || p.createdBy || 'non-assigne';
      ensure(id).rdv += 1;
    });
    biz.sales.forEach((sale) => {
      if (sale.statut !== 'validee') return;
      const id = sale.commercialId || sale.ownerId || 'non-assigne';
      const row = ensure(id);
      row.ventes += 1;
      row.ca += Number(sale.montantTTC || 0);
    });
    const rows = Array.from(map.values()) as Array<{ id: string; nom: string; simulations: number; rdv: number; ventes: number; ca: number }>;
    return rows.filter((r) => r.id !== 'non-assigne' || r.simulations > 0 || r.rdv > 0 || r.ventes > 0).sort((a, b) => b.ca - a.ca || b.ventes - a.ventes);
  })();

  return (
    <div className="min-h-full pb-16">
      <PageHeader
        eyebrow={branding.nomCommercial}
        title="Espace direction"
        subtitle={<DirectionInspiration />}
        icon={ShieldCheck}
        logoUrl={branding.logoUrl && branding.logoPosition !== 'none' ? branding.logoUrl : undefined}
        companyName={branding.nomCommercial || undefined}
      />

      <div className="mx-auto max-w-7xl px-5 pt-5">
        <div className="lg:hidden mb-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-400">Section</span>
            <select
              value={tab}
              onChange={(e) => setTab(e.target.value as TabId)}
              className="w-full rounded-xl border border-white/10 bg-[#111520] px-3 py-3 text-sm font-semibold text-white focus:border-[#00E5FF]/60 focus:outline-none focus:ring-2 focus:ring-[#00E5FF]/20"
            >
              {TAB_GROUPS.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.items.map((item) => (
                    <option key={item.id} value={item.id}>{item.label}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
        </div>

        <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="hidden lg:block">
            <nav aria-label="Sections administration" className="sticky top-24 rounded-[24px] border border-white/[0.08] bg-[#0A1020]/70 p-3 backdrop-blur-xl">
              {TAB_GROUPS.map((group) => (
                <div key={group.label} className="mb-4 last:mb-0">
                  <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">{group.label}</p>
                  <div className="space-y-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = tab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setTab(item.id)}
                          className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${
                            active
                              ? 'bg-[#00E5FF]/10 text-[#7DD3FC] ring-1 ring-[#00E5FF]/20'
                              : 'text-slate-300 hover:bg-white/[0.04] hover:text-white'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" aria-hidden />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
          </aside>

          <main className="min-w-0">
        {tab === 'users' && <UsersManager />}
        {tab === 'commerciaux' && <CommerciauxManager />}
        {tab === 'zones' && <ZonesManager />}
        {tab === 'catalogue' && <EquipementsManager />}
        {tab === 'tarifs' && <TarifsManager />}
        {tab === 'aides' && <AidesManager />}
        {tab === 'carte' && <CarteProspects />}
        {tab === 'rendez-vous' && <RendezVousManager />}
        {tab === 'propositions' && <PropositionsManager />}
        {tab === 'ventes' && <VentesManager />}
        {tab === 'factures' && <FacturesManager />}
        {tab === 'audit' && <AuditLogViewer />}
        {tab === 'entreprise' && <EntrepriseSettings />}

        {tab === 'dashboard' && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <StatCard label="Commerciaux" value={commerciauxList.filter((c) => c.actif).length} hint={`${commerciauxList.filter((c) => c.isOnline).length} connecté(s)`} icon={Users} tone="blue" />
              <StatCard label="Prospects" value={prospects.length || simulations.length} icon={Users} tone="blue" />
              <StatCard label="Simulations" value={simulations.length} icon={FileText} tone="gold" />
              <StatCard label="Rendez-vous" value={rendezVous.length} hint={`${rendezVousValides} validé(s) Direction`} icon={MapPin} tone="amber" />
              <StatCard label="Ventes" value={ventesCount} icon={BarChart3} tone="green" />
            </div>

            {(() => {
              const dayLabels = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
              const now = new Date();
              const weekStart = new Date(now);
              const day = (weekStart.getDay() + 6) % 7;
              weekStart.setHours(0, 0, 0, 0);
              weekStart.setDate(weekStart.getDate() - day);
              const weekBuckets = dayLabels.map((_, i) => {
                const start = new Date(weekStart); start.setDate(weekStart.getDate() + i);
                const end = new Date(start); end.setDate(start.getDate() + 1);
                const count = prospects.filter((p) => {
                  const t = new Date(p.createdAt).getTime();
                  return t >= start.getTime() && t < end.getTime();
                }).length + simulations.filter((s) => {
                  const t = new Date(s.createdAt).getTime();
                  return t >= start.getTime() && t < end.getTime();
                }).length;
                return count;
              });
              const weeklyTotal = weekBuckets.reduce((a, b) => a + b, 0);
              const revenueTotal = Math.round(collectedAmount);
              const goalTarget = 62000;
              const goalCurrent = goalTarget > 0 ? Math.min(100, Math.round((revenueTotal / goalTarget) * 100)) : 0;
              const avgValue = ventesCount > 0 ? Math.round(revenueTotal / ventesCount) : 0;
              const activeCommercials = new Set(prospects.map((p) => p.assignedTo ?? p.ownerId ?? p.createdBy).filter(Boolean)).size;
              return (
                <>
                  <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
                    <Revenue
                      title="Chiffre d’affaires / Activité"
                      total={revenueTotal}
                      delta={0}
                      labels={dayLabels}
                      values={weekBuckets.map((v) => v)}
                      valuePrefix=""
                      valueSuffix=""
                    />
                    <LiveUsers
                      title="Commerciaux actifs"
                      value={activeCommercials}
                      label="commerciaux avec activité"
                      history={Array.from({ length: 14 }, () => activeCommercials)}
                      simulate={false}
                    />
                  </div>

                  <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
                    <Funnel
                      title="Conversion commerciale"
                      steps={[
                        { name: 'Prospects générés', value: prospects.length },
                        { name: 'Rendez-vous obtenus', value: rendezVous.length },
                        { name: 'Devis / négociation', value: devis.length },
                        { name: 'Ventes signées', value: ventesCount },
                      ]}
                    />
                    <GoalGauge
                      title="Objectif mensuel"
                      current={goalCurrent}
                      targetLabel={`${goalTarget.toLocaleString('fr-FR')} €`}
                      currentLabel={`${revenueTotal.toLocaleString('fr-FR')} € encaissés`}
                    />
                    <PerformanceWidget
                      title="Simulateur & performance"
                      simulations={simulations.length}
                      conversion={tauxTransformation}
                      avgValue={avgValue}
                    />
                  </div>
                  {weeklyTotal === 0 && prospects.length === 0 && simulations.length === 0 && (
                    <p className="text-xs text-slate-500">Aucune donnée réelle pour le moment. Les indicateurs s’afficheront automatiquement dès que l’activité sera enregistrée.</p>
                  )}
                </>
              );
            })()}

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {([
                { key: 'signe' as const, label: 'Signé', value: signedAmount, tone: 'text-white', sub: `Déclencheur : proposition signée, vente validée ou simulation acceptée.` },
                { key: 'facture' as const, label: 'Facturé', value: billedAmount, tone: 'text-white', sub: 'Déclencheur : facture émise/envoyée (hors brouillon/annulée).' },
                { key: 'encaisse' as const, label: 'Encaissé', value: collectedAmount, tone: 'text-emerald-300', sub: 'Déclencheur : paiements enregistrés (remboursements déduits).' },
                { key: 'reste' as const, label: 'Reste à encaisser', value: resteAEncaisser, tone: 'text-sky-300', sub: 'Signé − Encaissé. Distingue reste à facturer / reste à encaisser.' },
              ]).map((w) => (
                <button key={w.key} type="button" onClick={() => setFinanceDetail(w.key)} className="text-left rounded-[20px] border border-white/[0.08] bg-[#111827]/80 p-5 transition hover:border-[#00E5FF]/30 hover:bg-[#111827] focus:outline-none focus:ring-2 focus:ring-[#00E5FF]/30">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{w.label}</p>
                  <p className={`mt-2 text-3xl font-black tabular-nums ${w.tone}`}>{Math.round(w.value).toLocaleString('fr-FR')} €</p>
                  <p className="mt-1 text-xs text-slate-500">{w.sub}</p>
                  <p className="mt-3 text-[11px] font-semibold text-[#7DD3FC]">Cliquer pour voir le détail →</p>
                </button>
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Taux de transformation</p>
                <p className="mt-2 text-3xl font-black tabular-nums text-white">{tauxTransformation} %</p>
                <ProgressBar value={tauxTransformation} className="mt-3" />
                <p className="mt-2 text-xs text-slate-500">Ventes validées / simulations réalisées.</p>
              </Card>
              <Card className="p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Activité en cours</p>
                <p className="mt-2 text-3xl font-black tabular-nums text-white">{prospectsActifs.length}</p>
                <p className="mt-1 text-xs text-slate-500">Prospects actifs · {simulationsTerminees.length} simulations terminées.</p>
              </Card>
              <Card className="p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Pipeline</p>
                <p className="mt-2 text-sm text-slate-200">{devis.length} devis · {rendezVous.length} RDV · {biz.sales.filter((s)=>s.statut==='validee').length} ventes validées</p>
                <p className="mt-1 text-xs text-slate-500">Signé ≠ Facturé ≠ Encaissé.</p>
              </Card>
            </div>

            <Card className="p-5 lg:col-span-2">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-base font-bold text-white">Performance par commercial</p>
                  <p className="mt-1 text-sm text-slate-400">Traçabilité des simulations, rendez-vous, ventes validées et CA par vendeur.</p>
                </div>
                <Badge tone="blue">{commercialPerf.length} membre{commercialPerf.length > 1 ? 's' : ''}</Badge>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead>
                    <tr className="border-b border-white/10 text-left text-xs uppercase tracking-wider text-slate-500">
                      <th className="py-2 pr-3">Commercial</th>
                      <th className="py-2 pr-3">Simulations</th>
                      <th className="py-2 pr-3">RDV</th>
                      <th className="py-2 pr-3">Ventes validées</th>
                      <th className="py-2 pr-3">CA TTC</th>
                      <th className="py-2">Conversion</th>
                    </tr>
                  </thead>
                  <tbody>
                    {commercialPerf.map((r) => {
                      const conv = r.simulations > 0 ? Math.round((r.ventes / r.simulations) * 100) : 0;
                      return (
                        <tr key={r.id} className="border-b border-white/[0.06]">
                          <td className="py-3 pr-3 font-semibold text-white">{r.nom}</td>
                          <td className="py-3 pr-3 text-slate-300">{r.simulations}</td>
                          <td className="py-3 pr-3 text-slate-300">{r.rdv}</td>
                          <td className="py-3 pr-3 text-slate-300">{r.ventes}</td>
                          <td className="py-3 pr-3 font-semibold text-[#7DD3FC]">{Math.round(r.ca).toLocaleString('fr-FR')} €</td>
                          <td className="py-3 text-slate-300">{conv} %</td>
                        </tr>
                      );
                    })}
                    {commercialPerf.length === 0 && (
                      <tr><td colSpan={6} className="py-4 text-sm text-slate-500">Aucune donnée assignée pour le moment.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="p-5">
              <p className="text-base font-bold text-white">Connexion au service</p>
              <p className="mt-1 text-sm text-slate-400">
                Vérifiez que votre espace est bien connecté.
              </p>
              {health && (
                <div className={`mt-3 inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold ${health.ok ? 'border-emerald-400/20 bg-emerald-500/10 text-emerald-300' : 'border-red-400/20 bg-red-500/10 text-red-300'}`}>
                  {health.ok ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
                  {health.ok ? 'Connexion au service opérationnelle' : 'Connexion au service indisponible'}{health.latencyMs != null ? ` (${health.latencyMs} ms)` : ''}
                </div>
              )}
              <div className="mt-3">
                <Button variant="secondary" onClick={runHealth} disabled={testing}>{testing ? 'Test en cours…' : 'Tester la connexion'}</Button>
              </div>
            </Card>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card className="p-5">
                <p className="text-base font-bold text-white">Aide et fonctionnement</p>
                <p className="mt-1 text-sm text-slate-400">Votre espace enregistre automatiquement vos données. Si vous avez besoin d'aide pour activer un paiement en ligne ou un service complémentaire, contactez votre accompagnement MWN.</p>
              </Card>

              <Card className="p-5">
                <p className="text-base font-bold text-white">Conformité RGPD</p>
                <p className="mt-1 text-sm text-slate-400">Export ou suppression des données personnelles (droit à l’oubli).</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    icon={Download}
                    onClick={() => {
                      const data = exporterDonneesUtilisateur('current');
                      const blob = new Blob([data], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a'); a.href = url; a.download = 'export-donnees.json'; a.click(); URL.revokeObjectURL(url);
                    }}
                  >
                    Exporter mes données
                  </Button>
                  <Button
                    variant="danger"
                    icon={Trash2}
                    onClick={() => {
                      if (confirm('Supprimer définitivement toutes les données locales ?')) {
                        supprimerDonneesUtilisateur();
                        window.location.reload();
                      }
                    }}
                  >
                    Supprimer mes données
                  </Button>
                </div>
              </Card>
            </div>

            {financeDetail && (
              <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
                <div className="max-h-[88vh] w-full max-w-6xl overflow-auto rounded-2xl border border-white/10 bg-[#0B1220] p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-lg font-black text-white">
                        {financeDetail === 'signe' ? 'Détail — Signé' : financeDetail === 'facture' ? 'Détail — Facturé' : financeDetail === 'encaisse' ? 'Détail — Encaissé' : 'Détail — Reste à encaisser'}
                      </p>
                      <p className="text-xs text-slate-400">Données réelles, indépendantes par widget.</p>
                    </div>
                    <Button variant="secondary" onClick={() => setFinanceDetail(null)}>Fermer</Button>
                  </div>

                  {financeDetail === 'signe' && (
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full min-w-[980px] text-sm">
                        <thead><tr className="border-b border-white/10 text-left text-xs text-slate-500"><th className="py-2 pr-2">Client</th><th className="py-2 pr-2">Commercial</th><th className="py-2 pr-2">Date</th><th className="py-2 pr-2">Réf/Contrat</th><th className="py-2 pr-2">Montant</th><th className="py-2 pr-2">Facturé</th><th className="py-2 pr-2">Encaissé</th><th className="py-2 pr-2">Reste facturer</th><th className="py-2 pr-2">Reste encaisser</th><th className="py-2 pr-2">Statut</th><th className="py-2">Actions</th></tr></thead>
                        <tbody>
                          {signedRows.map((r) => (
                            <tr key={r.kind+r.id} className="border-b border-white/[0.06]">
                              <td className="py-2 pr-2 text-white">{r.client}</td>
                              <td className="py-2 pr-2 text-slate-300">{resolveCommercialLabel(r.commercial)}</td>
                              <td className="py-2 pr-2 text-slate-300">{new Date(r.date).toLocaleDateString('fr-FR')}</td>
                              <td className="py-2 pr-2 text-slate-300">{r.ref}</td>
                              <td className="py-2 pr-2 font-semibold text-white">{fmtEur(r.montant)}</td>
                              <td className="py-2 pr-2 text-slate-300">{fmtEur(r.invoiced)}</td>
                              <td className="py-2 pr-2 text-emerald-300">{fmtEur(r.paid)}</td>
                              <td className="py-2 pr-2 text-slate-300">{fmtEur(r.resteFacturer)}</td>
                              <td className="py-2 pr-2 text-sky-300">{fmtEur(r.resteEncaisser)}</td>
                              <td className="py-2 pr-2 text-slate-300">{r.statut}</td>
                              <td className="py-2 flex flex-wrap gap-1">
                                {r.kind === 'sale' && <Button size="sm" variant="secondary" onClick={() => void createInvoiceForSale(r.id)}>Voulez-vous créer votre facture ?</Button>}
                                {(r.kind === 'sale' || r.kind === 'simulation') && <Button size="sm" onClick={() => openPayment({ saleId: r.kind === 'sale' ? r.id : undefined, simulationId: r.kind === 'simulation' ? r.id : undefined, prospectId: (r as any).prospectId, clientNom: r.client, commercialId: r.commercial, max: r.resteEncaisser })}>Marquer encaissé</Button>}
                              </td>
                            </tr>
                          ))}
                          {signedRows.length === 0 && <tr><td colSpan={11} className="py-4 text-slate-500">Aucune vente signée.</td></tr>}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {financeDetail === 'facture' && (
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full min-w-[900px] text-sm">
                        <thead><tr className="border-b border-white/10 text-left text-xs text-slate-500"><th className="py-2 pr-2">Client</th><th className="py-2 pr-2">N° facture</th><th className="py-2 pr-2">Date émission</th><th className="py-2 pr-2">Montant facturé</th><th className="py-2 pr-2">Déjà payé</th><th className="py-2 pr-2">Solde restant</th><th className="py-2 pr-2">Statut</th><th className="py-2">Actions</th></tr></thead>
                        <tbody>
                          {billedInvoices.map((inv) => {
                            const paid = paidForInvoice(inv.id, inv.saleId);
                            const reste = Math.max(0, inv.montantTTC - paid);
                            return (
                              <tr key={inv.id} className="border-b border-white/[0.06]">
                                <td className="py-2 pr-2 text-white">{inv.clientNom || '—'}</td>
                                <td className="py-2 pr-2 text-slate-300">{inv.numero || inv.id}</td>
                                <td className="py-2 pr-2 text-slate-300">{inv.issuedAt ? new Date(inv.issuedAt).toLocaleDateString('fr-FR') : '—'}</td>
                                <td className="py-2 pr-2 font-semibold text-white">{fmtEur(inv.montantTTC)}</td>
                                <td className="py-2 pr-2 text-emerald-300">{fmtEur(paid)}</td>
                                <td className="py-2 pr-2 text-sky-300">{fmtEur(reste)}</td>
                                <td className="py-2 pr-2 text-slate-300">{inv.statut}</td>
                                <td className="py-2"><Button size="sm" onClick={() => openPayment({ invoiceId: inv.id, saleId: inv.saleId, clientNom: inv.clientNom, max: reste })}>Marquer encaissé</Button></td>
                              </tr>
                            );
                          })}
                          {billedInvoices.length === 0 && <tr><td colSpan={8} className="py-4 text-slate-500">Aucune facture émise.</td></tr>}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {financeDetail === 'encaisse' && (
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full min-w-[900px] text-sm">
                        <thead><tr className="border-b border-white/10 text-left text-xs text-slate-500"><th className="py-2 pr-2">Client</th><th className="py-2 pr-2">Réf vente</th><th className="py-2 pr-2">Réf facture</th><th className="py-2 pr-2">Date</th><th className="py-2 pr-2">Montant</th><th className="py-2 pr-2">Moyen</th><th className="py-2 pr-2">Référence</th></tr></thead>
                        <tbody>
                          {biz.payments.map((pmt) => (
                            <tr key={pmt.id} className="border-b border-white/[0.06]">
                              <td className="py-2 pr-2 text-white">{pmt.clientNom || '—'}</td>
                              <td className="py-2 pr-2 text-slate-300">{biz.sales.find(s=>s.id===pmt.saleId)?.reference || pmt.saleId || '—'}</td>
                              <td className="py-2 pr-2 text-slate-300">{biz.invoices.find(i=>i.id===pmt.invoiceId)?.numero || pmt.invoiceId || '—'}</td>
                              <td className="py-2 pr-2 text-slate-300">{new Date(pmt.datePaiement).toLocaleDateString('fr-FR')}</td>
                              <td className={`py-2 pr-2 font-semibold ${pmt.remboursement ? 'text-red-300' : 'text-emerald-300'}`}>{pmt.remboursement ? '-' : ''}{fmtEur(pmt.montant)}</td>
                              <td className="py-2 pr-2 text-slate-300">{pmt.moyenPaiement}</td>
                              <td className="py-2 pr-2 text-slate-300">{pmt.reference || '—'}</td>
                            </tr>
                          ))}
                          {biz.payments.length === 0 && <tr><td colSpan={7} className="py-4 text-slate-500">Aucun paiement enregistré.</td></tr>}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {financeDetail === 'reste' && (
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full min-w-[950px] text-sm">
                        <thead><tr className="border-b border-white/10 text-left text-xs text-slate-500"><th className="py-2 pr-2">Client</th><th className="py-2 pr-2">Commercial</th><th className="py-2 pr-2">Signé</th><th className="py-2 pr-2">Facturé</th><th className="py-2 pr-2">Encaissé</th><th className="py-2 pr-2">Solde restant</th><th className="py-2 pr-2">Dernier règlement</th><th className="py-2">Action</th></tr></thead>
                        <tbody>
                          {signedRows.filter(r => r.resteEncaisser > 0.01).map((r) => {
                            const lastPay = paymentsForSale(r.kind==='sale'?r.id:undefined).sort((a,b)=>b.datePaiement.localeCompare(a.datePaiement))[0];
                            return (
                              <tr key={'reste-'+r.kind+r.id} className="border-b border-white/[0.06]">
                                <td className="py-2 pr-2 text-white">{r.client}</td>
                                <td className="py-2 pr-2 text-slate-300">{resolveCommercialLabel(r.commercial)}</td>
                                <td className="py-2 pr-2 text-slate-300">{fmtEur(r.montant)}</td>
                                <td className="py-2 pr-2 text-slate-300">{fmtEur(r.invoiced)}</td>
                                <td className="py-2 pr-2 text-emerald-300">{fmtEur(r.paid)}</td>
                                <td className="py-2 pr-2 font-semibold text-sky-300">{fmtEur(r.resteEncaisser)}</td>
                                <td className="py-2 pr-2 text-slate-300">{lastPay ? new Date(lastPay.datePaiement).toLocaleDateString('fr-FR') : '—'}</td>
                                <td className="py-2">{(r.kind==='sale' || r.kind==='simulation') && <Button size="sm" onClick={() => openPayment({ saleId: r.kind==='sale'?r.id:undefined, simulationId: r.kind==='simulation'?r.id:undefined, prospectId: (r as any).prospectId, clientNom: r.client, commercialId: r.commercial, max: r.resteEncaisser })}>Marquer encaissé</Button>}</td>
                              </tr>
                            );
                          })}
                          {signedRows.filter(r => r.resteEncaisser > 0.01).length === 0 && <tr><td colSpan={8} className="py-4 text-slate-500">Aucun reste à encaisser.</td></tr>}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {payForm.open && (
                    <div className="mt-5 rounded-xl border border-[#00E5FF]/20 bg-[#00E5FF]/[0.04] p-4">
                      <p className="text-sm font-bold text-white">Enregistrer un encaissement</p>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <label className="block"><span className="mb-1 block text-xs text-slate-400">Montant encaissé (€)</span><input className={fieldClass} inputMode="decimal" value={payAmount} onChange={(e)=>setPayAmount(e.target.value)} /></label>
                        <label className="block"><span className="mb-1 block text-xs text-slate-400">Date du règlement</span><input type="date" className={fieldClass} value={payDate} onChange={(e)=>setPayDate(e.target.value)} /></label>
                        <label className="block"><span className="mb-1 block text-xs text-slate-400">Moyen de paiement</span><select className={fieldClass} value={payMethod} onChange={(e)=>setPayMethod(e.target.value as Payment['moyenPaiement'])}><option value="virement">Virement</option><option value="carte">Carte</option><option value="cheque">Chèque</option><option value="especes">Espèces</option><option value="prelevement">Prélèvement</option><option value="autre">Autre</option></select></label>
                        <label className="block"><span className="mb-1 block text-xs text-slate-400">Référence</span><input className={fieldClass} value={payRef} onChange={(e)=>setPayRef(e.target.value)} /></label>
                        <label className="block sm:col-span-2"><span className="mb-1 block text-xs text-slate-400">Commentaire (facultatif)</span><input className={fieldClass} value={payNote} onChange={(e)=>setPayNote(e.target.value)} /></label>
                      </div>
                      {payFeedback && (
                        <p className={`mt-3 rounded-lg px-3 py-2 text-sm ${payFeedback.type === 'success' ? 'bg-emerald-500/10 text-emerald-300' : 'bg-red-500/10 text-red-300'}`}>
                          {payFeedback.text}
                        </p>
                      )}
                      <div className="mt-3 flex gap-2">
                        <Button onClick={() => void submitPayment()} disabled={paySaving}>{paySaving ? 'Enregistrement...' : 'Enregistrer le paiement'}</Button>
                        <Button variant="secondary" onClick={() => { setPayForm({ open:false }); setPayFeedback(null); }}>Annuler</Button>
                      </div>
                      <p className="mt-2 text-[11px] text-slate-500">L'enregistrement d'un encaissement ne crée jamais de facture automatiquement.</p>
                    </div>
                  )}
                  {!payForm.open && payFeedback && (
                    <p className={`mt-4 rounded-lg px-3 py-2 text-sm ${payFeedback.type === 'success' ? 'bg-emerald-500/10 text-emerald-300' : 'bg-red-500/10 text-red-300'}`}>
                      {payFeedback.text}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
          </main>
        </div>
      </div>
    </div>
  );
}
