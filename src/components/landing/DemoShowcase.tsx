import { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { ArrowRight, BarChart3, Calendar, CheckCircle2, FileText, LayoutDashboard, Users } from 'lucide-react';
import { SectionHeading, SpotlightCard } from './ui';
import ProductMockup from './ProductMockup';

const PARCOURS = [
  { t: 'Rencontre prospect', d: 'Le commercial identifie un besoin sur le terrain ou en rendez-vous.' },
  { t: 'Création fiche client', d: 'Les coordonnées et le contexte sont enregistrés dans le CRM.' },
  { t: 'Simulation en direct', d: 'Le commercial renseigne les paramètres et obtient un résultat immédiat.' },
  { t: 'Présentation offre', d: 'La proposition est présentée clairement, avec options et estimations.' },
  { t: 'Devis / proposition', d: 'Un devis ou une proposition commerciale est généré.' },
  { t: 'Suivi & signature', d: 'Le dossier est suivi jusqu’à la vente, avec historique et relances.' },
];

const APERCU = [
  { icon: LayoutDashboard, label: 'Tableau de bord', value: 'Vue synthétique activité & CA' },
  { icon: Users, label: 'CRM & prospects', value: '120 prospects suivis (démo)' },
  { icon: Calendar, label: 'Rendez-vous', value: '8 RDV planifiés cette semaine' },
  { icon: FileText, label: 'Devis & propositions', value: '32 devis en cours (démo)' },
  { icon: BarChart3, label: 'Performance équipes', value: 'Objectif: 73% atteint (démo)' },
  { icon: CheckCircle2, label: 'Ventes & encaissements', value: '18 ventes signées (démo)' },
];

export default function DemoShowcase() {
  const [step, setStep] = useState(0);
  const [tab, setTab] = useState<'apercu' | 'parcours'>('apercu');
  const reduce = useReducedMotion();

  return (
    <section id="demo" className="scroll-mt-24 border-t border-white/[0.06] py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="Mode démo"
          title="Découvrez la plateforme en action"
          subtitle="Aperçu produit, simulateur interactif et parcours commercial : testez l’expérience sans créer de compte. Toutes les données affichées ici sont fictives."
        />

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => setTab('apercu')} className={`rounded-full px-4 py-2 text-sm font-semibold border ${tab === 'apercu' ? 'border-[#00E5FF]/30 bg-[#00E5FF]/10 text-[#7DD3FC]' : 'border-white/10 text-slate-300'}`}>Aperçu produit</button>
          <a href="#simulation" onClick={(e) => { e.preventDefault(); document.getElementById('simulation')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); }} className="rounded-full border border-white/10 px-4 py-2 text-sm font-semibold text-slate-300 hover:bg-white/[0.04]">Simulateur interactif</a>
          <button type="button" onClick={() => setTab('parcours')} className={`rounded-full px-4 py-2 text-sm font-semibold border ${tab === 'parcours' ? 'border-[#00E5FF]/30 bg-[#00E5FF]/10 text-[#7DD3FC]' : 'border-white/10 text-slate-300'}`}>Parcours commercial</button>
        </div>

        <div className="mt-8">
          <AnimatePresence mode="wait">
            {tab === 'apercu' ? (
              <motion.div key="apercu" initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? { opacity: 1 } : { opacity: 0, y: -10 }} className="grid gap-6 lg:grid-cols-[1fr_1fr]">
                <div className="grid gap-3 sm:grid-cols-2">
                  {APERCU.map((a) => {
                    const I = a.icon;
                    return (
                      <div key={a.label} className="rounded-2xl border border-white/[0.08] bg-[#0A1020]/70 p-4">
                        <div className="flex items-center gap-2 text-[#7DD3FC]"><I className="h-4 w-4" /><span className="text-sm font-semibold text-white">{a.label}</span></div>
                        <p className="mt-2 text-xs text-slate-400">{a.value}</p>
                      </div>
                    );
                  })}
                </div>
                <div className="rounded-[28px] border border-white/[0.08] bg-[#0A1020]/50 p-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Aperçu interface (démo)</p>
                  <ProductMockup />
                </div>
              </motion.div>
            ) : (
              <motion.div key="parcours" initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? { opacity: 1 } : { opacity: 0, y: -10 }} className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
                <div className="space-y-2">
                  {PARCOURS.map((p, i) => (
                    <button key={p.t} type="button" onClick={() => setStep(i)} className={`w-full rounded-xl border p-3 text-left transition ${i === step ? 'border-[#00E5FF]/30 bg-[#00E5FF]/[0.06]' : 'border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.04]'}`}>
                      <div className="flex items-center gap-3">
                        <span className={`grid h-7 w-7 place-items-center rounded-full text-xs font-bold ${i <= step ? 'bg-[#00E5FF]/20 text-[#7DD3FC]' : 'bg-white/[0.06] text-slate-400'}`}>{i + 1}</span>
                        <span className="text-sm font-semibold text-white">{p.t}</span>
                      </div>
                    </button>
                  ))}
                </div>
                <SpotlightCard className="rounded-[28px] border border-white/[0.08] bg-[#0A1020]/80 p-6">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#7DD3FC]">Démonstration parcours commercial</p>
                  <h3 className="mt-2 text-xl font-black text-white">{PARCOURS[step].t}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-300">{PARCOURS[step].d}</p>
                  <div className="mt-5 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 text-sm text-slate-300">
                    <p><span className="text-slate-500">Exemple fictif :</span> Client Martin — besoin identifié, simulation réalisée, proposition envoyée, suivi commercial en cours.</p>
                  </div>
                  <div className="mt-5 flex gap-3">
                    <button type="button" onClick={() => setStep((s) => Math.max(0, s - 1))} className="rounded-xl border border-white/15 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40" disabled={step === 0}>Précédent</button>
                    <button type="button" onClick={() => setStep((s) => Math.min(PARCOURS.length - 1, s + 1))} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#008CFF] to-[#00E5FF] px-4 py-2 text-sm font-bold text-[#031018] disabled:opacity-40" disabled={step === PARCOURS.length - 1}>Étape suivante <ArrowRight className="h-4 w-4" /></button>
                  </div>
                </SpotlightCard>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="mt-8 text-center">
          <a href="#/signup" onClick={(e) => { e.preventDefault(); sessionStorage.setItem('mdwn.signup.seats', '10'); sessionStorage.setItem('mdwn.signup.total', '690'); window.location.hash = '#/signup'; }} className="inline-flex items-center gap-2 rounded-xl border border-[#00E5FF]/25 bg-[#00E5FF]/[0.06] px-5 py-3 text-sm font-semibold text-[#7DD3FC] hover:bg-[#00E5FF]/[0.1]">
            Essayer la démo interactive / Créer un compte <ArrowRight className="h-4 w-4" />
          </a>
          <p className="mt-2 text-xs text-slate-500">Aucun compte requis pour explorer la démo publique sur cette page.</p>
        </div>
      </div>
    </section>
  );
}
