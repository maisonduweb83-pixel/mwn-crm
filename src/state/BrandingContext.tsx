import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { loadBranding, saveBranding, resolveLogoSize, LOGO_SIZE_PRESETS, type SocieteParametres } from '../lib/branding';
import { pb, isPocketBaseConfigured } from '../lib/pb';
import { useAuth } from './AuthContext';

interface BrandingContextValue { branding: SocieteParametres; setBranding: (b: SocieteParametres) => void; loading: boolean; }
const BrandingContext = createContext<BrandingContextValue | null>(null);

export function BrandingProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [branding, setBrandingState] = useState<SocieteParametres>(() => loadBranding());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const companyId = user?.companyId ?? user?.societeId;
      if (isPocketBaseConfigured && companyId) {
        try {
          const d: any = await pb.collection('companies').getOne(companyId);
          if (!cancelled && d) {
            const b: SocieteParametres = {
              ...loadBranding(), societeId: companyId,
              nomCommercial: d.name ?? d.nomCommercial ?? loadBranding().nomCommercial,
              adresse: d.adresse ?? '', codePostal: d.codePostal ?? '', ville: d.ville ?? '',
              telephone: d.telephone ?? '', email: d.email ?? '', siteWeb: d.siteWeb ?? '',
              couleurPrimaire: d.couleurPrimaire ?? '#2563EB', couleurSecondaire: d.couleurSecondaire ?? '#0F172A',
              logoUrl: d.logoUrl ?? '', logoPosition: d.logoPosition ?? 'top-left',
              logoSize: resolveLogoSize({ logoSize: d.logoSize, logoWidth: d.logoWidth }),
              logoWidth: typeof d.logoWidth === 'number' ? d.logoWidth : LOGO_SIZE_PRESETS[resolveLogoSize({ logoSize: d.logoSize, logoWidth: d.logoWidth })].width,
              logoMargin: typeof d.logoMargin === 'number' ? d.logoMargin : LOGO_SIZE_PRESETS[resolveLogoSize({ logoSize: d.logoSize, logoWidth: d.logoWidth })].margin,
              siret: d.siret, tvaIntracom: d.tvaIntracom, formeJuridique: d.formeJuridique, capitalSocial: d.capitalSocial, rcs: d.rcs, iban: d.iban, bic: d.bic,
              mentionsLegales: d.mentionsLegales, conditionsPaiement: d.conditionsPaiement, penalitesRetard: d.penalitesRetard, indemniteRecouvrement: d.indemniteRecouvrement, conditionsDevis: d.conditionsDevis,
              texteConsentementContact: d.texteConsentementContact ?? '', imageUrl1: d.imageUrl1 ?? '', imageUrl2: d.imageUrl2 ?? '', imageUrl3: d.imageUrl3 ?? '', videoUrl1: d.videoUrl1 ?? '', videoUrl2: d.videoUrl2 ?? '', videoUrl3: d.videoUrl3 ?? '',
              imageZone1: d.imageZone1 ?? 'none', imageZone2: d.imageZone2 ?? 'none', imageZone3: d.imageZone3 ?? 'none', videoZone1: d.videoZone1 ?? 'none', videoZone2: d.videoZone2 ?? 'none', videoZone3: d.videoZone3 ?? 'none',
              videoPage1: (['none','1','2','3','4','5','6'].includes(String(d.videoPage1)) ? String(d.videoPage1) : 'none') as any,
              videoPage2: (['none','1','2','3','4','5','6'].includes(String(d.videoPage2)) ? String(d.videoPage2) : 'none') as any,
              videoPage3: (['none','1','2','3','4','5','6'].includes(String(d.videoPage3)) ? String(d.videoPage3) : 'none') as any,
              simulationMediaSide: (d.simulationMediaSide === 'left' ? 'left' : 'right') as 'left' | 'right',
              simulationPartnersSide: ((d.simulationPartnersSide === 'left' || d.simulationPartnersSide === 'right') ? d.simulationPartnersSide : (d.simulationMediaSide === 'left' ? 'left' : 'right')) as 'left' | 'right',
              simulationPartnersSize: ((['small','medium','large'].includes(String(d.simulationPartnersSize))) ? d.simulationPartnersSize : 'medium') as 'small' | 'medium' | 'large',
              simulationVideoSide: ((d.simulationVideoSide === 'left' || d.simulationVideoSide === 'right') ? d.simulationVideoSide : (d.simulationMediaSide === 'left' ? 'left' : 'right')) as 'left' | 'right',
              simulationVideoSize: ((['small','medium','large'].includes(String(d.simulationVideoSize))) ? d.simulationVideoSize : 'medium') as 'small' | 'medium' | 'large',
            };
            setBrandingState(b); saveBranding(b);
          }
        } catch { /* keep local */ }
      }
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user?.companyId, user?.societeId]);

  const setBranding = (b: SocieteParametres) => {
    setBrandingState(b); saveBranding(b);
    const companyId = user?.companyId ?? user?.societeId;
    if (isPocketBaseConfigured && companyId) {
      const payload: any = { name: b.nomCommercial, nomCommercial: b.nomCommercial, adresse: b.adresse, codePostal: b.codePostal, ville: b.ville, telephone: b.telephone, email: b.email, siteWeb: b.siteWeb, couleurPrimaire: b.couleurPrimaire, couleurSecondaire: b.couleurSecondaire ?? '#0F172A', logoUrl: b.logoUrl, logoPosition: b.logoPosition ?? 'top-left', logoSize: resolveLogoSize(b), logoWidth: b.logoWidth ?? LOGO_SIZE_PRESETS[resolveLogoSize(b)].width, logoMargin: b.logoMargin ?? LOGO_SIZE_PRESETS[resolveLogoSize(b)].margin, siret: b.siret ?? '', tvaIntracom: b.tvaIntracom ?? '', formeJuridique: b.formeJuridique ?? '', capitalSocial: b.capitalSocial ?? '', rcs: b.rcs ?? '', iban: b.iban ?? '', bic: b.bic ?? '', mentionsLegales: b.mentionsLegales ?? '', conditionsPaiement: b.conditionsPaiement ?? '', penalitesRetard: b.penalitesRetard ?? '', indemniteRecouvrement: b.indemniteRecouvrement ?? '', conditionsDevis: b.conditionsDevis ?? '', texteConsentementContact: b.texteConsentementContact ?? '', imageUrl1: b.imageUrl1 ?? '', imageUrl2: b.imageUrl2 ?? '', imageUrl3: b.imageUrl3 ?? '', videoUrl1: b.videoUrl1 ?? '', videoUrl2: b.videoUrl2 ?? '', videoUrl3: b.videoUrl3 ?? '', imageZone1: b.imageZone1 ?? 'none', imageZone2: b.imageZone2 ?? 'none', imageZone3: b.imageZone3 ?? 'none', videoZone1: b.videoZone1 ?? 'none', videoZone2: b.videoZone2 ?? 'none', videoZone3: b.videoZone3 ?? 'none', videoPage1: b.videoPage1 ?? 'none', videoPage2: b.videoPage2 ?? 'none', videoPage3: b.videoPage3 ?? 'none', simulationMediaSide: b.simulationMediaSide ?? 'right', simulationPartnersSide: b.simulationPartnersSide ?? b.simulationMediaSide ?? 'right', simulationPartnersSize: b.simulationPartnersSize ?? 'medium', simulationVideoSide: b.simulationVideoSide ?? b.simulationMediaSide ?? 'right', simulationVideoSize: b.simulationVideoSize ?? 'medium', updatedAt: Date.now() };
      void pb.collection('companies').update(companyId, payload).catch(async () => { try { await pb.collection('companies').create({ id: companyId, ...payload }); } catch (e) { console.warn('[MDWN] save branding pb:', e); } });
    }
  };

  useEffect(() => {
    const base = branding.nomCommercial || 'Mon organisation';
    const applyTitle = () => { document.title = window.location.hash === '#/landing' ? `${base} — Proposition commerciale` : `${base} — Espace de gestion`; };
    applyTitle(); window.addEventListener('hashchange', applyTitle); return () => window.removeEventListener('hashchange', applyTitle);
  }, [branding.nomCommercial]);

  return <BrandingContext.Provider value={{ branding, setBranding, loading }}>{children}</BrandingContext.Provider>;
}
export function useBranding(): BrandingContextValue { const ctx = useContext(BrandingContext); if (!ctx) throw new Error('useBranding doit être utilisé dans BrandingProvider'); return ctx; }
