# Maison du Web Numérique

Plateforme SaaS multi-tenant de CRM, simulation énergétique, chiffrage commercial et gestion des équipes terrain.

## Philosophie

- **La complexité est dans le moteur.** L'utilisateur ne doit jamais la voir.
- **La simplicité est dans l'interface.** Un commercial débutant doit pouvoir utiliser l'application sans formation.

Règles absolues :

1. Quatre boutons maximum sur l'accueil commercial.
2. Pas de menus techniques visibles.
3. Une question à la fois lorsque c'est possible.
4. Les champs sont préremplis quand les informations existent.
5. Les calculs sont automatiques.
6. L'utilisateur doit toujours savoir quelle est la prochaine action.

## Démarrage rapide

```bash
npm install
npm run dev
```

Puis ouvrir http://localhost:5173

## Build de production

```bash
npm run build
npm run preview
```

## Déploiement (Module J)

Checklist complète : [`docs/deploiement.md`](docs/deploiement.md)

Points clés :

- Variables d'environnement : `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` (`.env.production.example`).
- Déploiement Vercel : `vercel.json` fourni (build Vite, output `dist`, rewrite SPA, headers SW).
- PWA : service worker (`public/sw.js`, cache `mdwn-v3`), manifest (`public/manifest.webmanifest`).
- HTTPS obligatoire pour l'activation du service worker.

## Fonctionnalités livrées (MVP)

- Écran d'accueil commercial : 4 boutons maximum.
- Parcours guidé de simulation en 6 étapes (client → logement → solutions → simulation → prix → finalisation).
- Moteur de simulation : photovoltaïque, PAC Air/Eau, PAC Air/Air, ballon thermodynamique.
- Résultats automatiques avec hypothèses affichées.
- Proposition commerciale : prix, options, aides, reste à charge.
- Enregistrement du dossier, envoi direction (email), génération PDF (jsPDF).
- Espace « Mes simulations », « Mes prospects », « Mon activité ».

## État actuel du projet

- Frontend : React 18 + TypeScript + Vite + Tailwind CSS v4.
- Stockage : localStorage (offline-first — les données sont persistées localement).
- Moteur : TypeScript pur (`src/lib/simulation.ts`).
- Génération PDF : jsPDF.

## Prochaines étapes

- Backend Supabase + PostgreSQL (authentification, RLS, multi-entreprise) — **Module A livré**.
- API tarifs / aides (administration) — **Modules E / H livrés**.
- Catalogue équipements — prévu.
- Tableau de bord direction — **Module D livré**.
- PWA (offline, synchronisation) — **Modules C / I livrés**.
- Tests automatisés (moteur) — **Module G livré**.
- Tests parcours + mise en production — **Module J livré**.
- Tests E2E parcours complet + aides — **Module J' livré** (2 E2E + 15 unitaires).
- Connexion réelle Supabase + santé backend + seed — **Module J'' livré**.
- Monitoring Sentry + ErrorBoundary + go-live checklist — **Module K livré**.
- Authentification + deux espaces (admin/commercial) + RLS — **Module L livré**.
- Admin CRUD (utilisateurs, commerciaux, zones) — **Module M livré**.
- Moteur thermique PAC — **Module N livré**.
- Catalogue équipements — **Module O livré**.
- PAC Air/Air multi-split + plan simplifié — **Module P livré**.
- Ballon thermodynamique + géothermie + solarothermie — **Module Q livré**.
- Projet mixte + comparateur énergétique + graphiques — **Module R livré**.
- Aides administrables (règles/barèmes) — **Module S livré**.
- Carte interactive prospects + secteurs — **Module T livré**.
- Mode hors connexion robuste + brouillons + conflits — **Module U livré**.
- Audit logs + historisation tarifaire — **Module V livré**.
- Données de démonstration complètes — **Module W livré**.
- OCR facture + autocomplétion adresse — **Module X livré**.
- Architecture multi-tenant — **Module Y livré**.
