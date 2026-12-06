import { ArrowRight, Mail } from 'lucide-react';
import { CONTACT_EMAIL, SEAT_PRICE, formatEur } from './constants';
import { MagneticButton } from './ui';

export default function FinalCTA({ seats, onSignup }: { seats: number; onSignup: () => void }) {
  const total = seats * SEAT_PRICE;
  const contactHref = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Demande — Maison du Web Numérique')}`;
  return (
    <section className="relative overflow-hidden border-t border-white/[0.06] py-16 sm:py-20">
      <div aria-hidden className="pointer-events-none absolute inset-0"><div className="absolute bottom-0 left-1/2 h-80 w-[760px] -translate-x-1/2 rounded-full bg-[#008CFF]/15 blur-[140px]" /><div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,229,255,0.05),transparent_60%)]" /></div>
      <div className="relative mx-auto max-w-5xl px-5 sm:px-8">
        <div data-reveal className="rounded-[32px] border border-white/[0.08] bg-[#0A1020]/80 p-8 text-center backdrop-blur-xl sm:p-12">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#7DD3FC]">Prêt à démarrer</p>
          <h2 className="mt-3 text-balance text-3xl font-black tracking-[-0.03em] text-white sm:text-5xl">Votre activité commerciale. Tous vos outils. Une seule plateforme.</h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-400 sm:text-base">Porte-à-porte, B2B, B2C, terrain ou rendez-vous client : prospectez, simulez, vendez et pilotez depuis un même environnement.</p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <MagneticButton onClick={onSignup} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#008CFF] to-[#00E5FF] px-6 py-4 text-sm font-bold text-[#031018] shadow-[0_14px_40px_-12px_rgba(0,229,255,0.55)] hover:brightness-110">
              Démarrer mon abonnement — {formatEur(total)}/mois <ArrowRight className="h-4 w-4" aria-hidden />
            </MagneticButton>
            <a href={contactHref} className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.03] px-6 py-4 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/[0.06]"><Mail className="h-4 w-4" aria-hidden /> Nous contacter</a>
          </div>
          <p className="mt-4 text-xs text-slate-500">69 € HT / siège / mois · Offre complète · Sans palier fixe.</p>
        </div>
      </div>
    </section>
  );
}
