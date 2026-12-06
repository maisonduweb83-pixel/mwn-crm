import { useEffect, useState } from 'react';
import BrandLogo from './BrandLogo';

const PHRASES = [
  '« Nous bâtissons des architectures numériques qui ne suivent pas la tendance : elles l\'installent. »',
  '« Votre présence en ligne ne doit pas être une simple vitrine, mais un moteur de croissance disponible 24h/24. »',
  '« L\'intelligence artificielle au service de l\'humain, le code au service de vos résultats. »',
  '« De l\'idée brute à l\'outil rentable : nous transformons vos processus en avantages compétitifs. »',
  '« Un bon système travaille dans l\'ombre pendant que vous vous concentrez sur l\'essentiel. »',
  '« Visibilité, automatisation, conversion : chaque brique de votre écosystème a un rôle précis. »',
  '« Là où d\'autres vendent du bruit, nous livrons des systèmes qui convertissent. »',
  '« Votre métier mérite des outils à la hauteur de votre exigence, pas des solutions génériques. »',
  '« Faire rayonner votre activité localement tout en pensant grand sur le web. »',
  '« Du sur-mesure, du concret, de l\'impact : c\'est ça, l\'esprit Maison du Web Numérique. »',
];

export function useRotatingPhrase(intervalMs = 4200) {
  const [index, setIndex] = useState(() => Math.floor(Math.random() * PHRASES.length));
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    const id = window.setInterval(() => {
      setVisible(false);
      window.setTimeout(() => {
        setIndex((i) => (i + 1) % PHRASES.length);
        setVisible(true);
      }, 350);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return { phrase: PHRASES[index], visible };
}

export default function AuthInspiration({ className = '' }: { className?: string }) {
  const { phrase, visible } = useRotatingPhrase();
  return (
    <p
      className={`text-center text-sm leading-relaxed text-slate-300/90 transition-all duration-500 sm:text-base ${visible ? 'translate-y-0 opacity-100' : 'translate-y-1 opacity-0'} ${className}`}
      aria-live="polite"
    >
      {phrase}
    </p>
  );
}

export function AuthLoadingScreen({ message = 'Connexion en cours…' }: { message?: string }) {
  const { phrase, visible } = useRotatingPhrase(3600);
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#090B10]/94 px-6 backdrop-blur-md transition-opacity duration-300">
      <div className="flex w-full max-w-2xl flex-col items-center text-center">
        <div className="flex min-h-[140px] items-center justify-center sm:min-h-[180px]">
          <BrandLogo size="lg" className="scale-[1.15] sm:scale-[1.35]" />
        </div>

        <div className="mt-6 h-1.5 w-48 overflow-hidden rounded-full bg-white/10 sm:w-64" aria-hidden>
          <div className="h-full w-1/3 rounded-full bg-gradient-to-r from-[#2563EB] via-[#38BDF8] to-[#00E5FF] animate-[mwnload_1.4s_ease-in-out_infinite]" />
        </div>

        <p className="mt-6 text-sm font-semibold tracking-wide text-white/90 sm:text-base">{message}</p>
        <p
          className={`mx-auto mt-4 max-w-xl text-sm leading-relaxed text-slate-400 transition-all duration-500 sm:text-base ${visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1'}`}
          aria-live="polite"
        >
          {phrase}
        </p>
      </div>

      <style>{`@keyframes mwnload{0%{transform:translateX(-120%)}100%{transform:translateX(320%)}}`}</style>
    </div>
  );
}
