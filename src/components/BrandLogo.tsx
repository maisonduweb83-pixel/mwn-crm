import MwnGlassMark from './MwnGlassMark';

interface LogoMarkProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const MARK_SIZES: Record<NonNullable<LogoMarkProps['size']>, string> = {
  sm: 'h-10 w-[8rem]',
  md: 'h-11 w-[8.75rem] sm:h-[3.75rem] sm:w-[12rem]',
  lg: 'h-20 w-[16rem]',
};

export function LogoMark({ size = 'md', className = '' }: LogoMarkProps) {
  return (
    <span aria-hidden className={`relative block shrink-0 ${MARK_SIZES[size]} ${className}`}>
      <MwnGlassMark className="absolute inset-0" />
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

export default function BrandLogo({ compact = false, size = 'md', className = '', onClick }: BrandLogoProps) {
  const content = <LogoMark size={compact ? 'sm' : size} />;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`inline-flex shrink-0 items-center ${className}`}
        aria-label="Maison du Web Numérique — accueil"
      >
        {content}
      </button>
    );
  }

  return <div className={`inline-flex shrink-0 items-center ${className}`}>{content}</div>;
}
