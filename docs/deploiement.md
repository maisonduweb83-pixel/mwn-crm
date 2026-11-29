# Mise en production — Maison du Web Numérique

Procédure et checklist de mise en production du MVP.

## 1. Prérequis

- Node.js 18 ou supérieur.
- Projet Supabase opérationnel (schéma : `supabase/schema.sql`, RLS : `supabase/rls.sql`).

## 2. Vérifications avant le build

```bash
npm test        # 10 tests unitaires moteur
npm run build   # build de production → dist/
npm run preview # http://localhost:4173
```

## 3. Variables d'environnement (production)

| Variable | Description |
|---|---|
| `VITE_SUPABASE_URL` | URL du projet Supabase (ex. `https://xxxxxxx.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | Clé anon du projet Supabase |

En production, renseigner via le dashboard de l'hébergeur (Vercel/Netlify) ou via un fichier `.env.production` (git-ignoré).

## 4. Déploiement

### Vercel (recommandé)

- Framework preset : **Vite**
- Build command : `npm run build`
- Output directory : `dist`
- `vercel.json` fourni : rewrite SPA + headers cache pour le service worker.

```bash
npm i -g vercel
vercel        # déploiement preview
vercel --prod # déploiement production
```

### Domaine

- Domaine commercial (ex. `maisonduweb.fr`) → ajouter dans les paramètres du projet Vercel.
- HTTPS activé automatiquement (Let's Encrypt).
- Mettre à jour l'URL Supabase si nécessaire (auth, redirect).

### Alternative Netlify / auto-hébergement

- Publish directory : `dist`
- Redirect : tout chemin → `/index.html` (SPA)
- Header pour `/sw.js` : `Cache-Control: no-cache, no-store, must-revalidate`

## 5. PWA et HTTPS

- Le service worker (`public/sw.js`) nécessite un contexte sécurisé (HTTPS) et une portée valide.
- Sur un domaine HTTPS (et non en `localhost`) le service worker s'active.
- Cache invalidé via le nommage du cache (`mdwn-v3`).

## 6. Backend Supabase (production)

### Étapes de connexion réelle

1. Créer le projet Supabase (région Europe).
2. SQL Editor → exécuter dans l'ordre :
   - `supabase/schema.sql`
   - `supabase/rls.sql`
   - (optionnel démo) `supabase/seed.sql`
3. Renseigner `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY` (`.env.production` ou dashboard hébergeur).
4. Rebuild + redéployer : `npm run build`.
5. Vérifier dans l'espace direction (`#/direction`) → carte « Connexion backend » → « Tester la connexion ».

### Notes importantes

- `societe_id` / `commercial_id` sont **nullable** pour le MVP mono-tenant.
- Les politiques RLS sont **strictes** : en production multi-tenant, brancher Supabase Auth (email/mot de passe) pour que `auth.jwt()` soit peuplé.
- En mode démo mono-utilisateur sans auth, désactiver temporairement la RLS : `alter table simulations disable row level security;` (dev uniquement).
- La clé `anon` est exposée côté client — attendu, les données restent protégées par RLS.
- Le health check est implémenté dans `src/lib/supabase.ts` (`testSupabaseConnection`).

## 7. Monitoring et observabilité

### Configuration Sentry (optionnel mais recommandé)

1. Créer un projet Sentry (React).
2. Renseigner `VITE_SENTRY_DSN` (`.env.production` ou dashboard hébergeur).
3. Rebuild + redéployer. L'initialisation est conditionnelle (`src/lib/monitoring.ts`).

### Composant ErrorBoundary

- `src/components/ErrorBoundary.tsx` capture les erreurs React et les remonte à Sentry (si configuré) ou à la console.
- Affiche un écran de repli simple avec bouton « Recharger ».

### Checklist go-live

- [ ] `npm test` (15) + `npm run test:e2e` (2) verts.
- [ ] `npm run build` vert.
- [ ] Variables env prod renseignées (Supabase + Sentry).
- [ ] Schéma Supabase appliqué (+ RLS).
- [ ] Domaine + HTTPS actifs.
- [ ] Service worker actif sur le domaine prod.
- [ ] Test hors connexion (mode avion) puis reconnexion + sync.
- [ ] Test du parcours complet sur le domaine prod.
- [ ] Vérifier l'absence d'erreurs dans Sentry après 24 h.

### Post-lancement

- [ ] Tester le mode hors connexion (avion) → données locales persistées.
- [ ] Reconnexion → synchronisation automatique (`src/lib/sync.ts`).
- [ ] Backup localStorage (export) avant le go-live.
- [ ] Validation finale du parcours complet (Module J' : tests E2E).

## 9. Fichiers clés

| Rôle | Fichier |
|---|---|
| Build | `npm run build` |
| Service worker | `public/sw.js` |
| Manifest PWA | `public/manifest.webmanifest` |
| Variables env | `.env.production` (git-ignoré), cf. `.env.example` / `.env.production.example` |
| Déploiement | `vercel.json` |
| Backend | `supabase/schema.sql`, `supabase/rls.sql` |
