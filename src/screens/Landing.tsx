import { useCallback, useLayoutEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useReducedMotion } from 'motion/react';
import Header from '../components/landing/Header';
import Hero from '../components/landing/Hero';
import SectorsSection from '../components/landing/SectorsSection';
import SimulationDemo from '../components/landing/SimulationDemo';
import DemoShowcase from '../components/landing/DemoShowcase';
import DashboardDemo from '../components/landing/DashboardDemo';
import PricingCalculator from '../components/landing/PricingCalculator';
import Testimonials from '../components/landing/Testimonials';
import FAQ from '../components/landing/FAQ';
import FinalCTA from '../components/landing/FinalCTA';
import Footer from '../components/landing/Footer';
import SilkyCursor from '../components/landing/effects/SilkyCursor';
import { SEAT_PRICE, clampSeats } from '../components/landing/constants';
import { useAuth } from '../state/AuthContext';

gsap.registerPlugin(ScrollTrigger);

export default function Landing() {
  const { user } = useAuth();
  const [seats, setSeats] = useState(10);
  const rootRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const total = seats * SEAT_PRICE;

  const goSignup = useCallback(() => {
    sessionStorage.setItem('mdwn.signup.seats', String(seats));
    sessionStorage.setItem('mdwn.signup.total', String(total));
    window.location.hash = '#/signup';
  }, [seats, total]);
  const goLogin = useCallback(() => { window.location.hash = '#/login'; }, []);
  const goApp = useCallback(() => { window.location.hash = ''; }, []);

  const scrollToSection = useCallback((id: string) => (e: ReactMouseEvent<HTMLElement>) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - 88;
    window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
  }, [reduce]);

  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      rootRef.current?.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
        if (el.closest('[data-no-auto-reveal]')) return;
        gsap.from(el, { y: 28, opacity: 0, duration: 0.7, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="min-h-full bg-[#050811]/40 text-slate-100 selection:bg-[#00E5FF]/30">
      <SilkyCursor />
      <a href="#contenu" onClick={(e) => { e.preventDefault(); document.getElementById('contenu')?.focus(); }} className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-[#050811]">Aller au contenu</a>
      <Header user={user} onSignup={goSignup} onLogin={goLogin} onApp={goApp} scrollToSection={scrollToSection} />
      <main id="contenu" tabIndex={-1} className="outline-none">
        <Hero scrollToSection={scrollToSection} />
        <SectorsSection />
        <SimulationDemo />
        <DemoShowcase />
        <DashboardDemo />
        <PricingCalculator seats={seats} setSeats={(n) => setSeats(clampSeats(n))} onSignup={goSignup} />
        <Testimonials />
        <FAQ />
        <FinalCTA seats={seats} onSignup={goSignup} />
      </main>
      <Footer scrollToSection={scrollToSection} />
    </div>
  );
}
