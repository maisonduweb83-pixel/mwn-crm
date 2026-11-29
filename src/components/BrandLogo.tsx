import { useBranding } from '../state/BrandingContext';

interface LogoMarkProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const MARK_SIZES: Record<NonNullable<LogoMarkProps['size']>, string> = {
  sm: 'h-8 w-8 rounded-[10px] p-px text-[11px]',
  md: 'h-9 w-9 rounded-xl p-px text-[13px]',
  lg: 'h-12 w-12 rounded-2xl p-px text-lg',
};

const INNER_SIZES: Record<NonNullable<LogoMarkProps['size']>, string> = {
  sm: 'rounded-[9px]',
  md: 'rounded-[11px]',
  lg: 'rounded-[15px]',
};

export function LogoMark({ size = 'md', className = '' }: LogoMarkProps) {
  return (
    <span
      aria-hidden
      className={`relative grid shrink-0 place-items-center bg-gradient-to-br from-[#2563EB] via-[#38BDF8] to-[#D4AF37] shadow-[0_0_22px_rgba(37,99,235,0.35)] ${MARK_SIZES[size]} ${className}`}
    >
      <span className={`grid h-full w-full place-items-center bg-[#090B10] ${INNER_SIZES[size]}`}>
        <span className="font-black leading-none tracking-tight text-white">M</span>
      </span>
    </span>
  );
}

interface BrandLogoProps {
  compact?: boolean;
  subtitle?: string;
  size?: LogoMarkProps['size'];
  className?: string;
  onClick?: () => void;
}

export default function BrandLogo({ compact = false, subtitle, size = 'md', className = '', onClick }: BrandLogoProps) {
  const { branding } = useBranding();

  const content = (
    <>
      <LogoMark size={size} />
      {!compact && (
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold tracking-tight text-white">{branding.nomCommercial}</span>
          {subtitle && <span className="mt-0.5 block truncate text-[11px] font-medium text-slate-500">{subtitle}</span>}
        </span>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`flex min-w-0 items-center gap-2.5 text-left ${className}`}
        aria-label={`${branding.nomCommercial} — accueil`}
      >
        {content}
      </button>
    );
  }

  return <div className={`flex min-w-0 items-center gap-2.5 ${className}`}>{content}</div>;
}
