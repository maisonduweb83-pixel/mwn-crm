import { useState } from 'react';
import { ChevronRight, Download, FileText, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { SOLUTION_LABEL, type Simulation, type SimulationStatut } from '../types';
import { genererPropositionPDF } from '../lib/pdf';
import { Badge, Button, Card, EmptyState, PageHeader, fieldClass } from '../components/ui';

const STATUT_TONE: Record<SimulationStatut, 'amber' | 'blue' | 'green'> = {
  'en-cours': 'amber',
  'enregistrée': 'blue',
  'proposition-envoyee': 'green',
};

const STATUT_LABEL: Record<SimulationStatut, string> = {
  'en-cours': 'En cours',
  'enregistrée': 'Enregistrée',
  'proposition-envoyee': 'Proposition envoyée',
};

export function SimulationBadge({ statut }: { statut: SimulationStatut }) {
  return <Badge tone={STATUT_TONE[statut]}>{STATUT_LABEL[statut]}</Badge>;
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export default function Simulations() {
  const { simulations, go, deleteSimulation, createSimulation } = useApp();
  const [query, setQuery] = useState('');
  const [aSupprimer, setASupprimer] = useState<Simulation | null>(null);

  const sorted = [...simulations].sort((a, b) => b.updatedAt - a.updatedAt);
  const filtered = sorted.filter((s) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const client = `${s.client.prenom} ${s.client.nom} ${s.client.ville} ${s.client.codePostal}`.toLowerCase();
    return client.includes(q);
  });

  const resume = (s: Simulation) => go({ name: 'wizard', simId: s.id });

  const nouvelle = () => {
    const sim = createSimulation();
    go({ name: 'wizard', simId: sim.id });
  };

  return (
    <div className="min-h-full pb-16">
      <PageHeader
        eyebrow="Dossiers clients"
        title="Mes simulations"
        subtitle="Retrouvez vos dossiers, reprenez une simulation et exportez vos propositions."
        icon={FileText}
        actions={<Button icon={Plus} onClick={nouvelle}>Nouvelle simulation</Button>}
      />

      <main className="mx-auto max-w-3xl px-5 pt-6">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un client, une ville…"
            className={`${fieldClass} pl-10`}
            aria-label="Rechercher une simulation"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={FileText}
              title={simulations.length === 0 ? 'Aucune simulation' : 'Aucun résultat'}
              description={
                simulations.length === 0
                  ? 'Créez votre première simulation client pour démarrer un dossier.'
                  : 'Aucune simulation ne correspond à votre recherche.'
              }
              action={
                simulations.length === 0 ? (
                  <Button icon={Plus} onClick={nouvelle}>Créer ma première simulation</Button>
                ) : (
                  <Button variant="secondary" onClick={() => setQuery('')}>Effacer la recherche</Button>
                )
              }
            />
          </div>
        ) : (
          <div className="mdwn-stagger mt-4 flex flex-col gap-3">
            {filtered.map((s) => (
              <Card key={s.id} hover className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-lg font-bold text-white">
                      {s.client.prenom} {s.client.nom}
                    </p>
                    <p className="mt-0.5 truncate text-sm text-slate-400">
                      {s.client.ville || 'Ville non renseignée'} · {s.client.codePostal || '—'}
                    </p>
                  </div>
                  <SimulationBadge statut={s.statut} />
                </div>

                {s.solutions.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {s.solutions.map((sol) => (
                      <span key={sol} className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-1 text-[10px] font-semibold text-slate-300">
                        {SOLUTION_LABEL[sol]}
                      </span>
                    ))}
                  </div>
                )}

                <p className="mt-3 text-xs text-slate-500">Mis à jour le {formatDate(s.updatedAt)}</p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Button iconRight={ChevronRight} onClick={() => resume(s)} className="flex-1">
                    Reprendre
                  </Button>
                  <Button
                    variant="secondary"
                    icon={Download}
                    onClick={() => genererPropositionPDF(s)}
                    disabled={!s.resultats || s.resultats.length === 0}
                    title={!s.resultats || s.resultats.length === 0 ? 'Lancez la simulation pour générer le PDF' : 'Exporter la proposition PDF'}
                  >
                    PDF
                  </Button>
                  <Button variant="danger" icon={Trash2} onClick={() => setASupprimer(s)}>
                    Supprimer
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}

        <p className="mt-5 text-center text-xs text-slate-500">
          {filtered.length} dossier{filtered.length > 1 ? 's' : ''} affiché{filtered.length > 1 ? 's' : ''} · Les PDF sont générés localement, sans envoi de données.
        </p>
      </main>

      {aSupprimer && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-5 backdrop-blur-sm">
          <Card className="w-full max-w-md p-6">
            <p className="text-lg font-black text-white">Supprimer ce dossier ?</p>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              La simulation de {aSupprimer.client.prenom} {aSupprimer.client.nom} sera définitivement supprimée de cet appareil.
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={() => setASupprimer(null)}>Annuler</Button>
              <Button
                variant="danger"
                icon={Trash2}
                onClick={() => {
                  deleteSimulation(aSupprimer.id);
                  setASupprimer(null);
                }}
              >
                Supprimer définitivement
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
