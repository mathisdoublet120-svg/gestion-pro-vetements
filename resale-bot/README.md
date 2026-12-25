# Resale Bot Pro

Bot Discord modulaire pour l'achat-revente de vêtements, conçu pour être relié à Gestion Pro Vêtements / Resale Studio.

## Pré-requis
- Node.js 20 ou supérieur
- Une application Discord créée dans le [Developer Portal](https://discord.com/developers/applications)
- Un projet Supabase partagé avec l'application mobile pour les commandes de stock et de statistiques

## Installation
1. Copier `.env.example` vers `.env`.
2. Renseigner `DISCORD_TOKEN` et `DISCORD_APPLICATION_ID`.
3. Ajouter le bot au serveur Discord avec les scopes `bot` et `applications.commands`, puis autoriser au minimum l'envoi de messages et d'intégrations dans le salon d'alertes.
4. Configurer `DISCORD_ALERT_CHANNEL_ID` si tu veux recevoir les opportunités dans un salon Discord.
5. Pour les tests, renseigner `DISCORD_GUILD_ID` avec l'identifiant du serveur de test.
6. Depuis ce dossier : `npm install`
7. Enregistrer les commandes : `npm run register`
8. Démarrer le bot : `npm start`

## Variables Supabase nécessaires pour /stock et /stats
- `SUPABASE_URL` : URL du projet Supabase.
- `SUPABASE_SERVICE_ROLE_KEY` : clé serveur **secret/service_role**, à conserver uniquement dans les variables privées de Wispbyte.
- `SUPABASE_USER_ID` : UUID de l'utilisateur de l'application dont la ligne `workspaces` contient les données.

La clé service role ne doit jamais être ajoutée à GitHub dans un fichier, à l'application mobile, ni partagée dans un message. Configure aussi `DISCORD_ALERT_CHANNEL_ID` pour activer les alertes et `INGEST_SECRET` (24 caractères minimum) pour sécuriser les annonces entrantes. Si l'UUID n'est pas encore disponible, les commandes locales restent utilisables, mais `/stock` et `/stats` ne peuvent pas lire les données partagées.

## Commandes
- `/diagnostic` : contrôle l'état Discord, l'accès Supabase, le salon d'alertes et le webhook.
- `/ping` : vérifie que le bot répond et mesure la latence.
- `/marge achat:<€> revente:<€> frais:<€>` : calcule le bénéfice estimé.
- `/objectif` : affiche l'objectif mensuel (3 000 € par défaut).
- `/stock` : lit le stock synchronisé.
- `/stats` : lit les statistiques du mois.

## Sécurité
- Ne jamais committer le fichier `.env`.
- Ne jamais placer `SUPABASE_SERVICE_ROLE_KEY` dans l'application Expo.
- N'accorder au bot que les permissions Discord nécessaires.
- Les connecteurs de places de marché seront ajoutés uniquement via des API, flux ou moyens d'accès autorisés. Pas de contournement de protections ni d'achat automatique.

Le bot ne collecte pas lui-même les annonces Vinted/Leboncoin. La route webhook reçoit uniquement les annonces transmises par une API ou un flux autorisé. Une annonce enregistrée déclenche une notification dans le salon Discord configuré. Le point de contrôle `GET /health` vérifie la connexion Discord et indique si Supabase, les alertes et le webhook sont configurés.
