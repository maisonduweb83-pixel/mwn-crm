# Mise en production â€” Maison du Web NumÃ©rique

ProcÃ©dure et checklist de mise en production du MVP.

## 1. PrÃ©requis

- Node.js 18 ou supÃ©rieur.
- Projet Firebase opÃ©rationnel (schÃ©ma : `firebase/schema.sql`, Firestore Rules : `firebase/rls.sql`).

## 2. VÃ©rifications avant le build

```bash
npm test        # 10 tests unitaires moteur
npm run build   # build de production â†’ dist/
npm run preview # http://localhost:4173
```

## 3. Variables d'environnement (production)

| Variable | Description |
|---|---|
| `VITE_FIREBASE_*` | Configuration Firebase web (voir `.env.production.example`) |
| `VITE_FIREBASE_API_KEY` | ClÃ© anon du projet Firebase |

En production, renseigner via le dashboard de l'hÃ©bergeur (Vercel/Netlify) ou via un fichier `.env.production` (git-ignorÃ©).

## 4. DÃ©ploiement

### Vercel (recommandÃ©)

- Framework preset : **Vite**
- Build command : `npm run build`
- Output directory : `dist`
- `vercel.json` fourni : rewrite SPA + headers cache pour le service worker.

```bash
npm i -g vercel
vercel        # dÃ©ploiement preview
vercel --prod # dÃ©ploiement production
```

### Domaine

- Domaine commercial (ex. `maisonduweb.fr`) â†’ ajouter dans les paramÃ¨tres du projet Vercel.
- HTTPS activÃ© automatiquement (Let's Encrypt).
- Mettre Ã  jour l'URL Firebase si nÃ©cessaire (auth, redirect).

### Alternative Netlify / auto-hÃ©bergement

- Publish directory : `dist`
- Redirect : tout chemin â†’ `/index.html` (SPA)
- Header pour `/sw.js` : `Cache-Control: no-cache, no-store, must-revalidate`

## 5. PWA et HTTPS

- Le service worker (`public/sw.js`) nÃ©cessite un contexte sÃ©curisÃ© (HTTPS) et une portÃ©e valide.
- Sur un domaine HTTPS (et non en `localhost`) le service worker s'active.
- Cache invalidÃ© via le nommage du cache (`mdwn-v3`).

## 6. Backend Firebase (production)

### Ã‰tapes de connexion rÃ©elle

1. CrÃ©er le projet Firebase (rÃ©gion Europe).
2. SQL Editor â†’ exÃ©cuter dans l'ordre :
   - `firebase/schema.sql`
   - `firebase/rls.sql`
   - (optionnel dÃ©mo) `firebase/seed.sql`
3. Renseigner les variables `VITE_FIREBASE_*` (`.env.production` ou dashboard hÃ©bergeur).
4. Rebuild + redÃ©ployer : `npm run build`.
5. VÃ©rifier dans l'espace direction (`#/direction`) â†’ carte Â« Connexion backend Â» â†’ Â« Tester la connexion Â».

### Notes importantes

- `societe_id` / `commercial_id` sont **nullable** pour le MVP mono-tenant.
- Les politiques Firestore Rules sont **strictes** : en production multi-tenant, brancher Firebase Auth (email/mot de passe) pour que `auth.jwt()` soit peuplÃ©.
- En mode dÃ©mo mono-utilisateur sans auth, dÃ©sactiver temporairement la Firestore Rules : `alter table simulations disable row level security;` (dev uniquement).
- La clÃ© `anon` est exposÃ©e cÃ´tÃ© client â€” attendu, les donnÃ©es restent protÃ©gÃ©es par Firestore Rules.
- Le health check est implÃ©mentÃ© dans `src/lib/firebase.ts` (`testFirebaseConnection`).

## 7. Monitoring et observabilitÃ©

### Configuration Sentry (optionnel mais recommandÃ©)

1. CrÃ©er un projet Sentry (React).
2. Renseigner `VITE_SENTRY_DSN` (`.env.production` ou dashboard hÃ©bergeur).
3. Rebuild + redÃ©ployer. L'initialisation est conditionnelle (`src/lib/monitoring.ts`).

### Composant ErrorBoundary

- `src/components/ErrorBoundary.tsx` capture les erreurs React et les remonte Ã  Sentry (si configurÃ©) ou Ã  la console.
- Affiche un Ã©cran de repli simple avec bouton Â« Recharger Â».

### Checklist go-live

- [ ] `npm test` (15) + `npm run test:e2e` (2) verts.
- [ ] `npm run build` vert.
- [ ] Variables env prod renseignÃ©es (Firebase + Sentry).
- [ ] SchÃ©ma Firebase appliquÃ© (+ Firestore Rules).
- [ ] Domaine + HTTPS actifs.
- [ ] Service worker actif sur le domaine prod.
- [ ] Test hors connexion (mode avion) puis reconnexion + sync.
- [ ] Test du parcours complet sur le domaine prod.
- [ ] VÃ©rifier l'absence d'erreurs dans Sentry aprÃ¨s 24 h.

### Post-lancement

- [ ] Tester le mode hors connexion (avion) â†’ donnÃ©es locales persistÃ©es.
- [ ] Reconnexion â†’ synchronisation automatique (`src/lib/sync.ts`).
- [ ] Backup localStorage (export) avant le go-live.
- [ ] Validation finale du parcours complet (Module J' : tests E2E).

## 9. Fichiers clÃ©s

| RÃ´le | Fichier |
|---|---|
| Build | `npm run build` |
| Service worker | `public/sw.js` |
| Manifest PWA | `public/manifest.webmanifest` |
| Variables env | `.env.production` (git-ignorÃ©), cf. `.env.example` / `.env.production.example` |
| DÃ©ploiement | `vercel.json` |
| Backend | `firebase/schema.sql`, `firebase/rls.sql` |

