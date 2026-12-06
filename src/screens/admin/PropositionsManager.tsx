import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, FileCheck2, RefreshCw } from 'lucide-react';
import { Card, Button, EmptyState, Badge } from '../../components/ui';
import { fetchProposals, subscribeProposals, saveProposal } from '../../lib/proposals';
import { fetchSales, saveSale, createSaleRef, validateSale } from '../../lib/sales';
import { createInvoiceFromProposal } from '../../lib/invoices';
import { genId } from '../../lib/storage';
// Firebase mode
import { sendTransactionalEmail } from '../../lib/email';
import { logAction } from '../../lib/audit';
import SignaturePad from '../../components/SignaturePad';
import { buildPropositionPDF, buildSignedProposalPDF, createPdfBlobUrl, downloadPdfDoc } from '../../lib/pdf';
import { uploadPdfBlob, createSignedDocumentUrl } from '../../lib/documents';
import { useAuth } from '../../state/AuthContext';
import { useApp } from '../../state/AppContext';
import type { Proposal, ProposalStatus } from '../../types';
import { toUserFacingMessage } from '../../lib/userErrors';

const STATUS: ProposalStatus[] = ['brouillon', 'envoyee', 'en-attente', 'signee', 'refusee', 'modification-demandee'];

export default function PropositionsManager() {
  const { user } = useAuth();
  const { simulations, prospects } = useApp();
  const [items, setItems] = useState<Proposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [signing, setSigning] = useState<Proposal | null>(null);
  const [signerName, setSignerName] = useState('');
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState('');
  const autoConvertedRef = useRef<Set<string>>(new Set());
  void autoConvertedRef.current.size;
  const cid = user?.companyId ?? user?.societeId;

  const allClients = useMemo(() => {
    return prospects.map((p) => {
      const name = `${p.prenom ?? ''} ${p.nom ?? ''}`.trim() || (p as any).raisonSociale || p.email || 'Client';
      const linkedProposals = items.filter((pr) => pr.prospectId === p.id);
      const linkedSim = simulations.find((s) => s.prospectId === p.id || s.id === (p as any).simulationId);
      const latest = linkedProposals[0];
      return { prospect: p, name, linkedProposals, linkedSim, latestStatus: latest?.status ?? 'aucune proposition' };
    });
  }, [prospects, simulations, items]);
  useEffect(() => {
    // Purge cache local puis resynchronisation directe PB (companyId strict)
    try { localStorage.removeItem('mdwn.energy.proposals.v1'); } catch { /* ignore */ }
    void load();
    const unsub = subscribeProposals((items) => { setItems(items as any); setLoading(false); }, cid);
    return unsub;
  }, [cid]);
  const load = async () => { setLoading(true); try { setItems(await fetchProposals(cid) as any); } finally { setLoading(false); } };

  const setStatus = async (p: Proposal, status: ProposalStatus) => {
    if (status === 'signee') { setSigning(p); setSignerName(''); setSignatureDataUrl(null); return; }
    await saveProposal({ ...p, status, sentAt: status === 'envoyee' ? (p.sentAt ?? Date.now()) : p.sentAt, updatedAt: Date.now() });
    await load();
  };

  const confirmSignature = async () => {
    if (!signing || !signerName.trim() || !signatureDataUrl) return;
    const evidence = {
      signerName: signerName.trim(),
      signedAt: new Date().toISOString(),
      userAgent: navigator.userAgent,
      reference: signing.reference,
      proposalId: signing.id,
      signatureDataUrl,
      mode: 'internal-simple',
      disclaimer: 'Signature électronique simple interne - non qualifiée eIDAS. Pour valeur probante renforcée, utiliser un prestataire qualifié.',
    };
    try { localStorage.setItem(`mdwn.signature.${signing.id}`, JSON.stringify(evidence)); } catch {}

    // Générer et uploader la version PDF signée (best-effort)
    try {
      const sim = simulations.find((s) => s.id === signing.simulationId);
      if (sim) {
        const doc = buildSignedProposalPDF(sim, sim.resultats, { reference: signing.reference }, evidence);
        const blob = doc.output('blob');
        const companyId = signing.companyId ?? user?.companyId ?? user?.societeId ?? 'unknown-company';
        const path = `${companyId}/proposals/${signing.reference}-signed.pdf`;
        const up = await uploadPdfBlob(path, blob);
        if (up.ok && up.path) {
          (evidence as any).signedDocumentPath = up.path;
          try { localStorage.setItem(`mdwn.signature.${signing.id}`, JSON.stringify(evidence)); } catch {}
        }
      }
    } catch { /* best-effort */ }

    try {
      await saveProposal({ ...signing, status: 'signee', signedAt: Date.now(), updatedAt: Date.now() });
      logAction({ userId: user?.id ?? 'local', userEmail: user?.email ?? 'local', userRole: user?.role, action: 'proposal.signed', entity: 'proposal', entityId: signing.id, metadata: { reference: signing.reference, signerName, mode: 'internal-simple-firebase' } });
    } catch (e) {
      alert(toUserFacingMessage(e, 'Impossible d’enregistrer la signature. Réessayez.'));
      return;
    }
    setSigning(null);
    await load();
  };

  const createSale = async (p: Proposal) => {
    const sales = await fetchSales(cid);
    if (sales.some((s) => s.proposalId === p.id && s.statut !== 'annulee')) { alert('Une vente existe déjà pour cette proposition.'); return; }
    const prospect = prospects.find((pr) => pr.id === p.prospectId);
    const sim = simulations.find((si) => si.id === p.simulationId);
    const clientNom =
      (prospect ? `${prospect.prenom ?? ''} ${prospect.nom ?? ''}`.trim() : '') ||
      (sim ? `${sim.client.prenom ?? ''} ${sim.client.nom ?? ''}`.trim() : '') ||
      `Proposition ${p.reference}`;
    const sale = {
      id: genId(),
      proposalId: p.id,
      prospectId: p.prospectId,
      simulationId: p.simulationId,
      reference: createSaleRef(),
      statut: 'brouillon' as const,
      montantHT: p.totalHT,
      montantTTC: p.totalTTC,
      equipments: sim?.solutions ?? [],
      clientNom,
      companyId: p.companyId ?? cid,
      ownerId: p.ownerId ?? user?.id,
      commercialId: p.ownerId ?? user?.id,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    try {
      await saveSale(sale);
      await validateSale(sale.id);
      logAction({ userId: user?.id ?? 'local', userEmail: user?.email ?? 'local', userRole: user?.role, companyId: cid, action: 'sale.created_from_proposal', entity: 'sale', entityId: sale.id, metadata: { proposalId: p.id, reference: sale.reference } });
      alert(`Vente ${sale.reference} créée et validée.`);
    } catch (e) {
      alert(toUserFacingMessage(e, 'Impossible de créer ou valider cette vente. Réessayez.'));
    }
  };

  const createInvoice = async (p: Proposal) => {
    try {
      const prospect = prospects.find((pr) => pr.id === p.prospectId) ?? null;
      const simulation = simulations.find((si) => si.id === p.simulationId) ?? null;
      const inv = await createInvoiceFromProposal(p, {
        companyId: p.companyId ?? cid,
        ownerId: user?.id ?? p.ownerId,
        prospect,
        simulation,
        initialStatus: 'brouillon',
      });
      alert(`Facture en attente ${inv.numero} créée.`);
    } catch (e) {
      alert(toUserFacingMessage(e, 'Impossible de créer la facture. Réessayez.'));
    }
  };

  const closePreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null); setPreviewTitle('');
  };

  const previewPdf = (p: Proposal) => {
    try {
      const sim = simulations.find((s) => s.id === p.simulationId);
      if (!sim) { alert('Simulation liée introuvable pour générer le PDF.'); return; }
      const doc = buildPropositionPDF(sim, sim.resultats, { reference: p.reference, mode: 'proposition' });
      const url = createPdfBlobUrl(doc);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(url);
      setPreviewTitle(`Proposition ${p.reference}`);
    } catch (e) {
      alert(toUserFacingMessage(e, 'Impossible de prévisualiser le document.'));
    }
  };

  const downloadPdf = async (p: Proposal) => {
    try {
      const sim = simulations.find((s) => s.id === p.simulationId);
      if (!sim) { alert('Simulation liée introuvable pour générer le PDF.'); return; }
      const doc = buildPropositionPDF(sim, sim.resultats, { reference: p.reference, mode: 'proposition' });
      await downloadPdfDoc(doc, `proposition-${p.reference}.pdf`);
    } catch (e) {
      alert(toUserFacingMessage(e, 'Impossible de télécharger le document.'));
    }
  };

  const sendEmail = async (p: Proposal) => {
    const to = window.prompt('Email du client :');
    if (!to) return;

    let attachmentUrl: string | undefined;
    const sim = simulations.find((s) => s.id === p.simulationId);
    if (sim) {
      try {
        const doc = buildPropositionPDF(sim, sim.resultats, { reference: p.reference, mode: 'proposition' });
        const blob = doc.output('blob');
        const companyId = p.companyId ?? user?.companyId ?? user?.societeId ?? 'unknown-company';
        const path = `${companyId}/proposals/${p.reference}.pdf`;
        const up = await uploadPdfBlob(path, blob);
        if (up.ok && up.path) {
          attachmentUrl = (await createSignedDocumentUrl(up.path)) ?? undefined;
        }
      } catch {
        // envoi sans pièce jointe
      }
    }

    const res = await sendTransactionalEmail({
      to,
      subject: `Proposition ${p.reference} - Maison du Web Numérique`,
      html: `<p>Bonjour,</p><p>Veuillez trouver votre proposition <strong>${p.reference}</strong>.</p><p>Total TTC indicatif: ${Math.round(p.totalTTC).toLocaleString('fr-FR')} €</p>${attachmentUrl ? `<p><a href="${attachmentUrl}">Télécharger la proposition (lien sécurisé temporaire)</a></p>` : ''}<p>Cordialement,<br/>Maison du Web Numérique</p>`,
      text: `Bonjour,\n\nVotre proposition ${p.reference}.\nTotal TTC indicatif: ${Math.round(p.totalTTC).toLocaleString('fr-FR')} €\n${attachmentUrl ? `Document: ${attachmentUrl}\n` : ''}\nCordialement,\nMaison du Web Numérique`,
      attachmentUrl,
    });
    if (res.ok) {
      logAction({ userId: user?.id ?? 'local', userEmail: user?.email ?? 'local', userRole: user?.role, action: 'proposal.email_sent', entity: 'proposal', entityId: p.id, metadata: { to, reference: p.reference, hasAttachment: Boolean(attachmentUrl) } });
      alert(attachmentUrl ? 'Email envoyé avec lien document.' : 'Email envoyé (sans pièce jointe).');
    } else {
      logAction({ userId: user?.id ?? 'local', userEmail: user?.email ?? 'local', userRole: user?.role, action: 'proposal.email_failed', entity: 'proposal', entityId: p.id, result: 'failure', metadata: { to, reference: p.reference, error: res.error } });
      alert(`Envoi impossible: ${res.error}`);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-3">
        <div><p className="text-lg font-black text-white">Propositions</p><p className="text-sm text-slate-400">Brouillons, envoi, signature (preuve interne), conversion vente/facture.</p></div>
        <Button variant="secondary" size="sm" icon={RefreshCw} onClick={() => void load()} disabled={loading}>{loading ? '...' : 'Actualiser'}</Button>
      </div>
      <div className="flex flex-col gap-2">
        {items.map((p) => (
          <Card key={p.id} className="p-4 flex flex-col gap-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-bold text-white">{p.reference} <span className="text-slate-500">· {p.status}</span></p>
                <p className="text-xs text-slate-400">{Math.round(p.totalHT).toLocaleString('fr-FR')} € HT · {Math.round(p.totalTTC).toLocaleString('fr-FR')} € TTC · Aides indicatives {Math.round(p.aidesIndicatives ?? 0).toLocaleString('fr-FR')} €</p>
              </div>
              <div className="flex items-center gap-2">
                <select className="mdwn-input max-w-[12rem] px-3 py-2 text-xs" value={p.status} onChange={(e) => void setStatus(p, e.target.value as ProposalStatus)}>
                  {STATUS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <Badge tone={p.status === 'signee' ? 'green' : p.status === 'refusee' ? 'red' : 'neutral'}>{p.status}</Badge>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
            {((p.photos && p.photos.length>0) || (p.videos && p.videos.length>0)) && (
              <div className="flex flex-col gap-2">
                {p.photos && p.photos.length>0 && <div className="flex flex-wrap gap-2">{p.photos.slice(0,6).map((url,i)=><img key={i} src={url} alt="Photo dossier" className="h-16 w-16 rounded-lg border border-white/10 object-cover" />)}</div>}
                {p.videos && p.videos.length>0 && <div className="flex flex-wrap gap-2">{p.videos.slice(0,3).map((url,i)=><video key={i} src={url} controls className="h-20 w-36 rounded-lg border border-white/10 object-cover" />)}</div>}
              </div>
            )}
              <Button size="sm" variant="secondary" onClick={() => previewPdf(p)}>Prévisualiser</Button>
              <Button size="sm" variant="secondary" icon={Download} onClick={() => void downloadPdf(p)}>PDF</Button>
              <Button size="sm" variant="secondary" onClick={() => void sendEmail(p)}>Envoyer email</Button>
              <Button size="sm" variant="secondary" onClick={() => void createSale(p)} disabled={p.status !== 'signee'}>Créer vente</Button>
              <Button size="sm" variant="secondary" onClick={() => void createInvoice(p)}>Voulez-vous créer votre facture ?</Button>
            </div>
          </Card>
        ))}
        {!loading && items.length === 0 && <EmptyState icon={FileCheck2} title="Aucune proposition" description="Créez une proposition depuis une simulation." />}
      </div>

      <Card className="p-4 sm:p-5">
        <p className="text-sm font-bold text-white">Tous les prospects / clients</p>
        <p className="mt-1 text-xs text-slate-400">Tous les prospects sont visibles ici (même sans proposition signée), pour suivi et facturation.</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-white/10 text-left text-xs text-slate-500">
                <th className="py-2 pr-3">Client / Prospect</th>
                <th className="py-2 pr-3">Contact</th>
                <th className="py-2 pr-3">Statut proposition</th>
                <th className="py-2 pr-3">Simulation</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {allClients.map(({ prospect: p, name, linkedSim, latestStatus }) => (
                <tr key={p.id} className="border-b border-white/[0.06]">
                  <td className="py-3 pr-3 font-semibold text-white">{name}</td>
                  <td className="py-3 pr-3 text-slate-300">{p.email || p.telephone || '—'}</td>
                  <td className="py-3 pr-3 text-slate-300">{String(latestStatus)}</td>
                  <td className="py-3 pr-3 text-slate-300">{linkedSim ? 'Oui' : '—'}</td>
                  <td className="py-3">
                    {linkedSim ? (
                      <Button size="sm" variant="secondary" onClick={() => {
                        const ref = `PROP-${Date.now().toString().slice(-6)}`;
                        const draft: any = {
                          id: (globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)),
                          prospectId: p.id,
                          simulationId: linkedSim.id,
                          reference: ref,
                          status: 'brouillon',
                          totalHT: 0,
                          totalTTC: 0,
                          companyId: p.companyId ?? cid,
                          ownerId: p.ownerId ?? user?.id,
                          createdAt: Date.now(),
                          updatedAt: Date.now(),
                        };
                        void saveProposal(draft).then(() => load());
                      }}>Créer proposition</Button>
                    ) : <span className="text-xs text-slate-500">Aucune simulation</span>}
                  </td>
                </tr>
              ))}
              {!loading && allClients.length === 0 && (
                <tr><td colSpan={5} className="py-4 text-slate-500">Aucun prospect/client.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {signing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <Card className="w-full max-w-lg p-5">
            <p className="text-lg font-black text-white">Signature proposition {signing.reference}</p>
            <p className="mt-2 text-xs text-sky-300">Signature électronique simple (gratuite, interne). Ce n’est pas une signature qualifiée eIDAS. Preuve enregistrée: nom, horodatage, user-agent, image de signature.</p>
            <label className="mt-4 block text-sm text-slate-300">Nom du signataire *</label>
            <input className="mdwn-input mt-1 w-full px-3 py-2" value={signerName} onChange={(e) => setSignerName(e.target.value)} placeholder="Nom Prénom" />
            <p className="mt-4 mb-2 text-sm text-slate-300">Signature manuscrite *</p>
            <SignaturePad onChange={setSignatureDataUrl} />
            <p className="mt-3 text-xs text-slate-400">En confirmant, vous attestez l’accord du signataire sur cette proposition. La preuve interne sera enregistrée localement et auditée.</p>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setSigning(null)}>Annuler</Button>
              <Button onClick={() => void confirmSignature()} disabled={!signerName.trim() || !signatureDataUrl}>Confirmer la signature</Button>
            </div>
          </Card>
        </div>
      )}

      {previewUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="flex h-[90vh] w-full max-w-5xl flex-col rounded-2xl border border-white/10 bg-[#0b1020] shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
              <p className="text-sm font-bold text-white">{previewTitle}</p>
              <div className="flex gap-2">
                <a href={previewUrl} download={`${previewTitle || 'proposition'}.pdf`} className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/5">Télécharger</a>
                <button type="button" onClick={closePreview} className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/5">Fermer</button>
              </div>
            </div>
            <iframe title={previewTitle} src={previewUrl} className="h-full w-full rounded-b-2xl bg-white" />
          </div>
        </div>
      )}
    </div>
  );
}