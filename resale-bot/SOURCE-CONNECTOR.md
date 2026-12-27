# Resale Bot Pro — connecteur de sources autorisées

## Rôle

Ce connecteur reçoit des annonces transmises par une API, un export ou un flux dont l'utilisation est autorisée par son fournisseur. Il ne contourne pas les protections des marketplaces et ne scrape pas Vinted ou Leboncoin.

## Endpoint

`POST /webhook/announcements`

En-têtes obligatoires :

- `Content-Type: application/json`
- `x-ingest-secret: <INGEST_SECRET>`

Le bot affiche l'URL HTTPS publique avec la commande Discord `/source`, après démarrage du tunnel.

## Format JSON

```json
{
  "platform": "Vinted",
  "title": "Polaire zippée marque modèle taille",
  "price": 18,
  "resale_estimate": 45,
  "fees": 2,
  "listing_url": "https://www.vinted.fr/items/1234567890",
  "image_url": "https://example.com/image.jpg"
}
```

Champs requis : `platform` (Vinted ou Leboncoin), `title`, `price` (prix demandé), `resale_estimate` (estimation issue d'une source fiable), `listing_url` (URL HTTP(S) de l'annonce).

Champs facultatifs : `fees`, `image_url`.

## Traitement

1. Vérification du secret, du format et des champs.
2. Calcul du bénéfice, de la marge, du score et de la recommandation.
3. Application des recherches personnalisées actives.
4. Enregistrement dans `public.resale_opportunities` avec déduplication par utilisateur + URL.
5. Alerte Discord si une nouvelle opportunité est acceptée.
6. Affichage dans l'application Resale Bot Pro après actualisation.

Aucun achat ni ajout au stock n'est automatique.

## Configuration hébergement

- `INGEST_SECRET` : secret aléatoire long (au moins 24 caractères).
- `NGROK_AUTHTOKEN` : nécessaire pour publier l'endpoint HTTPS via le tunnel déjà prévu.
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_USER_ID` : accès d'écriture du moteur.
- `DISCORD_TOKEN` et éventuellement `DISCORD_ALERT_CHANNEL_ID`.

La commande Discord `/source` indique si l'URL publique est active. `/test-webhook` vérifie l'authentification, l'enregistrement et la déduplication.

## Limite importante

La passerelle est prête, mais elle n'est pas à elle seule une source d'annonces. Il faut connecter un fournisseur/API/flux qui autorise la redistribution des données et fournit le prix d'annonce et le lien source. Ne pas inventer le prix de revente ni utiliser un scraping non autorisé.
