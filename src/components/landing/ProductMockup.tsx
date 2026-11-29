import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, FileText, Flame, Info, Loader2, Sun, WifiOff } from 'lucide-react';

type TabKey = 'pv' | 'pac';

interface MockupData {
  label: string;
  icon: typeof Sun;
  rows: Array<{ k: string; v: string }>;
  savings: string;
  bars: number[];
  hypothesis: string;
}

const DATA: Record<TabKey, MockupData> = {
  pv: {
    label: 'Photovoltaïque',
    icon: Sun,
    rows: [
      { k: 'Puissance installée', v: '3 kWc' },
      { k: 'Production annuelle', v: '3 650 kWh' },
      { k: 'Autoconsommation', v: '62 %' },
    ],
    savings: '≈ 720 € / an',
    bars: [34, 48, 42, 64, 56, 78, 70],
    hypothesis: 'Hypothèses : 1 450 kWh/kWc/an · prix du kWh 0,22 € · autoconsommation 62 %.',
  },
  pac: {
    label: 'Pompe à chaleur',
    icon: Flame,
    rows: [
      { k: 'Puissance', v: '9 kW' },
      { k: 'Besoin de chauffage', v: '9 200 kWh' },
      { k: 'SCOP saisonnier', v: '3,8' },
    ],
    savings: '≈ 980 € / an',
    bars: [74, 66, 57, 49, 42, 35, 28],
    hypothesis: 'Hypothèses : SCOP 3,8 · besoin 9 200 kWh/an · prix du kWh 0,22 € · rendement chaudière 0,85.',
  },
};

export default function ProductMockup() {
  const [tab, setTab] = useState<TabKey>('pv');
  const [pdf, setPdf] = useState<'idle' | 'loading' | 'done'>('idle');
  const reduce = useReducedMotion();
  const timers = useRef<number[]>([]);
  const data = DATA[tab];
  const Icon = data.icon;

  useEffect(() => {
    return () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current = [];
    };
  }, []);

  const exportPdf = () => {
    if (pdf !== 'idle') return;
    setPdf('loading');
    timers.current.push(window.setTimeout(() => setPdf('done'), 900));
    timers.current.push(window.setTimeout(() => setPdf('idle'), 3400));
  };

  return (
    <div className="relative">
      <div
        aria-hidden
        className="absolute -inset-8 rounded-[40px] bg-[radial-gradient(60%_60%_at_60%_20%,rgba(37,99,235,0.28),transparent_70%)] blur-2xl"
      />

      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0D1119]/95 shadow-[0_30px_90px_-24px_rgba(37,99,235,0.45)] backdrop-blur">
        {/* Barre de fenêtre */}
        <div className="flex items-center gap-2 border-b border-white/[0.07] bg-white/[0.02] px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-[#F87171]/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#34D399]/70" />
          <p className="ml-2 truncate text-[11px] font-medium tracking-wide text-slate-500">
            Aperçu produit · Simulateur énergétique
          </p>
          <span className="ml-auto shrink-0 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2 py-0.5 text-[10px] font-semibold text-[#F0D98A]">
            Démo
          </span>
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Simulation en cours</p>
              <p className="mt-0.5 text-sm font-semibold text-white">Villa Martin — Toulon</p>
            </div>
            <span className="rounded-full border border-amber-300/25 bg-amber-300/[0.08] px-2 py-1 text-[10px] font-semibold text-amber-200">
              Données d’exemple
            </span>
          </div>

          {/* Onglets */}
          <div className="mt-4 flex gap-1 rounded-xl border border-white/[0.07] bg-black/20 p-1">
            {(Object.keys(DATA) as TabKey[]).map((key) => {
              const TabIcon = DATA[key].icon;
              const active = key === tab;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  aria-pressed={active}
                  className={`relative flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-[11px] font-semibold transition-colors sm:text-xs ${
                    active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mockup-tab"
                      transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-lg border border-white/10 bg-white/[0.07]"
                    />
                  )}
                  <TabIcon className="relative h-3.5 w-3.5" aria-hidden />
                  <span className="relative">{DATA[key].label}</span>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 1 } : { opacity: 0, y: -8 }}
              transition={{ duration: reduce ? 0 : 0.25, ease: 'easeOut' }}
              className="mt-4 min-h-[236px]"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1.15fr_0.85fr]">
                <div className="space-y-2">
                  {data.rows.map((row) => (
                    <div
                      key={row.k}
                      className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5"
                    >
                      <span className="text-[11px] text-slate-400">{row.k}</span>
                      <span className="text-sm font-bold tabular-nums text-white">{row.v}</span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Production</p>
                  <div className="mt-2 flex h-20 items-end gap-1.5" aria-hidden>
                    {data.bars.map((value, index) => (
                      <motion.span
                        key={index}
                        initial={reduce ? false : { height: 0, opacity: 0.4 }}
                        animate={{ height: `${value}%`, opacity: 1 }}
                        transition={{ duration: reduce ? 0 : 0.55, delay: reduce ? 0 : index * 0.045, ease: 'easeOut' }}
                        className="w-full rounded-t-[3px] bg-gradient-to-t from-[#2563EB] to-[#38BDF8]"
                      />
                    ))}
                  </div>
                  <p className="mt-2 text-[10px] text-slate-500">kWh / mois</p>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-[#D4AF37]/25 bg-[#D4AF37]/[0.07] px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-[#F0D98A]" aria-hidden />
                  <span className="text-[11px] font-medium text-slate-300">Économie estimée</span>
                </div>
                <span className="text-base font-extrabold tabular-nums text-[#F0D98A]">{data.savings}</span>
              </div>

              <p className="mt-2.5 flex items-start gap-1.5 text-[10px] leading-relaxed text-slate-500">
                <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                {data.hypothesis}
              </p>
            </motion.div>
          </AnimatePresence>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3">
            <button
              type="button"
              onClick={exportPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#F59E0B] to-[#D4AF37] px-3 py-2 text-[11px] font-bold text-[#0A0B0F] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B]/60"
            >
              {pdf === 'loading' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
              ) : pdf === 'done' ? (
                <Check className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <FileText className="h-3.5 w-3.5" aria-hidden />
              )}
              {pdf === 'loading' ? 'Génération…' : pdf === 'done' ? 'PDF prêt (aperçu)' : 'Exporter le PDF'}
            </button>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-emerald-300/90">
              <WifiOff className="h-3 w-3" aria-hidden />
              Hors ligne · synchronisé
            </span>
          </div>
          <p className="sr-only" role="status" aria-live="polite">
            {pdf === 'done' ? 'Aperçu de PDF généré. L’export réel se fait dans l’application.' : ''}
          </p>
        </div>
      </div>

      {/* Pastille flottante */}
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduce ? 0 : 0.5, delay: reduce ? 0 : 0.8, ease: 'easeOut' }}
        className="absolute -bottom-4 left-4 hidden items-center gap-2 rounded-xl border border-white/10 bg-[#111520]/95 px-3 py-2 shadow-xl backdrop-blur sm:flex"
      >
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
        </span>
        <span className="text-[10px] font-semibold text-slate-300">Fiche terrain synchronisée</span>
      </motion.div>
    </div>
  );
}
