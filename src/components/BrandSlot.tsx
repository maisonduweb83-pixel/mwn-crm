import { useEffect, useState } from 'react';
import { Building2, Handshake } from 'lucide-react';

type Props = {
  src?: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  imgStyle?: React.CSSProperties;
  fallback?: 'company' | 'partner' | 'none';
};

export function BrandSlot({ src, alt, className = '', imgClassName = '', imgStyle, fallback = 'none' }: Props) {
  const [error, setError] = useState(false);
  const url = (src || '').trim();
  useEffect(() => { setError(false); }, [url]);
  const showImg = url && !error;
  const Icon = fallback === 'partner' ? Handshake : Building2;

  return (
    <div className={`relative flex items-center justify-center overflow-hidden ${className}`} aria-label={alt}>
      {showImg ? (
        <img
          src={url}
          alt={alt}
          className={`max-h-full max-w-full object-contain ${imgClassName}`}
          style={imgStyle}
          onError={() => setError(true)}
          loading="lazy"
        />
      ) : fallback !== 'none' ? (
        <div className="flex h-full w-full items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-slate-500">
          <Icon className="h-5 w-5" aria-hidden />
        </div>
      ) : null}
    </div>
  );
}
