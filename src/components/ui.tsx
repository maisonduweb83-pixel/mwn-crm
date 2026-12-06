import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { useBranding } from '../state/BrandingContext';
import { getLogoSizePreset } from '../lib/branding';
import { X, type LucideIcon } from 'lucide-react';

/* ------------------------------------------------------------------ */
/* Classes partagées                                                   */
/* ------------------------------------------------------------------ */

export const fieldClass = 'mdwn-input';

export const choiceOn =
  'border-[#38BDF8]/60 bg-[#2563EB]/15 text-white shadow-[0_0_0_1px_rgba(56,189,248,0.18)]';

export const choiceOff =
  'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25 hover:bg-white/[0.06]';

export function choiceCls(active: boolean): string {
  return active ? choiceOn : choiceOff;
}

/* ------------------------------------------------------------------ */
/* Boutons                                                             */
/* ------------------------------------------------------------------ */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'tech' | 'danger' | 'goldOutline';
type ButtonSize = 'sm' | 'md' | 'lg';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-r from-[#38BDF8] to-[#00E5FF] text-[#0A0B0F] shadow-[0_10px_30px_-12px_rgba(56,189,248,0.6)] hover:brightness-110',
  secondary:
    'border border-white/15 bg-white/[0.04] text-white hover:border-white/30 hover:bg-white/[0.08]',
  ghost: 'text-slate-300 hover:bg-white/[0.06] hover:text-white',
  tech: 'bg-[#2563EB] text-white shadow-[0_10px_30px_-14px_rgba(37,99,235,0.8)] hover:bg-[#1D4ED8]',
  danger:
    'border border-red-400/30 bg-red-500/10 text-red-300 hover:border-red-400/50 hover:bg-red-500/20',
  goldOutline:
    'border border-[#00E5FF]/40 bg-[#00E5FF]/10 text-[#7DD3FC] hover:border-[#00E5FF]/70 hover:bg-[#00E5FF]/15',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'rounded-lg px-3 py-2 text-xs font-bold gap-1.5',
  md: 'rounded-xl px-4 py-2.5 text-sm font-bold gap-2',
  lg: 'rounded-xl px-5 py-3.5 text-sm font-bold gap-2',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  iconRight?: LucideIcon;
}

export function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  iconRight: IconRight,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60 disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON_SIZES[size]} ${BUTTON_VARIANTS[variant]} ${className}`}
      {...props}
    >
      {Icon && <Icon className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} aria-hidden />}
      {children}
      {IconRight && <IconRight className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} aria-hidden />}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Cartes & en-têtes                                                   */
/* ------------------------------------------------------------------ */

export function Card({
  children,
  className = '',
  hover = false,
}: {
  children: ReactNode;
  className?: string;
  hover?: boolean;
}) {
  return <div className={`mdwn-card ${hover ? 'mdwn-card-hover' : ''} ${className}`}>{children}</div>;
}

export function SectionLabel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <p className={`text-[11px] font-bold uppercase tracking-[0.2em] text-[#7DD3FC] ${className}`}>{children}</p>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  icon: Icon,
  logoUrl,
  companyName,
  actions,
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: ReactNode;
  icon?: LucideIcon;
  logoUrl?: string;
  companyName?: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const { branding } = useBranding();
  const logoPreset = getLogoSizePreset(branding);
  const [logoError, setLogoError] = useState(false);
  const showLogo = !!logoUrl && !logoError;
  return (
    <header className="relative overflow-hidden border-b border-white/[0.06] px-5 pb-7 pt-8 sm:px-8">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-28 left-1/4 h-64 w-[520px] rounded-full bg-[#2563EB]/15 blur-[100px]" />
        <div className="absolute -right-10 top-0 h-48 w-48 rounded-full bg-[#00E5FF]/[0.07] blur-[80px]" />
      </div>
      <div className="relative mx-auto flex max-w-5xl flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow && <SectionLabel>{eyebrow}</SectionLabel>}
          <div className="mt-2 flex items-center gap-3">
            {showLogo ? (
              <span className="grid shrink-0 place-items-center overflow-hidden rounded-xl border border-white/10 bg-white/[0.04] p-1" style={{ width: logoPreset.slotPx, height: logoPreset.slotPx }}>
                <img src={logoUrl} alt={companyName ? `Logo ${companyName}` : 'Logo entreprise'} className="object-contain" style={{ width: logoPreset.imgPx, height: logoPreset.imgPx, maxWidth: '100%', maxHeight: '100%' }} onError={() => setLogoError(true)} loading="lazy" />
              </span>
            ) : Icon ? (
              <span className="grid shrink-0 place-items-center rounded-xl border border-[#38BDF8]/20 bg-[#2563EB]/10 text-[#7DD3FC]" style={{ width: logoPreset.slotPx, height: logoPreset.slotPx }}>
                <Icon className="h-5 w-5" aria-hidden />
              </span>
            ) : null}
            <div className="min-w-0">
              {companyName && <p className="truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">{companyName}</p>}
              <h1 className="text-balance text-2xl font-black tracking-[-0.03em] text-white sm:text-3xl">{title}</h1>
            </div>
          </div>
          {subtitle && (typeof subtitle === 'string'
            ? <p className="mt-2 max-w-2xl text-sm sm:text-base leading-relaxed text-slate-300">{subtitle}</p>
            : <div className="mt-2">{subtitle}</div>)}
          {children}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Badges                                                              */
/* ------------------------------------------------------------------ */

type BadgeTone = 'neutral' | 'blue' | 'gold' | 'green' | 'red' | 'amber';

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: 'border-white/10 bg-white/[0.05] text-slate-300',
  blue: 'border-[#38BDF8]/25 bg-[#2563EB]/15 text-[#7DD3FC]',
  gold: 'border-[#00E5FF]/30 bg-[#00E5FF]/10 text-[#7DD3FC]',
  green: 'border-emerald-400/25 bg-emerald-500/10 text-emerald-300',
  red: 'border-red-400/25 bg-red-500/10 text-red-300',
  amber: 'border-sky-400/25 bg-sky-500/10 text-sky-300',
};

export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold leading-none ${BADGE_TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Statistiques                                                        */
/* ------------------------------------------------------------------ */

const STAT_TONES: Record<BadgeTone, string> = {
  neutral: 'border-white/10 bg-white/[0.04] text-slate-300',
  blue: 'border-[#38BDF8]/20 bg-[#2563EB]/10 text-[#7DD3FC]',
  gold: 'border-[#00E5FF]/20 bg-[#00E5FF]/10 text-[#7DD3FC]',
  green: 'border-emerald-400/20 bg-emerald-500/10 text-emerald-300',
  red: 'border-red-400/20 bg-red-500/10 text-red-300',
  amber: 'border-sky-400/20 bg-sky-500/10 text-sky-300',
};

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'blue',
  className = '',
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: LucideIcon;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <Card className={`p-5 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
        {Icon && (
          <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border ${STAT_TONES[tone]}`}>
            <Icon className="h-4 w-4" aria-hidden />
          </span>
        )}
      </div>
      <p className="mt-3 text-3xl font-black tracking-tight text-white tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs leading-relaxed text-slate-500">{hint}</p>}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* État vide                                                           */
/* ------------------------------------------------------------------ */

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <Card className="px-6 py-12 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-slate-500">
        <Icon className="h-6 w-6" aria-hidden />
      </span>
      <p className="mt-4 text-lg font-bold text-white">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-slate-400">{description}</p>
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Modale                                                              */
/* ------------------------------------------------------------------ */

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  tone = 'neutral',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  tone?: 'neutral' | 'danger';
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6">
      <button type="button" aria-label="Fermer" onClick={onClose} className="absolute inset-0 cursor-default" tabIndex={-1} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="mdwn-fade relative w-full max-w-lg rounded-t-3xl border border-white/10 bg-[#111520] p-6 shadow-[0_40px_120px_-30px_rgba(0,0,0,1)] sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className={`text-xl font-black tracking-tight ${tone === 'danger' ? 'text-red-300' : 'text-white'}`}>
              {title}
            </h2>
            {description && <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-400 transition hover:bg-white/[0.08] hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        {children && <div className="mt-5">{children}</div>}
        {footer && <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{footer}</div>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Barre de progression                                                */
/* ------------------------------------------------------------------ */

export function ProgressBar({ value, className = '' }: { value: number; className?: string }) {
  const safe = Math.max(0, Math.min(100, value));
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-white/[0.07] ${className}`}>
      <div
        className="h-full rounded-full bg-gradient-to-r from-[#2563EB] via-[#38BDF8] to-[#00E5FF] transition-all duration-500"
        style={{ width: `${safe}%` }}
      />
    </div>
  );
}
