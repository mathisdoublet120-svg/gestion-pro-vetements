# Resale Bot Pro — passerelle d'annonces

Cette passerelle reçoit uniquement des annonces provenant d'une source de données dont l'utilisation est autorisée par la plateforme concernée.

## Configuration Wispbyte

Ajouter une variable d'environnement :
- `INGEST_SECRET` : secret aléatoire d'au moins 24 caractères. Ne jamais le publier ni le transmettre dans Discord.
- `INGEST_PORT` : facultatif. Par défaut, le bot utilise `PORT` fourni par l'hébergeur, sinon 3000.

Redémarrer le bot après configuration. Si `INGEST_SECRET` est absent, la passerelle reste désactivée.

## Routes

- `GET /health` : vérifie que le serveur HTTP répond.
- `POST /webhook/announcements` : reçoit une annonce JSON. Authentification obligatoire via l'en-tête `x-ingest-secret`.

## Format JSON attendu

```json
{
  "platform": "Vinted",
  "title": "Polaire Patagonia",
  "price": 18,
  "resale_estimate": 45,
  "fees": 3,
  "listing_url": "https://www.vinted.fr/items/123456789",
  "image_url": "https://example.com/photo.jpg"
}
```

Champs requis : `platform` (Vinted ou Leboncoin), `title`, `price`, `listing_url`.
Champs facultatifs : `resale_estimate`, `fees`, `profit`, `score`, `recommendation`, `image_url`.

La passerelle valide les données, refuse les requêtes non authentifiées, limite la charge utile à 256 Ko, évite les doublons par URL et enregistre les annonces dans `public.resale_opportunities`.

## Limites actuelles

Cette passerelle est une entrée technique, pas un collecteur d'annonces. Elle ne recherche pas elle-même Vinted ou Leboncoin et ne garantit aucune couverture. Un fournisseur/API autorisé doit être choisi et configuré séparément avant de recevoir de vraies annonces.
