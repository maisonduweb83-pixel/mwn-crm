import { useEffect, useMemo, useState } from 'react';
import { Download, FileText, RefreshCw } from 'lucide-react';
import { Card, Button, EmptyState, Badge } from '../../components/ui';
import { fetchInvoices, saveInvoice, createDraftInvoice, nextInvoiceNumber, subscribeInvoices } from '../../lib/invoices';
import { fetchSales, subscribeSales } from '../../lib/sales';
import { fetchProposals, subscribeProposals } from '../../lib/proposals';
import { sendTransactionalEmail } from '../../lib/email';
import { logAction } from '../../lib/audit';
import { buildInvoicePDF, createPdfBlobUrl, downloadPdfDoc } from '../../lib/pdf';
import { uploadPdfBlob, createSignedDocumentUrl } from '../../lib/documents';
import { useAuth } from '../../state/AuthContext';
import { useApp } from '../../state/AppContext';
import type { Invoice, InvoiceStatus, Proposal, Sale } from '../../types';
import { toUserFacingMessage } from '../../lib/userErrors';

const STATUS: InvoiceStatus[] = ['brouillon', 'emise', 'envoyee', 'payee', 'partiellement-payee', 'en-retard', 'annulee'];

type Row = {
  kind: 'sale' | 'proposal';
  id: string;
  ref: string;
  clientNom: string;
  ht: number;
  ttc: number;
  statutLabel: string;
  sale: Sale | null;
  proposal: Proposal | null;
};

function normalizeStatus(value: unknown): string {
  return String(value ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export default function FacturesManager() {
  const { user } = useAuth();
  const { prospects, simulations } = useApp();
  const [items, setItems] = useState<Invoice[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [creatingId, setCreatingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const cid = user?.companyId ?? user?.societeId;
  const allClients = useMemo(() => prospects.map((p) => {
    const name = `${p.prenom ?? ''} ${p.nom ?? ''}`.trim() || (p as any).raisonSociale || p.email || 'Client';
    const hasInvoice = items.some((i) => i.prospectId === p.id && i.statut !== 'annulee');
    const hasSale = sales.some((sa) => sa.prospectId === p.id);
    return { id: p.id, name, contact: p.email || p.telephone || '—', statut: hasInvoice ? 'Facturé' : hasSale ? 'Vente (sans facture)' : 'Prospect / non signé' };
  }), [prospects, items, sales]);

  useEffect(() => {
    void load();
    const u1 = subscribeInvoices((inv) => { setItems(inv as Invoice[]); setLoading(false); }, cid);
    const u2 = subscribeSales((s) => { setSales(s as Sale[]); }, cid);
    const u3 = subscribeProposals((p) => { setProposals(p as Proposal[]); }, cid);
    return () => { u1(); u2(); u3(); };
  }, [cid]);

  const load = async () => {
    setLoading(true);
    try {
      const [inv, sls, prs] = await Promise.all([fetchInvoices(cid), fetchSales(cid), fetchProposals(cid)]);
      setItems(inv);
      setSales(sls);
      setProposals(prs as Proposal[]);
    } finally {
      setLoading(false);
    }
  };

  const awaiting = useMemo<Row[]>(() => {
    const invoicedSaleIds = new Set(
      items.filter((i) => i.saleId && i.statut !== 'annulee').map((i) => String(i.saleId))
    );
    const invoicedProposalIds = new Set(
      items.filter((i) => (i as any).proposalId && i.statut !== 'annulee').map((i) => String((i as any).proposalId))
    );

    const saleRows: Row[] = sales
      .filter((s) => {
        const st = normalizeStatus((s as any).statut);
        const eligible = st === 'validee' || st === 'encaissee';
        return eligible && !invoicedSaleIds.has(String(s.id));
      })
      .map((s) => {
        const st = normalizeStatus((s as any).statut);
        return {
          kind: 'sale' as const,
          id: s.id,
          ref: s.reference || s.id,
          clientNom: s.clientNom || 'Client',
          ht: Number(s.montantHT || 0),
          ttc: Number(s.montantTTC || 0),
          statutLabel: st === 'encaissee' ? 'Vente encaissée' : 'Vente validée',
          sale: s,
          proposal: null,
        };
      });

    const proposalRows: Row[] = proposals
      .filter((p) => p.status === 'signee' && !invoicedProposalIds.has(String(p.id)) && !sales.some((s) => s.proposalId === p.id))
      .map((p) => {
        const prospect = prospects.find((pr) => pr.id === p.prospectId);
        const sim = simulations.find((si) => si.id === p.simulationId);
        const clientNom = prospect
          ? (`${prospect.prenom ?? ''} ${prospect.nom ?? ''}`.trim() || (prospect as any).raisonSociale || `Proposition ${p.reference}`)
          : sim?.client
            ? (`${sim.client.prenom ?? ''} ${sim.client.nom ?? ''}`.trim() || `Proposition ${p.reference}`)
            : `Proposition ${p.reference}`;
        return {
          kind: 'proposal' as const,
          id: p.id,
          ref: p.reference || p.id,
          clientNom,
          ht: Number(p.totalHT || 0),
          ttc: Number(p.totalTTC || 0),
          statutLabel: 'Proposition signée',
          sale: null,
          proposal: p,
        };
      });

    return [...saleRows, ...proposalRows];
  }, [sales, items, proposals, prospects, simulations]);

  const [preview, setPreview] = useState<{ row: Row; inv: Invoice; url: string } | null>(null);
  const [pdfPreview, setPdfPreview] = useState<{ inv: Invoice; url: string } | null>(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    return () => {
      if (pdfPreview?.url) URL.revokeObjectURL(pdfPreview.url);
    };
  }, [pdfPreview?.url]);

  const closePreview = () => {
    if (preview?.url) URL.revokeObjectURL(preview.url);
    setPreview(null);
  };

  const createInvoiceFromRow = async (row: Row) => {
    const companyId = row.sale?.companyId ?? row.proposal?.companyId ?? user?.companyId ?? user?.societeId;
    if (!companyId) {
      setFeedback({ type: 'error', text: 'Impossible de créer la facture pour le moment. Veuillez réessayer.' });
      return;
    }
    setCreatingId(row.id);
    setFeedback(null);
    try {
      const numero = await nextInvoiceNumber(companyId, 'FAC');
      const ht = Number(row.ht || 0);
      const ttc = Number(row.ttc || 0);
      const tva = Math.max(0, ttc - ht);
      const inv = createDraftInvoice({
        saleId: row.sale?.id,
        prospectId: row.sale?.prospectId ?? row.proposal?.prospectId,
        companyId,
        ownerId: user?.id ?? row.sale?.ownerId ?? row.proposal?.ownerId,
        clientNom: row.clientNom,
        numero,
        type: 'facture',
        statut: 'emise',
        montantHT: ht,
        montantTVA: tva,
        montantTTC: ttc,
        issuedAt: Date.now(),
      } as any);
      (inv as any).proposalId = row.proposal?.id;

      // Étape obligatoire: prévisualisation avant validation
      const doc = buildInvoicePDF(inv, {
        clientNom: inv.clientNom || row.clientNom,
        clientAdresse: inv.clientAdresse,
        clientEmail: inv.clientEmail,
        clientTelephone: inv.clientTelephone,
      });
      const blob = doc.output('blob');
      const url = URL.createObjectURL(blob);
      if (preview?.url) URL.revokeObjectURL(preview.url);
      setPreview({ row, inv, url });
    } catch (e) {
      setFeedback({ type: 'error', text: toUserFacingMessage(e, 'Impossible de préparer la facture. Vérifiez les informations puis réessayez.') });
    } finally {
      setCreatingId(null);
    }
  };

  const confirmCreateInvoice = async () => {
    if (!preview) return;
    setConfirming(true);
    setFeedback(null);
    const { row, inv, url } = preview;
    try {
      await saveInvoice(inv);
      try {
        const a = document.createElement('a');
        a.href = url;
        a.download = `${inv.numero || inv.id}.pdf`;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        a.remove();
      } catch (e) {
        console.warn('[MDWN] téléchargement facture:', e);
      }
      logAction({
        userId: user?.id ?? 'local',
        userEmail: user?.email ?? 'local',
        userRole: user?.role,
        action: 'invoice.created',
        entity: 'invoice',
        entityId: inv.id,
        metadata: { saleId: row.sale?.id, proposalId: row.proposal?.id, numero: inv.numero },
      });
      setFeedback({ type: 'success', text: `Facture ${inv.numero} créée et validée pour ${row.clientNom}.` });
      closePreview();
      await load();
    } catch (e) {
      setFeedback({ type: 'error', text: toUserFacingMessage(e, 'Impossible de créer la facture. Réessayez.') });
    } finally {
      setConfirming(false);
    }
  };

  const setStatus = async (inv: Invoice, statut: InvoiceStatus) => {
    try {
      await saveInvoice({
        ...inv,
        statut,
        issuedAt: statut === 'emise' && !(typeof inv.issuedAt === 'number' && inv.issuedAt > 0) ? Date.now() : inv.issuedAt,
        paidAt: statut === 'payee' ? Date.now() : inv.paidAt,
        updatedAt: Date.now(),
      } as any);
    } catch (e) {
      alert(toUserFacingMessage(e, 'Impossible de mettre à jour le statut de la facture.'));
    }
  };

  const downloadPdf = async (inv: Invoice) => {
    try {
      const doc = buildInvoicePDF(inv, {
        clientNom: inv.clientNom,
        clientAdresse: inv.clientAdresse,
        clientEmail: inv.clientEmail,
        clientTelephone: inv.clientTelephone,
      });
      await downloadPdfDoc(doc, `${inv.numero || inv.id}.pdf`);
    } catch (e) {
      alert(toUserFacingMessage(e, 'Impossible de télécharger la facture.'));
    }
  };

  const openPdfPreview = (inv: Invoice) => {
    try {
      const doc = buildInvoicePDF(inv, {
        clientNom: inv.clientNom,
        clientAdresse: inv.clientAdresse,
        clientEmail: inv.clientEmail,
        clientTelephone: inv.clientTelephone,
      });
      setPdfPreview({ inv, url: createPdfBlobUrl(doc) });
    } catch (e) {
      setFeedback({ type: 'error', text: toUserFacingMessage(e, 'Impossible de générer l’aperçu de la facture.') });
    }
  };

  const sendEmail = async (inv: Invoice) => {
    const to = window.prompt('Email du client :');
    if (!to) return;
    let attachmentUrl: string | undefined;
    try {
      const doc = buildInvoicePDF(inv, {
        clientNom: inv.clientNom,
        clientAdresse: inv.clientAdresse,
        clientEmail: inv.clientEmail,
        clientTelephone: inv.clientTelephone,
      });
      const blob = doc.output('blob');
      const companyId = inv.companyId ?? user?.companyId ?? user?.societeId ?? 'unknown-company';
      const path = `${companyId}/invoices/${inv.numero || inv.id}.pdf`;
      const up = await uploadPdfBlob(path, blob);
      if (up.ok && up.path) attachmentUrl = (await createSignedDocumentUrl(up.path)) ?? undefined;
    } catch { /* ignore */ }
    const res = await sendTransactionalEmail({
      to,
      subject: `${inv.type === 'avoir' ? 'Avoir' : 'Facture'} ${inv.numero || ''} - Maison du Web Numérique`,
      html: `<p>Bonjour,</p><p>Veuillez trouver votre document <strong>${inv.numero || inv.id}</strong>.</p><p>Total TTC: ${Math.round(inv.montantTTC).toLocaleString('fr-FR')} €</p>${attachmentUrl ? `<p><a href="${attachmentUrl}">Télécharger le document</a></p>` : ''}<p>Cordialement,<br/>Maison du Web Numérique</p>`,
      text: `Document ${inv.numero || inv.id}\nTotal TTC: ${Math.round(inv.montantTTC).toLocaleString('fr-FR')} €\n${attachmentUrl ?? ''}`,
      attachmentUrl,
    });
    if (res.ok) {
      logAction({ userId: user?.id ?? 'local', userEmail: user?.email ?? 'local', userRole: user?.role, action: 'invoice.email_sent', entity: 'invoice', entityId: inv.id, metadata: { to, numero: inv.numero } });
      alert('Email envoyé.');
    } else {
      alert(`Envoi impossible: ${res.error}`);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-lg font-black text-white">Facturation</p>
          <p className="text-sm text-slate-400">Clients en attente de facturation et factures émises. Synchronisation automatique avec les ventes validées/encaissées.</p>
        </div>
        <Button variant="secondary" size="sm" icon={RefreshCw} onClick={() => void load()} disabled={loading}>{loading ? '...' : 'Actualiser'}</Button>
      </div>

      {feedback && (
        <p className={`rounded-lg px-3 py-2 text-sm ${feedback.type === 'success' ? 'bg-emerald-500/10 text-emerald-300' : 'bg-red-500/10 text-red-300'}`}>
          {feedback.text}
        </p>
      )}

      <Card className="p-4 sm:p-5">
        <p className="text-sm font-bold text-white">Clients en attente de facturation</p>
        <p className="mt-1 text-xs text-slate-400">Ventes validées/encaissées ou propositions signées sans facture. Vérifiez la ligne puis créez la facture.</p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-white/10 text-left text-xs text-slate-500">
                <th className="py-2 pr-3">Client</th>
                <th className="py-2 pr-3">Référence</th>
                <th className="py-2 pr-3">Statut</th>
                <th className="py-2 pr-3">Montant HT</th>
                <th className="py-2 pr-3">Montant TTC</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {awaiting.map((row) => (
                <tr key={`${row.kind}:${row.id}`} className="border-b border-white/[0.06]">
                  <td className="py-3 pr-3 font-semibold text-white">{row.clientNom}</td>
                  <td className="py-3 pr-3 text-slate-300">{row.ref}</td>
                  <td className="py-3 pr-3 text-slate-300">{row.statutLabel}</td>
                  <td className="py-3 pr-3 text-slate-300">{Math.round(row.ht).toLocaleString('fr-FR')} €</td>
                  <td className="py-3 pr-3 font-semibold text-white">{Math.round(row.ttc).toLocaleString('fr-FR')} €</td>
                  <td className="py-3">
                    <Button onClick={() => void createInvoiceFromRow(row)} disabled={creatingId === row.id}>
                      {creatingId === row.id ? 'Création...' : 'Voulez-vous créer votre facture ?'}
                    </Button>
                  </td>
                </tr>
              ))}
              {!loading && awaiting.length === 0 && (
                <tr><td colSpan={6} className="py-4 text-slate-500">Aucun client en attente de facturation.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-3 lg:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <p className="text-sm font-bold text-white">Factures en attente</p>
          <p className="mt-1 text-xs text-slate-400">Créées mais non finalisées ou restant à traiter.</p>
          <div className="mt-3 flex flex-col gap-2">
            {items.filter((i) => i.statut === 'brouillon').map((inv) => (
              <div key={inv.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                <div>
                  <p className="text-sm font-semibold text-white">{inv.numero || 'Brouillon'} · {inv.clientNom || 'Client'}</p>
                  <p className="text-xs text-slate-500">{new Date(inv.createdAt).toLocaleDateString('fr-FR')} · {Math.round(inv.montantTTC).toLocaleString('fr-FR')} € TTC</p>
                </div>
                <Badge tone="neutral">brouillon</Badge>
              </div>
            ))}
            {!loading && items.filter((i) => i.statut === 'brouillon').length === 0 && (
              <p className="py-3 text-xs text-slate-500">Aucune facture en attente.</p>
            )}
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <p className="text-sm font-bold text-white">Factures déjà réalisées</p>
          <p className="mt-1 text-xs text-slate-400">Factures créées et finalisées, hors brouillons.</p>
          <div className="mt-3 flex flex-col gap-2">
            {items.filter((i) => i.statut !== 'brouillon').map((inv) => (
              <div key={inv.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                <div>
                  <p className="text-sm font-semibold text-white">{inv.numero || inv.id} · {inv.clientNom || 'Client'}</p>
                  <p className="text-xs text-slate-500">{inv.reference ? `Vente ${inv.reference} · ` : ''}{new Date(typeof inv.issuedAt === 'number' && inv.issuedAt > 0 ? inv.issuedAt : inv.createdAt).toLocaleDateString('fr-FR')} · {Math.round(inv.montantTTC).toLocaleString('fr-FR')} € TTC</p>
                </div>
                <Badge tone={inv.statut === 'payee' ? 'green' : inv.statut === 'annulee' ? 'red' : 'blue'}>{inv.statut}</Badge>
              </div>
            ))}
            {!loading && items.filter((i) => i.statut !== 'brouillon').length === 0 && (
              <p className="py-3 text-xs text-slate-500">Aucune facture réalisée.</p>
            )}
          </div>
        </Card>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-bold text-white">Factures émises / historiques</p>
        {items.map((inv) => (
          <Card key={inv.id} className="p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-bold text-white">{inv.numero || 'Brouillon'} <span className="text-slate-500">· {inv.type}</span></p>
              <p className="text-xs text-slate-400">{inv.clientNom ? `${inv.clientNom} · ` : ''}{Math.round(inv.montantHT).toLocaleString('fr-FR')} € HT · TVA {Math.round(inv.montantTVA).toLocaleString('fr-FR')} € · {Math.round(inv.montantTTC).toLocaleString('fr-FR')} € TTC</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Button size="sm" variant="secondary" icon={FileText} onClick={() => openPdfPreview(inv)}>PDF</Button>
              <Button size="sm" variant="secondary" onClick={() => void sendEmail(inv)}>Email</Button>
              <select className="mdwn-input max-w-[11rem] py-2 text-xs" value={inv.statut} onChange={(e) => void setStatus(inv, e.target.value as InvoiceStatus)} disabled={inv.statut === 'annulee'}>
                {STATUS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <Badge tone={inv.statut === 'payee' ? 'green' : inv.statut === 'annulee' ? 'red' : inv.statut === 'brouillon' ? 'neutral' : 'blue'}>{inv.statut}</Badge>
            </div>
          </Card>
        ))}
        {!loading && items.length === 0 && <EmptyState icon={FileText} title="Aucune facture" description="Les factures créées apparaîtront ici." />}
      </div>

      <Card className="p-4 sm:p-5">
        <p className="text-sm font-bold text-white">Tous les prospects / clients</p>
        <p className="mt-1 text-xs text-slate-400">Visibilité complète (même non signés) pour la facturation.</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead><tr className="border-b border-white/10 text-left text-xs text-slate-500"><th className="py-2 pr-3">Client / Prospect</th><th className="py-2 pr-3">Contact</th><th className="py-2">Statut</th></tr></thead>
            <tbody>
              {allClients.map((c) => (<tr key={c.id} className="border-b border-white/[0.06]"><td className="py-3 pr-3 font-semibold text-white">{c.name}</td><td className="py-3 pr-3 text-slate-300">{c.contact}</td><td className="py-3 text-slate-300">{c.statut}</td></tr>))}
              {!loading && allClients.length === 0 && <tr><td colSpan={3} className="py-4 text-slate-500">Aucun prospect/client.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>

      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="flex h-[92vh] w-full max-w-5xl flex-col rounded-2xl border border-white/10 bg-[#0b1020] shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
              <div>
                <p className="text-sm font-bold text-white">Prévisualisation facture {preview.inv.numero}</p>
                <p className="text-xs text-slate-400">Vérifiez les informations (entreprise, client, montants, mentions légales) avant validation.</p>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={closePreview} disabled={confirming}>Annuler</Button>
                <Button size="sm" onClick={() => void confirmCreateInvoice()} disabled={confirming}>{confirming ? 'Création...' : 'Valider et créer la facture'}</Button>
              </div>
            </div>
            <iframe title={`Facture ${preview.inv.numero}`} src={preview.url} className="h-full w-full rounded-b-2xl bg-white" />
          </div>
        </div>
      )}
      {pdfPreview && (
        <div role="dialog" aria-modal="true" aria-label={`Prévisualisation facture ${pdfPreview.inv.numero}`} className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4">
          <div className="flex h-[92vh] w-full max-w-5xl flex-col rounded-2xl border border-white/10 bg-[#0b1020] shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
              <p className="text-sm font-bold text-white">Facture {pdfPreview.inv.numero}</p>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={() => setPdfPreview(null)}>Fermer</Button>
                <Button size="sm" icon={Download} onClick={() => void downloadPdf(pdfPreview.inv)}>Télécharger PDF</Button>
              </div>
            </div>
            <iframe title={`Facture ${pdfPreview.inv.numero}`} src={pdfPreview.url} className="h-full w-full rounded-b-2xl bg-white" />
          </div>
        </div>
      )}
    </div>
  );
}
