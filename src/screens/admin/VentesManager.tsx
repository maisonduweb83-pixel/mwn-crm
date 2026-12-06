import { useEffect, useMemo, useState } from 'react';
import { BadgeEuro, RefreshCw } from 'lucide-react';
import { Card, Button, EmptyState, Badge } from '../../components/ui';
import { fetchSales, subscribeSales, saveSale } from '../../lib/sales';
import { createInvoiceFromSale, fetchInvoices, subscribeInvoices } from '../../lib/invoices';
import { useAuth } from '../../state/AuthContext';
import { useApp } from '../../state/AppContext';
import type { Invoice, Sale } from '../../types';
import { toUserFacingMessage } from '../../lib/userErrors';

export default function VentesManager() {
  const { user } = useAuth();
  const { prospects, simulations } = useApp();
  const [items, setItems] = useState<Sale[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const cid = user?.companyId ?? user?.societeId;
  const allClients = useMemo(() => prospects.map((p) => {
    const name = `${p.prenom ?? ''} ${p.nom ?? ''}`.trim() || (p as any).raisonSociale || p.email || 'Client';
    const hasSale = items.some((s) => s.prospectId === p.id);
    const hasSigned = simulations.some((sim) => sim.prospectId === p.id && (sim as any).statutVente === 'acceptee');
    return { id: p.id, name, contact: p.email || p.telephone || '—', statut: hasSale ? 'Vente existante' : hasSigned ? 'Signé (sans vente)' : 'Prospect / non signé' };
  }), [prospects, simulations, items]);

  useEffect(() => {
    void load();
    const u1 = subscribeSales((sls) => { setItems(sls); setLoading(false); }, cid);
    const u2 = subscribeInvoices((invs) => { setInvoices(invs); }, cid);
    return () => { u1(); u2(); };
  }, [cid]);

  const load = async () => {
    setLoading(true);
    try {
      const [sls, invs] = await Promise.all([fetchSales(cid), fetchInvoices(cid)]);
      setItems(sls);
      setInvoices(invs);
    } finally {
      setLoading(false);
    }
  };

  const cancel = async (s: Sale) => {
    if (!confirm('Annuler cette vente ? L’historique sera conservé.')) return;
    await saveSale({ ...s, statut: 'annulee', cancelledAt: Date.now(), updatedAt: Date.now() });
    await load();
  };

  const createInvoice = async (s: Sale) => {
    setFeedback(null);
    try {
      const prospect = prospects.find((p) => p.id === s.prospectId) ?? null;
      const simulation = simulations.find((si) => si.id === s.simulationId) ?? null;
      const inv = await createInvoiceFromSale(s, {
        companyId: s.companyId ?? cid,
        ownerId: user?.id ?? s.ownerId,
        prospect,
        simulation,
        initialStatus: 'brouillon',
      });
      setFeedback({ type: 'success', text: `Facture en attente ${inv.numero} créée. Retrouvez-la dans l'onglet Factures.` });
      await load();
    } catch (e) {
      setFeedback({ type: 'error', text: toUserFacingMessage(e, 'Impossible de créer la facture. Réessayez.') });
    }
  };

  const total = items.filter((s) => s.statut === 'validee').reduce((a, s) => a + s.montantTTC, 0);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-lg font-black text-white">Ventes</p>
          <p className="text-sm text-slate-400">Ventes validées/annulées. CA TTC validé: <span className="font-semibold text-white">{Math.round(total).toLocaleString('fr-FR')} €</span></p>
        </div>
        <Button variant="secondary" size="sm" icon={RefreshCw} onClick={() => void load()} disabled={loading}>{loading ? '...' : 'Actualiser'}</Button>
      </div>

      {feedback && (
        <p className={`rounded-xl border px-3 py-2 text-sm ${feedback.type === 'success' ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200' : 'border-red-400/25 bg-red-500/10 text-red-200'}`}>
          {feedback.text}
        </p>
      )}

      <div className="flex flex-col gap-2">
        {items.map((s) => {
          const existingInv = invoices.find((i) => i.saleId === s.id && i.statut !== 'annulee' && i.type !== 'avoir');
          return (
            <Card key={s.id} className="p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-bold text-white">{s.clientNom} <span className="text-slate-500">· {s.reference}</span></p>
                <p className="text-xs text-slate-400">{new Date(s.createdAt).toLocaleString('fr-FR')}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-white">{Math.round(s.montantTTC).toLocaleString('fr-FR')} € TTC</span>
                <Badge tone={s.statut === 'validee' ? 'green' : s.statut === 'annulee' ? 'red' : 'neutral'}>{s.statut}</Badge>
                {existingInv ? (
                  <Badge tone="blue">Facturée ({existingInv.numero})</Badge>
                ) : (
                  s.statut === 'validee' && (
                    <Button variant="secondary" size="sm" onClick={() => void createInvoice(s)}>Voulez-vous créer votre facture ?</Button>
                  )
                )}
                {s.statut !== 'annulee' && <Button variant="danger" size="sm" onClick={() => void cancel(s)}>Annuler</Button>}
              </div>
            </Card>
          );
        })}
        {!loading && items.length === 0 && <EmptyState icon={BadgeEuro} title="Aucune vente" description="Les ventes validées apparaîtront ici." />}
      </div>

      <Card className="p-4 sm:p-5">
        <p className="text-sm font-bold text-white">Tous les prospects / clients</p>
        <p className="mt-1 text-xs text-slate-400">Visibilité complète (même non signés).</p>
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
    </div>
  );
}
