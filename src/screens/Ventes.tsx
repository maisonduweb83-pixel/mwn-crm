import { useEffect, useMemo, useState } from 'react';
import { BadgeEuro, CheckCircle2, Plus } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { useAuth } from '../state/AuthContext';
import { Badge, Button, Card, EmptyState, PageHeader, fieldClass } from '../components/ui';
import { createSaleRef, fetchSales, saveSale, subscribeSales } from '../lib/sales';
import { fetchPayments, subscribePayments } from '../lib/payments';
import { getValidatedSales, getWonProspectIds } from '../lib/commercialMetrics';
import { genId } from '../lib/storage';
import type { Payment } from '../types';
import type { Sale } from '../types';

export default function Ventes() {
  const { prospects, simulations } = useApp();
  const { user } = useAuth();
  const cid = user?.companyId ?? user?.societeId;
  const [sales, setSales] = useState<Sale[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ prospectId: '', montantHT: '', montantTTC: '' });

  useEffect(() => {
    const u1 = subscribeSales((sls) => { setSales(sls as any); setLoading(false); }, cid);
    const u2 = subscribePayments((pays) => { setPayments(pays as any); }, cid);
    return () => { u1(); u2(); };
  }, [cid]);
  const load = async () => { setLoading(true); try { const [sls, pays] = await Promise.all([fetchSales(cid), fetchPayments(cid)]); setSales(sls as any); setPayments(pays as any); } finally { setLoading(false); } };

  const wonProspectIds = useMemo(() => getWonProspectIds(prospects, sales), [prospects, sales]);
  const wonProspects = useMemo(
    () => prospects.filter((p) => wonProspectIds.has(p.id) && !sales.some((s) => s.prospectId === p.id && s.statut !== 'annulee')),
    [prospects, sales, wonProspectIds],
  );
  const validatedSales = getValidatedSales(sales);
  const ca = validatedSales.reduce((a, s) => a + (s.montantTTC || 0), 0);

  const createFromProspect = async () => {
    const p = prospects.find((x) => x.id === form.prospectId);
    if (!p) return;
    const ht = Number(form.montantHT || 0);
    const ttc = Number(form.montantTTC || 0) || ht;
    const sim = simulations.find((s) => s.id === p.simulationId);
    const sale: Sale = {
      id: genId(),
      prospectId: p.id,
      simulationId: p.simulationId,
      reference: createSaleRef(),
      statut: 'validee',
      montantHT: ht,
      montantTTC: ttc,
      equipments: sim?.solutions ?? [],
      clientNom: `${p.prenom} ${p.nom}`.trim(),
      companyId: p.companyId ?? p.societeId ?? cid,
      ownerId: p.ownerId ?? user?.id,
      commercialId: p.assignedTo ?? p.ownerId ?? user?.id,
      validatedAt: Date.now(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await saveSale(sale);
    setForm({ prospectId: '', montantHT: '', montantTTC: '' });
    await load();
  };

  const paidForSale = (saleId: string) => payments.filter((p) => p.saleId === saleId).reduce((a, p) => a + (p.remboursement ? -Math.abs(p.montant) : Math.abs(p.montant)), 0);

  return (
    <div className="min-h-full pb-16">
      <PageHeader eyebrow="Suivi commercial" title="Ventes" subtitle="Ventes validées, montants et historique." icon={BadgeEuro}
        actions={<Badge tone="green">{sales.length} vente{sales.length > 1 ? 's' : ''}</Badge>} />
      <main className="mx-auto max-w-5xl px-5 pt-6 grid gap-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Card className="p-4"><p className="text-xs text-slate-500">Ventes validées</p><p className="mt-1 text-2xl font-black text-white">{validatedSales.length}</p></Card>
          <Card className="p-4"><p className="text-xs text-slate-500">CA TTC (validé)</p><p className="mt-1 text-2xl font-black text-white">{Math.round(ca).toLocaleString('fr-FR')} €</p></Card>
          <Card className="p-4"><p className="text-xs text-slate-500">Prospects gagnés</p><p className="mt-1 text-2xl font-black text-white">{wonProspectIds.size}</p></Card>
        </div>

        <Card className="p-5">
          <p className="text-base font-bold text-white">Créer une vente</p>
          <p className="mt-1 text-xs text-slate-400">Sélectionnez un prospect gagné/signé. La numérotation/validation serveur sera à renforcer en production.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-4">
            <select className={fieldClass} value={form.prospectId} onChange={(e) => setForm({ ...form, prospectId: e.target.value })}>
              <option value="">Sélectionner un prospect</option>
              {wonProspects.map((p) => <option key={p.id} value={p.id}>{p.prenom} {p.nom}</option>)}
            </select>
            <input className={fieldClass} placeholder="Montant HT" inputMode="decimal" value={form.montantHT} onChange={(e) => setForm({ ...form, montantHT: e.target.value })} />
            <input className={fieldClass} placeholder="Montant TTC" inputMode="decimal" value={form.montantTTC} onChange={(e) => setForm({ ...form, montantTTC: e.target.value })} />
            <Button icon={Plus} onClick={() => void createFromProspect()} disabled={!form.prospectId}>Valider la vente</Button>
          </div>
        </Card>

        <Card className="p-5">
          <p className="text-base font-bold text-white">Historique des ventes</p>
          <div className="mt-4 flex flex-col gap-3">
            {sales.map((s) => (
              <div key={s.id} className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-bold text-white">{s.clientNom} <span className="text-slate-500">· {s.reference}</span></p>
                  <p className="text-xs text-slate-400">{new Date(s.createdAt).toLocaleString('fr-FR')} · {s.equipments.join(', ') || 'Équipements non renseignés'}</p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className="font-bold text-white">{Math.round(s.montantTTC).toLocaleString('fr-FR')} € TTC</span>
                  {(() => {
                    const paid = paidForSale(s.id);
                    const reste = Math.max(0, (s.montantTTC || 0) - paid);
                    const isPaid = paid >= (s.montantTTC || 0) - 0.01 && (s.montantTTC || 0) > 0;
                    const payTone = isPaid ? 'green' : paid > 0 ? 'amber' : 'neutral';
                    const payLabel = isPaid ? 'Payée / Encaissée' : paid > 0 ? 'Partiellement encaissée' : 'Non encaissée';
                    return (
                      <>
                        <div className="flex flex-wrap items-center justify-end gap-2 text-xs">
                          <Badge tone={s.statut === 'validee' ? 'green' : s.statut === 'annulee' ? 'red' : 'neutral'}>{s.statut}</Badge>
                          <Badge tone={payTone as any}>{payLabel}</Badge>
                        </div>
                        <p className="text-xs text-slate-400">Encaissé : <span className="font-semibold text-emerald-300">{Math.round(paid).toLocaleString('fr-FR')} €</span> · Reste : <span className="font-semibold text-sky-300">{Math.round(reste).toLocaleString('fr-FR')} €</span></p>
                      </>
                    );
                  })()}
                </div>
              </div>
            ))}
            {!loading && sales.length === 0 && <EmptyState icon={CheckCircle2} title="Aucune vente" description="Les ventes validées apparaîtront ici." />}
          </div>
        </Card>
      </main>
    </div>
  );
}