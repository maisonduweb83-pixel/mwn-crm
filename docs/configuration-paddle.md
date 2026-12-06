# Configuration Paddle locale

Ne placez jamais une cle API Paddle, un secret de webhook ou un token superuser dans une variable `VITE_*`, un fichier suivi par Git ou une conversation.

## Preparation locale

1. Revoquez toute cle API qui aurait ete partagee dans un chat ou un ticket, puis creez une nouvelle cle dans le tableau de bord Paddle.
2. Copiez `server/.env.example` vers `server/.env.local`. Ce fichier est ignore par Git.
3. Renseignez les valeurs cote serveur :
   - `PADDLE_API_KEY`
   - `PADDLE_WEBHOOK_SECRET`
   - `PB_SUPERUSER_TOKEN`
   - `POCKETBASE_URL`
   - `PADDLE_ENVIRONMENT=sandbox` pour commencer.
4. Dans `.env.local` a la racine, configurez le endpoint du serveur local :

   ```text
   VITE_PADDLE_CHECKOUT_ENDPOINT=http://localhost:4242/create-checkout-session
   ```

5. Lancez `npm run server:paddle`, puis Vite dans un autre terminal. L'API du checkout est sur le port 4242.
6. Dans Paddle Sandbox, configurez le webhook `http://localhost:4242/paddle/webhook` uniquement si Paddle peut joindre le serveur local via un tunnel de test. Pour une validation webhook locale, utilisez un endpoint de developpement accessible et HTTPS.
7. Testez le checkout avec une transaction Sandbox et verifiez le changement d'abonnement dans PocketBase.

Le serveur exige Node.js 22.9 ou plus recent pour charger `server/.env.local`. La cle API et le token PocketBase restent uniquement cote serveur.

## Production

En production, configurez les memes variables secretes dans l'environnement du serveur, avec une URL publique HTTPS pour le checkout et le webhook. Ne configurez pas le token superuser dans le frontend. Passez a `PADDLE_ENVIRONMENT=production` uniquement apres validation Sandbox.
