import { useBranding } from '../state/BrandingContext';

export default function PrivacyPolicy() {
  const { branding } = useBranding();
  return (
    <div className="mdwn-screen min-h-full p-6">
      <div className="mx-auto max-w-3xl mdwn-card p-6 sm:p-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#7DD3FC]">Protection des données</p>
        <h1 className="mt-2 text-2xl font-black tracking-tight text-white">Politique de confidentialité (RGPD)</h1>
        <div className="mt-6 space-y-3 text-sm leading-relaxed text-slate-300">
          <p><strong className="text-white">Responsable du traitement :</strong> Maison du Web Numérique — 226, rue général Michel Audeoud, 83000 Toulon (<a href="mailto:maisonduweb83@gmail.com" className="text-[#7DD3FC] hover:underline">maisonduweb83@gmail.com</a>, <a href="tel:+33695386328" className="text-[#7DD3FC] hover:underline">06 95 38 63 28</a>).</p>
          <p><strong className="text-white">Données collectées :</strong> identité, coordonnées, caractéristiques du logement, consommations énergétiques, simulations et devis.</p>
          <p><strong className="text-white">Finalités :</strong> réalisation de simulations, gestion commerciale, facturation, support client.</p>
          <p><strong className="text-white">Base légale :</strong> consentement et exécution contractuelle.</p>
          <p><strong className="text-white">Durée de conservation :</strong> données clients conservées pendant la durée de la relation commerciale + 3 ans.</p>
          <p><strong className="text-white">Droits :</strong> accès, rectification, effacement (droit à l’oubli), portabilité, opposition. Exercice via <a href={`mailto:${branding.email}`} className="text-[#7DD3FC] hover:underline">{branding.email}</a>.</p>
          <p><strong className="text-white">Sous-traitants :</strong> hébergement du site (Vercel) et stockage des données (PocketBase). Les transferts et lieux d’hébergement dépendent de la configuration retenue.</p>
          <p><strong className="text-white">Cookies :</strong> cookies techniques nécessaires au fonctionnement. Cookies analytiques soumis à consentement.</p>
        </div>
      </div>
    </div>
  );
}
