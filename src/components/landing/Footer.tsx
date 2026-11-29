import { Mail, MapPin, Phone } from 'lucide-react';
import { CONTACT_EMAIL, CONTACT_PHONE, CONTACT_PHONE_HREF, NAV_ITEMS } from './constants';
import { LogoMark } from './ui';

export default function Footer({ scrollToSection }: { scrollToSection: (id: string) => (e: React.MouseEvent<HTMLElement>) => void }) {
  const contactHref = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Demande — Maison du Web Numérique')}`;
  return (
    <footer className="border-t border-white/[0.07] bg-[#04070D] py-12">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2.5"><LogoMark /><span className="text-sm font-bold text-white">Maison du Web Numérique</span></div>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-400">Plateforme SaaS pour équipes commerciales et énergétiques. CRM, simulations, pilotage terrain et administration.</p>
          </div>
          <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">Navigation</p><ul className="mt-4 space-y-2.5">{NAV_ITEMS.map((item) => <li key={item.id}><button type="button" onClick={scrollToSection(item.id)} className="text-sm text-slate-400 transition-colors hover:text-white">{item.label}</button></li>)}</ul></div>
          <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">Légal</p><ul className="mt-4 space-y-2.5">{[{ label: 'Mentions légales', hash: '#/mentions' }, { label: 'Confidentialité', hash: '#/privacy' }, { label: 'CGU', hash: '#/cgu' }, { label: 'CGV', hash: '#/cgv' }].map((item) => <li key={item.label}><button type="button" onClick={() => { window.location.hash = item.hash; }} className="text-sm text-slate-400 transition-colors hover:text-white">{item.label}</button></li>)}</ul></div>
          <div><p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500">Contact direct</p><ul className="mt-4 space-y-2.5"><li><a href={contactHref} className="inline-flex items-center gap-2 text-sm text-slate-400 transition-colors hover:text-white"><Mail className="h-4 w-4" aria-hidden />{CONTACT_EMAIL}</a></li><li><a href={CONTACT_PHONE_HREF} className="inline-flex items-center gap-2 text-sm text-slate-400 transition-colors hover:text-white"><Phone className="h-4 w-4" aria-hidden />{CONTACT_PHONE}</a></li><li className="inline-flex items-center gap-2 text-sm text-slate-400"><MapPin className="h-4 w-4" aria-hidden />Toulon, France</li></ul></div>
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-white/[0.06] pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between"><p>© 2026 Maison du Web Numérique. Tous droits réservés.</p><p>69 € / siège / mois · Offre complète · Sans palier fixe.</p></div>
      </div>
    </footer>
  );
}
