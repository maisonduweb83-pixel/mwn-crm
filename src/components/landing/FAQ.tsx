import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { SectionHeading } from './ui';

const FAQS = [
  { q: 'La plateforme est-elle réservée à un secteur particulier ?', a: 'Non. La plateforme est conçue pour s’adapter à plusieurs secteurs : porte-à-porte, B2B, B2C, services, bâtiment, énergie, immobilier, télécom, sécurité, formation, etc. Les modules et simulations se configurent selon votre activité.' },
  { q: 'Peut-elle être utilisée en porte-à-porte ?', a: 'Oui. Elle permet de gérer les prospects terrain, qualifier un besoin, réaliser une simulation devant le client, planifier un rendez-vous et suivre la vente.' },
  { q: 'Est-elle adaptée aux équipes B2B et B2C ?', a: 'Oui. Le CRM, les pipelines, les rendez-vous, les devis et les simulations peuvent être utilisés pour des parcours B2B comme B2C.' },
  { q: 'Peut-on réaliser des simulations directement devant un client ?', a: 'Oui. C’est un des usages clés : le commercial renseigne les paramètres, obtient un résultat immédiat et peut poursuivre le parcours commercial en one shot.' },
  { q: 'Peut-on personnaliser les simulations selon notre activité ?', a: 'Oui. Les paramètres, règles de calcul et scénarios peuvent être adaptés à vos produits, services et méthodes commerciales selon la configuration retenue.' },
  { q: 'Peut-on gérer plusieurs commerciaux ?', a: 'Oui. Vous ajoutez des sièges selon la taille de votre équipe, avec rôles, accès et suivi des performances.' },
  { q: 'Peut-on suivre les devis et les ventes ?', a: 'Oui. La plateforme permet de suivre les opportunités, devis/propositions, ventes signées, facturation et encaissements selon les modules activés.' },
  { q: 'Existe-t-il une démonstration interactive ?', a: 'Oui. La landing propose un aperçu produit, un simulateur interactif et un parcours commercial de démonstration avec données fictives, sans compte requis.' },
  { q: 'Comment fonctionne la tarification ?', a: 'Le tarif affiché est de 69 € HT par siège commercial et par mois. Le calculateur indique le total mensuel et un total annuel indicatif selon le nombre de sièges.' },
  { q: 'Les données sont-elles sécurisées ?', a: 'La plateforme prévoit des accès par rôles et une séparation des espaces. Les mesures de sécurité et de conformité doivent être configurées et exploitées selon votre environnement de production.' },
];

export default function FAQ() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const reduce = useReducedMotion();
  return (
    <section id="faq" className="scroll-mt-24 border-t border-white/[0.06] py-16 sm:py-20">
      <div className="mx-auto max-w-4xl px-5 sm:px-8">
        <SectionHeading eyebrow="FAQ" title="Questions fréquentes" subtitle="Des réponses claires sur l’usage multisectoriel, la démo, les simulations et la tarification." />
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
