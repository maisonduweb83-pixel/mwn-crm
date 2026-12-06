import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, CreditCard, Minus, Plus, ShieldCheck, XCircle } from 'lucide-react';
import { useAuth } from '../../state/AuthContext';
import {
  SEAT_MAX,
  SEAT_MIN,
  SEAT_PRICE_MONTHLY_EUR,
  clampSeats,
  computeAnnualIndicative,
  computeMonthlyTotal,
  creerSessionPaiement,
  fetchAbonnement,
  getAbonnement,
  type StatutAbonnement,
} from '../../lib/billing';
import { Badge, Button, Card, Modal } from '../../components/ui';
import { toUserFacingMessage } from '../../lib/userErrors';

const STATUT_CONFIG: Record<StatutAbonnement, { label: string; tone: 'green' | 'blue' | 'red' | 'amber' | 'neutral' }> = {
  actif: { label: 'Actif', tone: 'green' },
  essai: { label: 'Essai', tone: 'blue' },
  suspendu: { label: 'Suspendu', tone: 'amber' },
  annule: { label: 'Annulé', tone: 'red' },
};

function formatEur(n: number): string {
  return n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
}

export default function BillingManager() {
  const { user } = useAuth();
  const [abo, setAbo] = useState(getAbonnement());
  const [seats, setSeats] = useState(() => clampSeats(getAbonnement().seats || 1));
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  useEffect(() => {
    void (async () => {
      const a = await fetchAbonnement();
      setAbo(a);
      setSeats(clampSeats(a.seats || 1));
    })();
  }, []);

  const statut = STATUT_CONFIG[abo.statut] ?? STATUT_CONFIG.essai;
  const peutResilier = abo.statut === 'actif' || abo.statut === 'essai';
  const monthly = computeMonthlyTotal(seats);
  const annual = computeAnnualIndicative(seats);

  const choisir = async () => {
    setFeedback(null);
    setLoading(true);
    try {
      const { mode } = await creerSessionPaiement(seats, { companyId: user?.companyId ?? user?.societeId, email: user?.email });
      if (mode === 'paddle-link' || mode === 'paddle-overlay') {
        return;
      }
      setFeedback({
        type: 'err',
        msg: 'Le paiement en ligne n’est pas encore activé. Vous pouvez gérer les places ici ; le paiement sera disponible dès activation du service.',
      });
    } catch (e) {
      setFeedback({ type: 'err', msg: toUserFacingMessage(e, 'Le paiement n’a pas pu être traité. Réessayez.') });
    } finally {
      setLoading(false);
    }
  };

  const confirmerResiliation = () => {
    setConfirmOpen(false);
    setFeedback({ type: 'err', msg: 'La résiliation en ligne n’est pas disponible depuis cet écran. Aucun changement n’a été effectué.' });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-lg font-black tracking-tight text-white">Facturation & abonnement</p>
          <p className="mt-1 text-sm text-slate-400">Modèle unifié : 69 € / siège / mois. Ajustez le nombre de sièges et consultez le statut de votre abonnement.</p>
        </div>
        <Badge tone={statut.tone}>{statut.label}</Badge>
      </div>

      {feedback && (
        <div
          className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-400/20 bg-emerald-500/10 text-emerald-200'
              : 'border-red-400/20 bg-red-500/10 text-red-200'
          }`}
        >
          {feedback.type === 'ok' ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
          <p>{feedback.msg}</p>
        </div>
      )}

      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#7DD3FC]">Abonnement actuel</p>
            <p className="mt-2 text-2xl font-black tracking-tight text-white">
              {abo.statut === 'annule' ? 'Aucun abonnement actif' : `${abo.seats} siège${abo.seats > 1 ? 's' : ''}`}
            </p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-400">
              <span>Statut : <span className="font-semibold text-slate-200">{statut.label}</span></span>
              <span>Tarif : <span className="font-semibold text-slate-200">{SEAT_PRICE_MONTHLY_EUR} € / siège / mois</span></span>
              <span>Montant : <span className="font-semibold text-slate-200">{formatEur(abo.montantMensuel)} / mois</span></span>
              <span>Prochaine facturation : <span className="font-semibold text-slate-200">{new Date(abo.prochaineFacturation).toLocaleDateString('fr-FR')}</span></span>
            </div>
          </div>
          <div className="flex shrink-0 flex-col gap-2">
            {peutResilier ? (
              <Button variant="danger" icon={XCircle} onClick={() => setConfirmOpen(true)}>
                Résilier / Arrêter l’abonnement
              </Button>
            ) : (
              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-slate-400">
                Abonnement déjà résilié.
              </div>
            )}
          </div>
        </div>
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 text-xs leading-relaxed text-slate-500">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]" aria-hidden />
          <p>La résiliation en ligne n’est pas encore disponible. Vos données commerciales restent conservées.</p>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#7DD3FC]">Configurer les sièges</p>
        <h3 className="mt-2 text-xl font-black text-white">Tarification dynamique par siège</h3>
        <p className="mt-1 text-sm text-slate-400">Même offre complète pour tous. Pas de palier fixe, pas de remise inventée.</p>

        <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_auto]">
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
            <label htmlFor="billing-seats" className="block text-xs font-bold uppercase tracking-wider text-slate-500">Nombre de sièges</label>
            <div className="mt-3 flex items-center gap-3">
              <button type="button" onClick={() => setSeats((s) => clampSeats(s - 1))} className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-white hover:bg-white/[0.07]" aria-label="Diminuer">
                <Minus className="h-4 w-4" />
              </button>
              <input
                id="billing-seats"
                type="number"
                min={SEAT_MIN}
                max={SEAT_MAX}
                value={seats}
                onChange={(e) => setSeats(clampSeats(Number(e.target.value)))}
                className="w-28 rounded-xl border border-white/10 bg-[#050811] px-3 py-2.5 text-center text-lg font-black tabular-nums text-white focus:border-[#00E5FF]/60 focus:outline-none focus:ring-2 focus:ring-[#00E5FF]/20"
              />
              <button type="button" onClick={() => setSeats((s) => clampSeats(s + 1))} className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-white hover:bg-white/[0.07]" aria-label="Augmenter">
                <Plus className="h-4 w-4" />
              </button>
              <input
                type="range"
                min={SEAT_MIN}
                max={SEAT_MAX}
                value={seats}
                onChange={(e) => setSeats(clampSeats(Number(e.target.value)))}
                className="ml-2 hidden h-2 flex-1 cursor-pointer appearance-none rounded-full bg-white/10 accent-[#00E5FF] sm:block"
                aria-label="Curseur nombre de sièges"
              />
            </div>
            <p className="mt-2 text-xs text-slate-500">Minimum {SEAT_MIN} · Maximum {SEAT_MAX} · nombres entiers uniquement.</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1 lg:w-64">
            <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total mensuel</p>
              <p className="mt-1 text-2xl font-black text-[#7DD3FC]">{formatEur(monthly)}</p>
              <p className="text-xs text-slate-400">{seats} × {SEAT_PRICE_MONTHLY_EUR} €</p>
            </div>
            <div className="rounded-2xl border border-[#008CFF]/20 bg-[#008CFF]/[0.08] p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Annuel indicatif</p>
              <p className="mt-1 text-2xl font-black text-white">{formatEur(annual)}</p>
              <p className="text-xs text-slate-400">12 mois</p>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <Button variant="primary" icon={CreditCard} onClick={choisir} disabled={loading}>
            {loading ? 'Redirection…' : `Activer / mettre à jour ${seats} siège${seats > 1 ? 's' : ''} — ${formatEur(monthly)}/mois`}
          </Button>
        </div>

        <div className="mt-5 grid gap-2 text-sm text-slate-300 sm:grid-cols-2">
          {[
            'Simulations énergétiques illimitées',
            'CRM complet prospects / rendez-vous / devis / ventes',
            'Gestion commerciaux, zones, catalogue, tarifs, aides, marges',
            'Statistiques individuelles et globales',
            'Mode terrain hors ligne + export PDF',
            'Support e-mail et paramétrage entreprise',
          ].map((f) => (
            <div key={f} className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]" aria-hidden />
              <span>{f}</span>
            </div>
          ))}
        </div>
      </Card>

      <p className="text-xs text-slate-500">
        Le paiement en ligne sera disponible dès son activation. En attendant, vous pouvez gérer vos places et votre abonnement depuis cet écran.
      </p>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Résiliation en ligne indisponible"
        description="La résiliation en ligne n’est pas encore disponible depuis cet écran. Aucune modification ne sera apportée à votre abonnement."
        tone="danger"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>Conserver l’abonnement</Button>
            <Button variant="danger" icon={XCircle} onClick={confirmerResiliation}>J’ai compris</Button>
          </>
        }
      >
        <div className="rounded-xl border border-red-400/15 bg-red-500/[0.07] p-4 text-sm text-slate-300">
          <p><span className="font-semibold text-white">Sièges :</span> {abo.seats}</p>
          <p className="mt-1"><span className="font-semibold text-white">Statut actuel :</span> {statut.label}</p>
          <p className="mt-1"><span className="font-semibold text-white">Montant :</span> {formatEur(abo.montantMensuel)} / mois</p>
        </div>
      </Modal>
    </div>
  );
}
