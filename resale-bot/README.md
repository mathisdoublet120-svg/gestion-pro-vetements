# Resale Bot Pro

Bot Discord modulaire pour l'achat-revente de vêtements, conçu pour être relié à Gestion Pro Vêtements / Resale Studio.

## Pré-requis
- Node.js 20 ou supérieur
- Une application Discord créée dans le [Developer Portal](https://discord.com/developers/applications)
- (Étape suivante) un projet Supabase partagé avec l'application mobile

## Installation
1. Copier `.env.example` vers `.env`.
2. Renseigner `DISCORD_TOKEN` et `DISCORD_APPLICATION_ID`.
3. Pour les tests, renseigner `DISCORD_GUILD_ID` avec l'identifiant du serveur de test.
4. Depuis ce dossier : `npm install`
5. Enregistrer les commandes : `npm run register`
6. Démarrer le bot : `npm start`

## Commandes initiales
- `/ping` : vérifie que le bot répond.
- `/marge achat:<€> revente:<€> frais:<€>` : calcule le bénéfice estimé.
- `/objectif` : affiche l'objectif mensuel (3 000 € par défaut).

## Sécurité
- Ne jamais committer le fichier `.env`.
- Ne jamais placer `SUPABASE_SERVICE_ROLE_KEY` dans l'application Expo.
- N'accorder au bot que les permissions Discord nécessaires.
- Les connecteurs de places de marché seront ajoutés uniquement via des API, flux ou moyens d'accès autorisés. Pas de contournement de protections ni d'achat automatique.

## Feuille de route
1. Bot Discord et commandes de base.
2. Schéma de données partagé et synchronisation avec l'application mobile.
3. Connecteurs de sources autorisées (multi-sources).
4. Filtres de recherche, dédoublonnage et alertes.
5. Tableau de bord, statistiques et tests de bout en bout.

Le bot ne collecte pas encore d'annonces automatiquement et ne synchronise pas encore les données de l'application. Ces fonctions nécessitent la configuration du backend partagé et des accès aux sources.
