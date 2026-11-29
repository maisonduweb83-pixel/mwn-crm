import { useState } from 'react';
import { getConsentement, enregistrerConsentement } from '../lib/rgpd';

export default function ConsentBanner() {
  const [show, setShow] = useState(!getConsentement());

  if (!show) return null;

  const acceptAll = () => {
    enregistrerConsentement({ cookies: true, analytics: true, marketing: true });
    setShow(false);
  };
  const acceptEssential = () => {
    enregistrerConsentement({ cookies: true, analytics: false, marketing: false });
    setShow(false);
  };

  return (
    <div
      role="dialog"
      aria-label="Consentement aux cookies"
      className="fixed inset-x-0 bottom-0 z-[60] border-t border-white/10 bg-[#0B0E14]/95 p-4 text-slate-200 shadow-[0_-20px_60px_-30px_rgba(0,0,0,0.9)] backdrop-blur-xl"
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-slate-400 sm:text-sm">
          Nous utilisons des cookies techniques nécessaires au fonctionnement. Les cookies analytiques sont
          soumis à votre consentement.{' '}
          <button
            type="button"
            onClick={() => {
              window.location.hash = '#/privacy';
            }}
            className="font-semibold text-[#7DD3FC] underline underline-offset-2 hover:text-white"
          >
            En savoir plus
          </button>
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={acceptEssential}
            className="rounded-xl border border-white/15 bg-white/[0.03] px-4 py-2 text-xs font-bold text-slate-200 transition hover:border-white/25 hover:bg-white/[0.06] sm:text-sm"
          >
            Essentiels uniquement
          </button>
          <button
            type="button"
            onClick={acceptAll}
            className="rounded-xl bg-gradient-to-r from-[#F59E0B] to-[#D4AF37] px-4 py-2 text-xs font-bold text-[#0A0B0F] transition hover:brightness-110 sm:text-sm"
          >
            Tout accepter
          </button>
        </div>
      </div>
    </div>
  );
}
