import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { NAV_ITEMS } from './constants';
import { LogoMark, MagneticButton } from './ui';

type Props = {
  user: unknown;
  onSignup: () => void;
  onLogin: () => void;
  onApp: () => void;
  scrollToSection: (id: string) => (e: React.MouseEvent<HTMLElement>) => void;
};

export default function Header({ user, onSignup, onLogin, onApp, scrollToSection }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    if (!menuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [menuOpen]);

  const wrap = (fn: () => void) => () => { setMenuOpen(false); fn(); };

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${scrolled ? 'border-b border-white/[0.08] bg-[#050811]/80 backdrop-blur-xl' : 'border-b border-transparent bg-transparent'}`}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <a href="#/landing" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); }} className="flex min-w-0 items-center gap-2.5" aria-label="Maison du Web Numérique — accueil">
          <LogoMark />
          <span className="truncate text-sm font-bold tracking-tight text-white sm:text-[15px]">Maison du Web Numérique</span>
        </a>
        <nav className="hidden items-center gap-7 lg:flex" aria-label="Navigation principale">
          {NAV_ITEMS.map((item) => <button key={item.id} type="button" onClick={scrollToSection(item.id)} className="text-sm font-medium text-slate-300 transition-colors hover:text-white">{item.label}</button>)}
        </nav>
        <div className="hidden items-center gap-3 lg:flex">
          <button type="button" onClick={user ? onApp : onLogin} className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-300 transition hover:text-white">{user ? 'Mon espace' : 'Connexion'}</button>
          <MagneticButton onClick={onSignup} className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#008CFF] to-[#00E5FF] px-4 py-2.5 text-sm font-bold text-[#031018] shadow-[0_10px_30px_-12px_rgba(0,229,255,0.55)] hover:brightness-110">Configurer mon équipe <ArrowRight className="h-4 w-4" aria-hidden /></MagneticButton>
        </div>
        <button type="button" onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen} aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'} className="grid h-10 w-10 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-200 lg:hidden">{menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
      </div>
      <AnimatePresence>
        {menuOpen && (
          <motion.div initial={reduce ? false : { opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={reduce ? { opacity: 1 } : { opacity: 0, y: -8 }} className="border-t border-white/[0.08] bg-[#050811]/98 backdrop-blur-xl lg:hidden">
            <nav className="mx-auto flex max-w-7xl flex-col gap-1 px-5 py-4">
              {NAV_ITEMS.map((item) => <button key={item.id} type="button" onClick={(e) => { setMenuOpen(false); scrollToSection(item.id)(e); }} className="rounded-lg px-3 py-3 text-left text-base font-semibold text-slate-200 hover:bg-white/[0.05]">{item.label}</button>)}
              <div className="mt-3 flex flex-col gap-2 border-t border-white/[0.08] pt-4">
                <button type="button" onClick={wrap(onSignup)} className="rounded-xl bg-gradient-to-r from-[#008CFF] to-[#00E5FF] px-4 py-3 text-sm font-bold text-[#031018]">Configurer mon équipe</button>
                <button type="button" onClick={wrap(user ? onApp : onLogin)} className="rounded-xl border border-white/15 bg-white/[0.04] px-4 py-3 text-sm font-semibold text-white">{user ? 'Accéder à mon espace' : 'Connexion'}</button>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
