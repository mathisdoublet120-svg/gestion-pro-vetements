# Resale Bot Pro

Bot Discord modulaire pour l'achat-revente de vêtements, conçu pour être relié à Gestion Pro Vêtements / Resale Studio.

## Pré-requis
- Node.js 20 ou supérieur
- Une application Discord créée dans le [Developer Portal](https://discord.com/developers/applications)
- Un projet Supabase partagé avec l'application mobile pour les commandes de stock et de statistiques

## Installation
1. Copier `.env.example` vers `.env`.
2. Renseigner `DISCORD_TOKEN` et `DISCORD_APPLICATION_ID`.
3. Pour les tests, renseigner `DISCORD_GUILD_ID` avec l'identifiant du serveur de test.
4. Depuis ce dossier : `npm install`
5. Enregistrer les commandes : `npm run register`
6. Démarrer le bot : `npm start`

## Variables Supabase nécessaires pour /stock et /stats
- `SUPABASE_URL` : URL du projet Supabase.
- `SUPABASE_SERVICE_ROLE_KEY` : clé serveur **secret/service_role**, à conserver uniquement dans les variables privées de Wispbyte.
- `SUPABASE_USER_ID` : UUID de l'utilisateur de l'application dont la ligne `workspaces` contient les données.

La clé service role ne doit jamais être ajoutée à GitHub dans un fichier, à l'application mobile, ni partagée dans un message. Si l'UUID n'est pas encore disponible, les commandes locales restent utilisables, mais `/stock` et `/stats` ne peuvent pas lire les données partagées.

## Commandes
- `/ping` : vérifie que le bot répond.
- `/marge achat:<€> revente:<€> frais:<€>` : calcule le bénéfice estimé.
- `/objectif` : affiche l'objectif mensuel (3 000 € par défaut).
- `/stock` : lit le stock synchronisé.
- `/stats` : lit les statistiques du mois.

## Sécurité
- Ne jamais committer le fichier `.env`.
- Ne jamais placer `SUPABASE_SERVICE_ROLE_KEY` dans l'application Expo.
- N'accorder au bot que les permissions Discord nécessaires.
- Les connecteurs de places de marché seront ajoutés uniquement via des API, flux ou moyens d'accès autorisés. Pas de contournement de protections ni d'achat automatique.

Le bot ne collecte pas encore d'annonces automatiquement ; les fonctions de recherche d'annonces nécessitent des sources autorisées et une intégration dédiée.
