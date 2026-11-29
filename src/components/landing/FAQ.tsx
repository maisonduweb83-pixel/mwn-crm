import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { SectionHeading } from './ui';

const FAQS = [
  { q: 'Le logiciel est-il personnalisable ?', a: 'Oui. Vous pouvez configurer vos tarifs, produits, équipements, marges, aides, utilisateurs et règles commerciales selon votre organisation.' },
  { q: 'Puis-je ajouter mes propres produits et tarifs ?', a: 'Oui. L’espace direction permet de gérer le catalogue, les tarifs sur mesure, les prix d’achat/vente et les produits à vendre.' },
  { q: 'Les simulations sont-elles illimitées ?', a: 'Oui, l’offre inclut des simulations énergétiques illimitées pour les sièges actifs.' },
  { q: 'Puis-je gérer plusieurs commerciaux ?', a: 'Oui. Vous ajoutez le nombre de sièges dont vous avez besoin, sans palier fixe. Chaque commercial peut avoir son accès et son suivi.' },
  { q: 'Puis-je créer plusieurs responsables ?', a: 'Oui. La plateforme prévoit des rôles et permissions pour séparer direction, responsables et commerciaux.' },
  { q: 'Le logiciel fonctionne-t-il sur mobile ?', a: 'Oui. L’interface est responsive et pensée pour un usage tablette/smartphone sur le terrain.' },
  { q: 'Peut-on travailler sans connexion Internet ?', a: 'Oui. Le mode terrain permet de continuer à travailler hors ligne ; la synchronisation reprend lorsque la connexion revient.' },
  { q: 'Comment fonctionne la tarification par siège ?', a: 'Le tarif est de 69 € par siège / mois. Le calculateur multiplie le nombre de sièges par 69 € et affiche le total mensuel et annuel indicatif en temps réel.' },
  { q: 'Puis-je modifier mon nombre de sièges ?', a: 'Oui. Vous pouvez ajuster le nombre de sièges à tout moment. Le montant s’adapte automatiquement, sans changer d’offre.' },
];

export default function FAQ() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const reduce = useReducedMotion();
  return (
    <section id="faq" className="scroll-mt-24 border-t border-white/[0.06] py-16 sm:py-20">
      <div className="mx-auto max-w-4xl px-5 sm:px-8">
        <SectionHeading eyebrow="FAQ" title="Questions fréquentes" />
        <div className="mt-8 divide-y divide-white/[0.07] overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0A1020]/70">
          {FAQS.map((faq, i) => {
            const open = openFaq === i;
            return (
              <div key={faq.q}>
                <button type="button" onClick={() => setOpenFaq(open ? null : i)} aria-expanded={open} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-white/[0.02] sm:px-6">
                  <span className="text-sm font-semibold text-white sm:text-base">{faq.q}</span>
                  <ChevronDown className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} aria-hidden />
                </button>
                <AnimatePresence initial={false}>{open && (
                  <motion.div initial={reduce ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={reduce ? { opacity: 1 } : { height: 0, opacity: 0 }} className="overflow-hidden">
                    <p className="px-5 pb-5 text-sm leading-relaxed text-slate-400 sm:px-6">{faq.a}</p>
                  </motion.div>
                )}</AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
