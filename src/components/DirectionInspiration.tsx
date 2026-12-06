import { useEffect, useMemo, useState } from 'react';

const MESSAGES: string[] = [
  "Ne rêvez pas votre réussite. Construisez-la, dirigez-la et imposez votre vision.",
  "Les opportunités ne se trouvent pas toujours. Les grands entrepreneurs les créent.",
  "Aujourd'hui est une nouvelle occasion de faire passer votre entreprise au niveau supérieur.",
  "Pensez grand. Décidez vite. Agissez avec ambition.",
  "Votre seule limite ne doit jamais être votre ambition.",
  "Les leaders ne subissent pas le changement. Ils le provoquent.",
  "Chaque client gagné est une victoire. Chaque objectif atteint est un nouveau départ.",
  "Construisez une entreprise qui vous ressemble et qui vous dépasse.",
  "Une grande entreprise commence toujours par une personne qui ose voir plus loin.",
  "Transformez vos idées en actions, vos actions en résultats et vos résultats en réussite.",
  "Votre prochain grand contrat peut changer la trajectoire de votre entreprise.",
  "La réussite appartient à ceux qui avancent, même lorsque le chemin est difficile.",
  "Ne laissez pas passer les opportunités que vous avez le pouvoir de saisir.",
  "Dirigez avec vision, développez avec audace et avancez avec détermination.",
  "Votre ambition mérite des outils à la hauteur de vos objectifs.",
  "Chaque journée est une nouvelle chance de prendre une longueur d'avance.",
  "Les grandes réussites sont le résultat d'une vision et d'une action.",
  "Votre entreprise a du potentiel. Donnez-lui les moyens de ses ambitions.",
  "Ne vous fixez pas de petites limites lorsque vous avez de grandes ambitions.",
  "Aujourd'hui, vous dirigez votre entreprise. Demain, vous pouvez changer son histoire.",
];

const HIGHLIGHTS = ['réussite', 'opportunités', 'ambition', 'vision', 'leaders', 'victoire', 'résultats', 'grand contrat', 'audace', 'détermination', 'potentiel', 'ambitions', "longueur d'avance", 'histoire', 'niveau supérieur', 'opportunité'];

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function renderMessage(msg: string) {
  // Highlight a few key words in MWN electric blue, keeping text mostly white.
  const pattern = new RegExp(`(${HIGHLIGHTS.map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  const parts = msg.split(pattern);
  return parts.map((part, i) => {
    if (HIGHLIGHTS.some((h) => h.toLowerCase() === part.toLowerCase())) {
      return <span key={i} className="text-[#38BDF8]">{part}</span>;
    }
    return <span key={i}>{part}</span>;
  });
}

export function DirectionInspiration() {
  const initial = useMemo(() => shuffle(MESSAGES.map((_, i) => i)), []);
  const [, setQueue] = useState<number[]>(initial);
  const [index, setIndex] = useState<number>(initial[0] ?? 0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setVisible(false);
      window.setTimeout(() => {
        setQueue((prev) => {
          let nextQueue = prev.slice(1);
          if (nextQueue.length === 0) nextQueue = shuffle(MESSAGES.map((_, i) => i));
          // avoid immediate repeat when new cycle starts
          if (nextQueue[0] === index && nextQueue.length > 1) {
            [nextQueue[0], nextQueue[1]] = [nextQueue[1], nextQueue[0]];
          }
          setIndex(nextQueue[0] ?? 0);
          return nextQueue;
        });
        setVisible(true);
      }, 450);
    }, 35000);
    return () => window.clearInterval(timer);
  }, [index]);

  const msg = MESSAGES[index] ?? MESSAGES[0];

  return (
    <p
      className="mt-2 max-w-4xl text-base sm:text-lg lg:text-xl font-semibold leading-relaxed text-white transition-opacity duration-500 ease-in-out"
      style={{ opacity: visible ? 1 : 0 }}
      aria-live="polite"
    >
      {renderMessage(msg)}
    </p>
  );
}
