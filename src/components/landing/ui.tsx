import { useEffect, useRef, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useReducedMotion } from 'motion/react';
import MwnGlassMark from '../MwnGlassMark';

gsap.registerPlugin(ScrollTrigger);

export function LogoMark({ className = 'h-11 w-[8.75rem] sm:h-[3.75rem] sm:w-[12rem]' }: { className?: string }) {
  return (
    <span className={`relative block shrink-0 ${className}`}>
      <MwnGlassMark className="absolute inset-0" />
    </span>
  );
}

export function SpotlightCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const onMove = (e: ReactMouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el || window.matchMedia('(pointer: coarse)').matches) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  };
  return (
    <div ref={ref} onMouseMove={onMove} className={`group relative overflow-hidden ${className}`}>
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" style={{ background: 'radial-gradient(420px circle at var(--mx,50%) var(--my,50%), rgba(0,229,255,0.10), transparent 65%)' }} />
      <div className="relative">{children}</div>
    </div>
  );
}

export function SectionHeading({ eyebrow, title, subtitle, align = 'center' }: { eyebrow: string; title: string; subtitle?: string; align?: 'center' | 'left' }) {
  const center = align === 'center';
  return (
    <div data-reveal className={center ? 'mx-auto max-w-3xl text-center' : 'max-w-3xl'}>
      <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#7DD3FC]">{eyebrow}</p>
      <h2 className="mt-3 text-balance text-3xl font-black tracking-[-0.03em] text-white sm:text-4xl lg:text-5xl">{title}</h2>
      {subtitle && <p className={`${center ? 'mx-auto' : ''} mt-4 max-w-2xl text-pretty text-sm leading-relaxed text-slate-400 sm:text-base`}>{subtitle}</p>}
    </div>
  );
}

export function Counter({ value, suffix = '' }: { value: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!ref.current) return;
    if (reduce) { ref.current.textContent = `${value.toLocaleString('fr-FR')}${suffix}`; return; }
    const obj = { v: 0 };
    const ctx = gsap.context(() => {
      gsap.to(obj, {
        v: value, duration: 1.4, ease: 'power2.out',
        scrollTrigger: { trigger: ref.current, start: 'top 85%', once: true },
        onUpdate: () => { if (ref.current) ref.current.textContent = `${Math.round(obj.v).toLocaleString('fr-FR')}${suffix}`; },
      });
    });
    return () => ctx.revert();
  }, [value, suffix, reduce]);
  return <span ref={ref}>0{suffix}</span>;
}

export function MagneticButton({ children, className, onClick, ariaLabel }: { children: ReactNode; className: string; onClick: () => void; ariaLabel?: string }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLButtonElement>(null);
  const onMove = (e: ReactMouseEvent<HTMLButtonElement>) => {
    if (reduce || !ref.current || window.matchMedia('(pointer: coarse)').matches) return;
    const r = ref.current.getBoundingClientRect();
    ref.current.style.transform = `translate(${(e.clientX - (r.left + r.width / 2)) * 0.18}px,${(e.clientY - (r.top + r.height / 2)) * 0.18}px)`;
  };
  const onLeave = () => { if (ref.current) ref.current.style.transform = ''; };
  return (
    <button ref={ref} type="button" aria-label={ariaLabel} onClick={onClick} onMouseMove={onMove} onMouseLeave={onLeave} className={`${className} transition-transform duration-200 ease-out`}>
      {children}
    </button>
  );
}
