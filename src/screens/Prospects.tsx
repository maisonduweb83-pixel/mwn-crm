import { useMemo, useState } from 'react';
import { Phone, Plus, Search, Trash2, UserPlus, Users } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { PROSPECT_STATUTS, PROSPECT_STATUT_LABELS, type Prospect, type ProspectStatut, type StatutVenteProspect } from '../types';
import { genId } from '../lib/storage';
import { geocodeAddress } from '../lib/geocode';
import { Badge, Button, Card, EmptyState, Modal, PageHeader, fieldClass } from '../components/ui';

const STATUT_TONE: Record<ProspectStatut, 'neutral' | 'blue' | 'gold' | 'green' | 'red' | 'amber'> = {
  nouveau: 'neutral',
  'a-contacter': 'amber',
  contacte: 'blue',
  qualifie: 'blue',
  'simulation-effectuee': 'blue',
  'a-rappeler': 'amber',
  'rendez-vous': 'blue',
  'devis-envoye': 'gold',
  negociation: 'gold',
  gagne: 'green',
  signe: 'green',
  perdu: 'red',
};

export default function Prospects() {
  const { prospects, createSimulation, saveProspect, updateProspect, deleteProspect, go } = useApp();
  const [nouveau, setNouveau] = useState(false);
  const [query, setQuery] = useState('');
  const [filtre, setFiltre] = useState<ProspectStatut | 'tous'>('tous');
  const [aSupprimer, setASupprimer] = useState<Prospect | null>(null);
  const [form, setForm] = useState({ nom: '', prenom: '', telephone: '', email: '', adresse: '', codePostal: '', commune: '' });
  const [erreur, setErreur] = useState<string | null>(null);

  const sorted = [...prospects].sort((a, b) => b.createdAt - a.createdAt);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sorted.filter((p) => {
      if (filtre !== 'tous' && p.statut !== filtre) return false;
      if (!q) return true;
      return `${p.prenom} ${p.nom} ${p.commune} ${p.telephone}`.toLowerCase().includes(q);
    });
  }, [sorted, query, filtre]);

  const actifs = prospects.filter((p) => p.statut !== 'signe' && p.statut !== 'gagne' && p.statut !== 'perdu').length;
  const signes = prospects.filter((p) => p.statut === 'signe' || p.statut === 'gagne').length;

  const fermer = () => {
    setNouveau(false);
    setForm({ nom: '', prenom: '', telephone: '', email: '', adresse: '', codePostal: '', commune: '' });
    setErreur(null);
  };

  const addProspect = () => {
    if (!form.nom.trim() && !form.prenom.trim()) {
      setErreur('Renseignez au moins un nom ou un prénom.');
      return;
    }
    const phoneNorm = form.telephone.replace(/\D/g, '');
    if (phoneNorm && prospects.some((p) => (p.telephone || '').replace(/\D/g, '') === phoneNorm)) {
      if (!confirm('Un prospect avec ce numéro existe déjà. Créer quand même ?')) return;
    }
    const fullAddr = [form.adresse.trim(), form.codePostal.trim(), form.commune.trim()].filter(Boolean).join(', ');
    const p: Prospect = {
      id: genId(),
      nom: form.nom.trim(),
      prenom: form.prenom.trim(),
      telephone: form.telephone.trim(),
      email: form.email.trim() || undefined,
      adresse: form.adresse.trim() || undefined,
      codePostal: form.codePostal.trim() || undefined,
      ville: form.commune.trim() || undefined,
      commune: form.commune.trim(),
      lat: null,
      lng: null,
      locationStatus: fullAddr ? 'pending' : 'unavailable',
      statut: 'nouveau',
      createdAt: Date.now(),
    };
    saveProspect(p);
    if (fullAddr) {
      void geocodeAddress(fullAddr).then((geo) => {
        if (geo) updateProspect(p.id, { lat: geo.lat, lng: geo.lng, locationStatus: 'ok' });
        else updateProspect(p.id, { locationStatus: 'unavailable' });
      });
    }
    fermer();
  };

  const lancerSimulation = (p: Prospect) => {
    const sim = createSimulation({
      prospectId: p.id,
      lat: p.lat,
      lng: p.lng,
      locationStatus: p.locationStatus,
      client: {
        nom: p.nom || '',
        prenom: p.prenom || '',
        telephone: p.telephone || '',
        email: p.email || undefined,
        adresse: p.adresse || '',
        codePostal: p.codePostal || '',
        ville: p.ville || p.commune || '',
      },
    });
    updateProspect(p.id, { simulationId: sim.id });
    go({ name: 'wizard', simId: sim.id });
  };

  return (
    <div className="min-h-full pb-16">
      <PageHeader
        eyebrow="CRM commercial"
        title="Mes prospects"
        subtitle="Suivez vos contacts, qualifiez votre pipeline et lancez une simulation en un clic."
        icon={Users}
        actions={
          <>
            <Badge tone="blue">{actifs} actif{actifs > 1 ? 's' : ''}</Badge>
            <Badge tone="green">{signes} signé{signes > 1 ? 's' : ''}</Badge>
            <Button icon={UserPlus} onClick={() => setNouveau(true)}>Nouveau prospect</Button>
          </>
        }
      />

      <main className="mx-auto max-w-3xl px-5 pt-6">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un prospect…"
              className={`${fieldClass} pl-10`}
              aria-label="Rechercher un prospect"
            />
          </div>
          <select
            value={filtre}
            onChange={(e) => setFiltre(e.target.value as ProspectStatut | 'tous')}
            className={`${fieldClass} sm:w-56`}
            aria-label="Filtrer par statut"
          >
            <option value="tous">Tous les statuts</option>
            {PROSPECT_STATUTS.map((s) => (
              <option key={s} value={s}>{PROSPECT_STATUT_LABELS[s]}</option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={Users}
              title={prospects.length === 0 ? 'Aucun prospect' : 'Aucun résultat'}
              description={
                prospects.length === 0
                  ? 'Ajoutez votre premier contact pour démarrer votre pipeline commercial.'
                  : 'Aucun prospect ne correspond à votre recherche ou à ce filtre.'
              }
              action={
                prospects.length === 0 ? (
                  <Button icon={Plus} onClick={() => setNouveau(true)}>Ajouter un prospect</Button>
                ) : (
                  <Button variant="secondary" onClick={() => { setQuery(''); setFiltre('tous'); }}>Réinitialiser les filtres</Button>
                )
              }
            />
          </div>
        ) : (
          <div className="mdwn-stagger mt-4 flex flex-col gap-3">
            {filtered.map((p) => (
              <Card key={p.id} hover className="p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-lg font-bold text-white">{p.prenom} {p.nom}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-400">
                      {p.telephone && (
                        <a href={`tel:${p.telephone.replace(/\s/g, '')}`} className="inline-flex items-center gap-1.5 transition hover:text-[#7DD3FC]">
                          <Phone className="h-3.5 w-3.5" aria-hidden /> {p.telephone}
                        </a>
                      )}
                      {p.commune && <span>{p.commune}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={STATUT_TONE[p.statut]}>{PROSPECT_STATUT_LABELS[p.statut]}</Badge>
                    <select
                      value={p.statut}
                      onChange={(e) => updateProspect(p.id, { statut: e.target.value as ProspectStatut })}
                      className="mdwn-input max-w-[11rem] px-3 py-2 text-xs"
                      aria-label={`Statut de ${p.prenom} ${p.nom}`}
                    >
                      {PROSPECT_STATUTS.map((s) => (
                        <option key={s} value={s}>{PROSPECT_STATUT_LABELS[s]}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.02] p-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Suivi vente (après bon pour accord)</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {([
                      ['acceptee','Accepté','bg-emerald-500/15 text-emerald-300 border-emerald-500/30'],
                      ['refusee','Refusé','bg-red-500/15 text-red-300 border-red-500/30'],
                      ['en-attente','En attente','bg-sky-500/15 text-sky-300 border-sky-500/30'],
                      ['a-recontacter','À recontacter','bg-sky-500/15 text-sky-300 border-sky-500/30'],
                    ] as const).map(([val,label,cls]) => (
                      <button key={val} type="button" onClick={() => {
                        const patch: Partial<Prospect> = { statutVente: val as StatutVenteProspect };
                        if (val === 'acceptee') patch.statut = 'gagne';
                        if (val === 'refusee') patch.statut = 'perdu';
                        if (val === 'a-recontacter') patch.statut = 'a-rappeler';
                        if (val !== 'a-recontacter') patch.dateRappelVente = undefined;
                        updateProspect(p.id, patch);
                      }} className={`rounded-lg border px-3 py-2 text-xs font-bold transition ${p.statutVente===val ? cls : 'border-white/10 bg-white/[0.03] text-slate-300 hover:text-white'}`}>
                        {label}
                      </button>
                    ))}
                  </div>
                  {p.statutVente === 'a-recontacter' && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <label className="text-[11px] text-slate-400">Date de rappel :</label>
                      <input type="date" value={p.dateRappelVente ?? ''} onChange={(e) => updateProspect(p.id, { dateRappelVente: e.target.value || undefined })} className="mdwn-input px-3 py-1.5 text-xs w-auto" aria-label="Date de rappel" />
                      {p.dateRappelVente && <span className="text-[11px] text-sky-300">Rappel prévu le {new Date(p.dateRappelVente).toLocaleDateString('fr-FR')}</span>}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Button icon={Plus} onClick={() => lancerSimulation(p)} className="flex-1">
                    Nouvelle simulation
                  </Button>
                  <Button
                    variant="secondary"
                    icon={Trash2}
                    onClick={() => setASupprimer(p)}
                    aria-label={`Supprimer ${p.prenom} ${p.nom}`}
                  >
                    Supprimer
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}

        <p className="mt-5 text-center text-xs text-slate-500">
          {filtered.length} contact{filtered.length > 1 ? 's' : ''} affiché{filtered.length > 1 ? 's' : ''} · Synchronisé avec votre organisation.
        </p>
      </main>

      <Modal
        open={nouveau}
        onClose={fermer}
        title="Nouveau prospect"
        description="Renseignez les informations essentielles. Vous pourrez compléter le dossier dans la simulation."
        footer={
          <>
            <Button variant="secondary" onClick={fermer}>Annuler</Button>
            <Button icon={UserPlus} onClick={addProspect}>Enregistrer le prospect</Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-300">Prénom</span>
              <input value={form.prenom} onChange={(e) => setForm({ ...form, prenom: e.target.value })} placeholder="Antoine" className={fieldClass} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-300">Nom</span>
              <input value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} placeholder="Dupont" className={fieldClass} />
            </label>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-300">Téléphone</span>
            <input value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} placeholder="06 12 34 56 78" className={fieldClass} inputMode="tel" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-300">Email (optionnel)</span>
            <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="client@mail.com" className={fieldClass} type="email" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-slate-300">Adresse (optionnel)</span>
            <input value={form.adresse} onChange={(e) => setForm({ ...form, adresse: e.target.value })} placeholder="12 rue des Lilas" className={fieldClass} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-300">Code postal</span>
              <input value={form.codePostal} onChange={(e) => setForm({ ...form, codePostal: e.target.value })} placeholder="83000" className={fieldClass} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-slate-300">Commune / Ville</span>
              <input value={form.commune} onChange={(e) => setForm({ ...form, commune: e.target.value })} placeholder="Toulon" className={fieldClass} />
            </label>
          </div>
          {erreur && <p className="rounded-lg border border-red-400/20 bg-red-500/10 p-2.5 text-xs font-semibold text-red-300">{erreur}</p>}
        </div>
      </Modal>

      <Modal
        open={Boolean(aSupprimer)}
        onClose={() => setASupprimer(null)}
        title="Supprimer ce prospect ?"
        description={aSupprimer ? `${aSupprimer.prenom} ${aSupprimer.nom} sera définitivement retiré de votre CRM local.` : undefined}
        tone="danger"
        footer={
          <>
            <Button variant="secondary" onClick={() => setASupprimer(null)}>Annuler</Button>
            <Button
              variant="danger"
              icon={Trash2}
              onClick={() => {
                if (aSupprimer) deleteProspect(aSupprimer.id);
                setASupprimer(null);
              }}
            >
              Supprimer définitivement
            </Button>
          </>
        }
      />
    </div>
  );
}
