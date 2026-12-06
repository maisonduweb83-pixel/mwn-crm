# Audit & Livraison â€” Maison du Web NumÃ©rique (Plateforme Ã‰nergie)

Date: 2026-11-30  
PÃ©rimÃ¨tre: audit du code prÃ©sent dans le workspace `aplication on'NIVA` (frontend React/Vite/TS, libs, Firebase draft SQL, config).  
MÃ©thode: inspection statique du code, schÃ©mas SQL du repo, routes, Ã©tats, calculs, et build local.

> **Statut global: NON FINALISÃ‰ pour production.** Le socle existe (auth, routing, simulations, prospects, PDF basique, admin, Firebase dual-mode partiel), mais plusieurs exigences critiques du cahier des charges ne sont pas implÃ©mentÃ©es bout en bout (signature Ã©lectronique probante, facturation conforme, emails transactionnels, consentements versionnÃ©s, moteur aides/tarifs serveur, audit serveur complet, tests E2E complets, RGPD complet).

## A. Audit

### Ã‰tat initial (constatÃ©)

| Domaine | Statut | Constats |
|---|---|---|
| Auth / routing | Partiellement fonctionnel | Firebase Auth + mode local dÃ©mo existent. `ProtectedRoute` prÃ©sent. Google OAuth prÃ©sent. RÃ´les `admin/commercial` cÃ´tÃ© front; RBAC serveur/Firestore Rules Ã  complÃ©ter sur schÃ©ma rÃ©el. |
| Simulateur | Partiellement fonctionnel | Wizard 6 Ã©tapes, calculs PV/PAC/ballon/gÃ©o/solaro, sauvegarde simulation/prospect. Manque consentement CGU explicite versionnÃ©, autosave robuste de brouillon, champs client/logement complets demandÃ©s, distinction simulation/proposition/devis. |
| Prospects / CRM | Partiellement fonctionnel | CRUD local/Firebase basique, statuts limitÃ©s, recherche/filtre simples. Manque statuts demandÃ©s complets, historique, notes/documents, dÃ©tection doublons robuste, rendez-vous qualifiÃ©s, relances. |
| Ventes | DÃ©fectueux / incomplet | Pas d'entitÃ© vente dÃ©diÃ©e. "Vente" dÃ©duite du statut prospect `signe`. Pas de validation explicite, pas d'anti double validation, pas d'annulation historisÃ©e. |
| Proposition commerciale | Absente | Pas de page proposition dÃ©diÃ©e post-simulation avec HT/TTC/TVA par ligne, aides confirmÃ©es/indicatives sÃ©parÃ©es, tableau 10/15/20/25 ans complet avec hypothÃ¨ses modifiables. |
| Signature Ã©lectronique | Absente | Aucun flux de signature probant. Pas de journal de preuve, version document, IP, prestataire. |
| PDF | Partiellement fonctionnel | `jsPDF` cÃ´tÃ© client, gÃ©nÃ©ration basique. Manque prÃ©visualisation, stockage Storage, rÃ©fÃ©rence unique, versioning, HT/TTC dÃ©taillÃ©, envoi email, archivage, gÃ©nÃ©ration serveur fiable. |
| Email | Absent | Aucun envoi transactionnel rÃ©el. Aucune gestion d'historique, erreur, piÃ¨ce jointe/lien sÃ©curisÃ©. |
| Facturation | Absente | Pas de factures/avoirs/acompte/solde, pas de numÃ©rotation serveur chronologique, pas de paiements, pas de mentions obligatoires complÃ¨tes. |
| Dashboard Direction | Partiellement fonctionnel | Compteurs basiques depuis donnÃ©es locales contexte. Manque filtres pÃ©riode/commercial/zone, dÃ©finitions KPI, sÃ©paration signÃ©/facturÃ©/encaissÃ©, donnÃ©es rÃ©elles Firebase agrÃ©gÃ©es. |
| Tarifs / aides | Partiellement fonctionnel | Tarifs/aides en localStorage avec catalogue simple. `aidesTotalesIndicatives()` additionne toutes aides actives (risque de surÃ©valuation). Tarifs PV partiellement codÃ©s par dÃ©faut. Pas de versionnement serveur complet ni propagation contrÃ´lÃ©e aux documents Ã©mis. |
| Carte | Partiellement fonctionnel | Composant carte prÃ©sent; Ã  vÃ©rifier filtres, permissions, gÃ©ocodage, marqueurs par type Ã©vÃ©nement, clic dÃ©tail complet. |
| Audit | DÃ©fectueux | `audit.ts` localStorage uniquement, cap 500, pas de Firebase `audit_logs`, pas de rÃ´le/rÃ©sultat/mÃ©tadonnÃ©es complÃ¨tes. `AuditLogViewer` affiche local uniquement. |
| Entreprise / branding | Partiellement fonctionnel | BrandingContext lit `companies` avec fallback. ParamÃ¨tres entreprise partiels; persistance Firebase Ã  aligner sur schÃ©ma rÃ©el. VidÃ©os de prÃ©sentation absentes. |
| RÃ´les / permissions | Partiellement fonctionnel | Frontend distingue admin/commercial. Firestore Rules draft repo diverge du schÃ©ma rÃ©el. Pas de preuve de policies complÃ¨tes sur toutes tables mÃ©tier. Secrets non Ã  exposer. |
| Firebase schÃ©ma | Ã€ sÃ©curiser / divergeant | `firebase/schema.sql` et `rls.sql` du repo sont des brouillons `societes/*`; le schÃ©ma rÃ©el auditÃ© utilise `companies/memberships/...`. Risque de confusion Ã©levÃ©. |
| Paddle | Partiellement fonctionnel | Checkout seat-based existe cÃ´tÃ© serveur/local; pas de webhooks complets, pas de confirmation serveur pour paiements client, pas de sÃ©paration abonnements/factures/paiements. |
| RGPD | Partiellement fonctionnel | Export/suppression local basique. Manque registre consentements, rÃ©tention, demandes RGPD, URLs signÃ©es documents, minimisation accÃ¨s carte/journaux. |
| Tests | Insuffisant | Quelques tests unitaires existent (`aides.test.ts`, `simulation.test.ts`, etc.), e2e Playwright minimal. Pas de couverture du scÃ©nario bout-en-bout exigÃ©. |

### ProblÃ¨mes critiques prioritaires

1. **Aucune preuve de consentement/CGU versionnÃ©e** avant enregistrement dÃ©finitif lead.
2. **Aucune signature Ã©lectronique probante** ni journal de preuve.
3. **Aucune facturation conforme** (numÃ©rotation serveur, avoirs, statuts, mentions, immuabilitÃ©).
4. **Aucun envoi email transactionnel** cÃ´tÃ© serveur.
5. **Audit non fiable** (local uniquement, non serveur, incomplet).
6. **Aides calculÃ©es de faÃ§on trop permissive** (`aidesTotalesIndicatives` somme globale).
7. **Ventes non modÃ©lisÃ©es** comme entitÃ© mÃ©tier; statistiques dÃ©rivÃ©es fragiles.
8. **Divergence schÃ©ma repo vs schÃ©ma Firebase rÃ©el**.
9. **Secrets exposÃ©s dans conversation prÃ©cÃ©dente** (Ã  rotation manuelle immÃ©diate).

## B. Modifications techniques (cette itÃ©ration)

### Fichiers crÃ©Ã©s
- `docs/audit-livraison.md` â€” ce rapport dâ€™audit/livraison vivant.

### Fichiers modifiÃ©s
- `src/types.ts` â€” extension statuts prospect, ajout types consentement/rendez-vous/proposition/vente/facture/audit, champs simulation/client.
- `src/lib/audit.ts` â€” audit dual-mode local + Firebase (`audit_logs`) avec mÃ©tadonnÃ©es enrichies.
- `src/lib/db.ts` â€” mapping/persistance enrichis (champs client, consentement, statut, brouillon).
- `src/state/AppContext.tsx` â€” journalisation actions clÃ©s, autosave plus sÃ»r.
- `src/screens/admin/AuditLogViewer.tsx` â€” chargement async, affichage dÃ©tails/rÃ©sultat.
- `src/screens/Wizard.tsx` â€” sauvegarde brouillon, consentement CGU/contact explicite, validations renforcÃ©es.
- `src/lib/pdf.ts` â€” gÃ©nÃ©ration amÃ©liorÃ©e (rÃ©fÃ©rence, date, HT/TTC indicatifs, branding, hypothÃ¨ses).
- `src/screens/AdminDashboard.tsx` â€” KPI calculÃ©s sur donnÃ©es rÃ©elles visibles, libellÃ©s clarifiÃ©s.
- `src/screens/Prospects.tsx`, `src/screens/Activity.tsx` â€” compat nouveaux statuts.

### Migrations SQL
- Ã€ produire: migration alignÃ©e sur **schÃ©ma rÃ©el** (`companies`, `memberships`, `profiles`, `audit_logs`, etc.) pour consentements, rendez-vous, propositions, ventes, factures, documents, versions tarifs/aides. **Ne pas appliquer `firebase/schema.sql` draft tel quel.**

### Firestore Rules / sÃ©curitÃ©
- Ã€ complÃ©ter cÃ´tÃ© Firebase rÃ©el: policies par organisation/rÃ´le sur nouvelles tables; RPC/Cloud Functions SECURITY DEFINER pour actions sensibles (invitation, facture, signature, validation vente).

### Variables dâ€™environnement
- Existantes: `VITE_FIREBASE_*`, `VITE_DEMO_MODE`, Paddle vars.
- Ã€ ajouter (serveur): fournisseur email, prestataire signature, clÃ©s Paddle webhook secret, service role Firebase (server only).

## C. FonctionnalitÃ©s (Ã©tat aprÃ¨s cette itÃ©ration)

| FonctionnalitÃ© | Ã‰tat | Note |
|---|---|---|
| Audit log UI | Partiellement opÃ©rationnel | Lecture async; dual-mode local/Firebase si table compatible. |
| Consentement CGU/contact dans wizard | Partiellement opÃ©rationnel | UI + enregistrement dans simulation; preuve serveur/RGPD Ã  finaliser. |
| Brouillon simulation | Partiellement opÃ©rationnel | Sauvegarde sur progression; reprise par id existant. |
| PDF proposition | Partiellement opÃ©rationnel | AmÃ©liorÃ© cÃ´tÃ© client; pas de stockage serveur/signature/envoi. |
| Dashboard KPI | Partiellement opÃ©rationnel | BasÃ© sur donnÃ©es rÃ©elles du contexte; manque filtres avancÃ©s et entitÃ©s vente/facture dÃ©diÃ©es. |
| Statuts prospect Ã©tendus | Partiellement opÃ©rationnel | Compat ajoutÃ©e; workflow mÃ©tier complet Ã  finaliser. |
| Signature Ã©lectronique | Non terminÃ©e | NÃ©cessite prestataire/config externe. |
| Facturation conforme | Non terminÃ©e | NÃ©cessite modÃ¨le serveur + numÃ©rotation transactionnelle. |
| Email transactionnel | Non terminÃ©e | NÃ©cessite provider + Cloud Function. |
| Tests bout-en-bout cahier des charges | Non terminÃ©s | Ã€ complÃ©ter aprÃ¨s implÃ©mentations mÃ©tier. |

## D. Tests

### ExÃ©cutÃ©s
- `npm run build` â€” Ã  exÃ©cuter aprÃ¨s modifications de cette itÃ©ration (voir journal de livraison).
- Tests unitaires existants non tous rejouÃ©s dans cet audit statique.

### Restants / bloquants
- ScÃ©nario E2E 21 Ã©tapes du cahier des charges.
- Tests Firestore Rules multi-tenant sur schÃ©ma rÃ©el.
- Tests signature/facturation/paiement (nÃ©cessitent config externe).
- Tests mobile/accessibilitÃ©.

## E. Configuration restante (actions manuelles)

1. **Rotation secrets**: rÃ©voquer clÃ©s Firebase service/Resend exposÃ©es prÃ©cÃ©demment; changer mots de passe test.
2. **Firebase**: aligner migrations sur schÃ©ma rÃ©el `companies/memberships`; appliquer tables manquantes (consentements, rendez-vous, propositions, ventes, factures, paiements, versions, documents metadata, videos, audit enrichi).
3. **Firestore Rules/RPC**: policies par organisation/rÃ´le; RPC SECURITY DEFINER pour numÃ©rotation facture, validation vente, acceptation invitation, journal audit.
4. **Email**: configurer fournisseur transactionnel (Resend/SMTP) via Cloud Function; jamais de clÃ© cÃ´tÃ© frontend.
5. **Signature**: intÃ©grer prestataire (Yousign/DocuSign/Universign selon besoin) avec preuves, webhook, stockage document final.
6. **Paddle**: webhooks signÃ©s, sÃ©paration abonnement SaaS / paiements clients; mode test uniquement avant validation.
7. **RGPD**: politique de rÃ©tention, procÃ©dure demandes, DPA/sous-traitants, registre traitements.

## F. Livraison

- Code source: prÃ©sent dans workspace.
- Rapport: ce fichier.
- `.env.example`: prÃ©sent (Ã  complÃ©ter selon intÃ©grations serveur retenues).
- Documentation dÃ©ploiement: `docs/deploiement.md` existant; Ã  mettre Ã  jour aprÃ¨s migrations rÃ©elles.
- Sauvegarde/restauration: Ã  documenter avec procÃ©dures Firebase/PITR avant mise en production.

## CritÃ¨re final de rÃ©ussite

**Non atteint.** Le scÃ©nario bout-en-bout 21 Ã©tapes nâ€™est pas encore validÃ©. Les fondations sont amÃ©liorÃ©es, mais les blocs signature probante, facturation conforme, email transactionnel, entitÃ©s ventes/factures/rendez-vous serveur et tests complets restent Ã  finaliser.
