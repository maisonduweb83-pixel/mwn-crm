import { useBranding } from '../state/BrandingContext';

export default function CGU() {
  const { branding } = useBranding();
  return (
    <div className="mdwn-screen min-h-full p-6">
      <div className="mx-auto max-w-3xl mdwn-card p-6 sm:p-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#7DD3FC]">Conditions d’utilisation</p>
        <h1 className="mt-2 text-2xl font-black tracking-tight text-white">Conditions générales d’utilisation et de vente</h1>
        <div className="mt-6 space-y-3 text-sm leading-relaxed text-slate-300">
          <p><strong className="text-white">Objet :</strong> la plateforme {branding.nomCommercial} propose des outils de simulation énergétique et de gestion commerciale.</p>
          <p><strong className="text-white">Accès :</strong> réservé aux utilisateurs autorisés disposant d’un compte.</p>
          <p><strong className="text-white">Simulations :</strong> les résultats sont indicatifs et ne constituent pas un devis contractuel. Un devis définitif est établi après étude technique.</p>
          <p><strong className="text-white">Aides :</strong> les montants sont estimatifs. L’éligibilité définitive dépend de la réglementation et des organismes compétents.</p>
          <p><strong className="text-white">Abonnement :</strong> l’accès à la plateforme est soumis à un abonnement mensuel selon le plan choisi. Résiliation possible à tout moment depuis l’espace facturation.</p>
          <p><strong className="text-white">Responsabilité :</strong> {branding.nomCommercial} ne peut être tenu responsable des décisions prises sur la base des simulations.</p>
          <p><strong className="text-white">Droit applicable :</strong> droit français. Tribunal compétent : Toulon.</p>
        </div>
      </div>
    </div>
  );
}
