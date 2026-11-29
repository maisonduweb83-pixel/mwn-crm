import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { loadBranding, saveBranding, type SocieteParametres } from '../lib/branding';
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from './AuthContext';

interface BrandingContextValue {
  branding: SocieteParametres;
  setBranding: (b: SocieteParametres) => void;
  loading: boolean;
}

const BrandingContext = createContext<BrandingContextValue | null>(null);

export function BrandingProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [branding, setBrandingState] = useState<SocieteParametres>(() => loadBranding());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (isSupabaseConfigured && (user?.companyId || user?.societeId)) {
        const sb = getSupabaseClient();
        const companyId = user.companyId ?? user.societeId;
        if (sb && companyId) {
          try {
            // Schéma réel: companies (fallback: societe_parametres pour compat)
            let b: SocieteParametres | null = null;
            const { data: company } = await sb.from('companies').select('id,name').eq('id', companyId).maybeSingle();
            if (company) {
              b = {
                societeId: companyId,
                nomCommercial: company.name || loadBranding().nomCommercial,
                adresse: '',
                codePostal: '',
                ville: '',
                telephone: '',
                email: '',
                siteWeb: '',
                couleurPrimaire: '#2563EB',
                logoUrl: '',
              };
            } else {
              const { data } = await sb.from('societe_parametres').select('*').eq('societe_id', companyId).maybeSingle();
              if (data) {
                b = {
                  societeId: companyId,
                  nomCommercial: data.nom_commercial || loadBranding().nomCommercial,
                  adresse: data.adresse || '',
                  codePostal: data.code_postal || '',
                  ville: data.ville || '',
                  telephone: data.telephone || '',
                  email: data.email || '',
                  siteWeb: data.site_web || '',
                  couleurPrimaire: data.couleur_primaire || '#2563EB',
                  logoUrl: data.logo_url || '',
                };
              }
            }
            if (b && !cancelled) {
              setBrandingState(b);
              saveBranding(b);
            }
          } catch {
            // keep local
          }
        }
      }
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user]);

  const setBranding = (b: SocieteParametres) => {
    setBrandingState(b);
    saveBranding(b);
  };

  useEffect(() => {
    const base = 'Maison du Web Numérique';
    const tenantTitle =
      branding.nomCommercial === base
        ? `${base} — Plateforme SaaS pour installateurs énergétiques`
        : `${branding.nomCommercial} — ${base}`;
    const applyTitle = () => {
      document.title =
        window.location.hash === '#/landing'
          ? `${base} — Chiffrez, simulez et signez chez le client`
          : tenantTitle;
    };
    applyTitle();
    window.addEventListener('hashchange', applyTitle);
    return () => window.removeEventListener('hashchange', applyTitle);
  }, [branding.nomCommercial]);

  return <BrandingContext.Provider value={{ branding, setBranding, loading }}>{children}</BrandingContext.Provider>;
}

export function useBranding(): BrandingContextValue {
  const ctx = useContext(BrandingContext);
  if (!ctx) throw new Error('useBranding doit être utilisé dans BrandingProvider');
  return ctx;
}
