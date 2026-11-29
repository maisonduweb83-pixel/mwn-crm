import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Check } from 'lucide-react';
import ProductMockup from './ProductMockup';
import { MagneticButton } from './ui';

type Props = {
  onSignup: () => void;
  scrollToSection: (id: string) => (e: React.MouseEvent<HTMLElement>) => void;
};

export default function Hero({ onSignup, scrollToSection }: Props) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();

  useLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !ref.current) return;
    let heroCleanup: (() => void) | undefined;
    const ctx = gsap.context(() => {
      gsap.timeline({ defaults: { ease: 'power3.out' } })
        .from('[data-hero-badge]', { y: 14, opacity: 0, duration: 0.4 })
        .from('[data-hero-line]', { y: 36, opacity: 0, duration: 0.7, stagger: 0.08 }, '-=0.2')
        .from('[data-hero-sub]', { y: 18, opacity: 0, duration: 0.55 }, '-=0.35')
        .from('[data-hero-cta]', { y: 16, opacity: 0, duration: 0.5, stagger: 0.05 }, '-=0.35')
        .from('[data-hero-mockup]', { y: 30, opacity: 0, scale: 0.97, duration: 0.9 }, '-=0.6');

      const hero = ref.current;
      if (hero && !window.matchMedia('(pointer: coarse)').matches) {
        const layers = hero.querySelectorAll<HTMLElement>('[data-parallax]');
        const onMove = (e: MouseEvent) => {
          const r = hero.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width - 0.5;
          const y = (e.clientY - r.top) / r.height - 0.5;
          layers.forEach((l) => {
            const depth = Number(l.dataset.parallax || 10);
            gsap.to(l, { x: x * depth, y: y * depth, duration: 0.8, ease: 'power2.out', overwrite: 'auto' });
          });
        };
        const onLeave = () => layers.forEach((l) => gsap.to(l, { x: 0, y: 0, duration: 0.8, ease: 'power2.out' }));
        hero.addEventListener('mousemove', onMove);
        hero.addEventListener('mouseleave', onLeave);
        heroCleanup = () => { hero.removeEventListener('mousemove', onMove); hero.removeEventListener('mouseleave', onLeave); };
      }
    }, ref);
    return () => { heroCleanup?.(); ctx.revert(); };
  }, []);

  return (
    <section ref={ref} className="relative overflow-hidden pb-16 pt-28 sm:pt-32 lg:pb-24 lg:pt-36">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div data-parallax="18" className="absolute -top-40 left-1/2 h-[620px] w-[980px] -translate-x-1/2 rounded-full bg-[#008CFF]/20 blur-[140px]" />
        <div data-parallax="28" className="absolute right-[10%] top-32 h-72 w-72 rounded-full bg-[#00E5FF]/12 blur-[120px]" />
        <div data-parallax="12" className="absolute bottom-0 left-[8%] h-64 w-64 rounded-full bg-[#2563EB]/10 blur-[110px]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.045)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:radial-gradient(ellipse_at_top,black,transparent_75%)]" />
        <svg className="absolute inset-0 h-full w-full opacity-[0.16]" viewBox="0 0 1200 700" fill="none" preserveAspectRatio="none">
          <path d="M-50 520C180 420 260 260 430 300C600 340 640 560 830 520C1020 480 1080 260 1250 220" stroke="url(#lg1)" strokeWidth="1.2" />
          <path d="M-40 610C220 540 320 420 500 440C680 460 760 620 940 560C1120 500 1140 360 1260 330" stroke="url(#lg2)" strokeWidth="1" />
          <defs><linearGradient id="lg1" x1="0" y1="0" x2="1200" y2="0"><stop stopColor="#008CFF" stopOpacity="0" /><stop offset="0.5" stopColor="#00E5FF" /><stop offset="1" stopColor="#008CFF" stopOpacity="0" /></linearGradient><linearGradient id="lg2" x1="0" y1="0" x2="1200" y2="0"><stop stopColor="#00E5FF" stopOpacity="0" /><stop offset="0.5" stopColor="#008CFF" /><stop offset="1" stopColor="#00E5FF" stopOpacity="0" /></linearGradient></defs>
        </svg>
      </div>
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-[1.05fr_0.95fr]">
        <div>
          <span data-hero-badge className="inline-flex items-center gap-2 rounded-full border border-[#00E5FF]/20 bg-[#00E5FF]/[0.06] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#7DD3FC]"><span className="h-1.5 w-1.5 rounded-full bg-[#00E5FF] shadow-[0_0_12px_#00E5FF]" /> Plateforme SaaS commerciale & terrain</span>
          <h1 className="mt-6 text-balance text-4xl font-black leading-[1.03] tracking-[-0.04em] text-white sm:text-5xl xl:text-[3.8rem]">
            <span data-hero-line className="block">Votre activité commerciale.</span>
            <span data-hero-line className="block">Votre logiciel.</span>
            <span data-hero-line className="block bg-gradient-to-r from-[#00E5FF] via-[#7DD3FC] to-[#008CFF] bg-clip-text text-transparent">Vos règles.</span>
          </h1>
          <p data-hero-sub className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-slate-400 sm:text-lg">Un logiciel commercial tout-en-un entièrement personnalisable pour piloter vos équipes, vos clients, vos simulations et votre rentabilité depuis une seule plateforme.</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <MagneticButton onClick={onSignup} className="group inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#008CFF] to-[#00E5FF] px-5 py-3.5 text-sm font-bold text-[#031018] shadow-[0_14px_40px_-12px_rgba(0,229,255,0.55)] hover:brightness-110"><span data-hero-cta className="inline-flex items-center gap-2">Configurer mon équipe <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></span></MagneticButton>
            <button type="button" data-hero-cta onClick={scrollToSection('plateforme')} className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.03] px-5 py-3.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/[0.06]">Découvrir la plateforme</button>
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-slate-500" data-hero-cta>
            {['Gestion commerciale centralisée', 'Personnalisation totale', 'Simulations énergétiques illimitées', '69 € / siège / mois'].map((item) => <li key={item} className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-[#00E5FF]" aria-hidden />{item}</li>)}
          </ul>
        </div>
        <div data-hero-mockup data-parallax="8" className="relative mx-auto w-full max-w-xl pb-4 lg:max-w-none">
          <div aria-hidden className="absolute -inset-4 rounded-[32px] border border-white/[0.06] bg-white/[0.01]" />
          <ProductMockup />
          <motion.div initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1, duration: 0.5 }} className="absolute -left-2 top-8 hidden rounded-2xl border border-white/10 bg-[#0A1020]/90 px-3 py-2 shadow-xl backdrop-blur sm:block">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Vue direction</p>
            <p className="text-sm font-bold text-white">Performance en temps réel</p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
