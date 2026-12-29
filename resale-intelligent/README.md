# Resale Intelligent

Application Android autonome et cerveau central du système Resale.

## Positionnement
- Resale Intelligent : intelligence commerciale, recherche de niches, scanner, stratégie et analyses.
- Resale Studio : opérations quotidiennes (achats, stock, ventes, bénéfices).
- Resale Bot Pro : commandes et notifications Discord.
- Une base Supabase partagée, avec séparation stricte des données par utilisateur.

## Application mobile
Projet Expo / React Native indépendant dans ce dossier. Il ne remplace ni ne modifie l'application existante à la racine du dépôt.

### Lancer
```bash
cd resale-intelligent
npm install
npx expo start
```

## Modules de la première version
1. Vue d'ensemble
2. Radar des niches
3. Scanner de rentabilité (calcul local indicatif)
4. Assistant stratégique (interface préparée, moteur IA serveur à connecter)
5. Stratégie commerciale
6. Market Intelligence
7. Comparateur de niches et d'articles
8. Budget & simulation de répartition selon les scores et prix cibles saisis
9. Analyses
10. Centre de contrôle

## Configuration
Copier `.env.example` vers `.env`, puis renseigner l'URL Supabase et la clé publique anon/publishable. Ne jamais intégrer de clé service_role ni de clé fournisseur IA dans l'application mobile.

Le scanner fonctionne localement. La connexion Resale Studio utilise le même projet Supabase et la table `public.workspaces` déjà utilisée par l'application principale. Dans Centre de contrôle, connecte-toi avec le même compte e-mail/mot de passe : Resale Intelligent lit le document `payload` en lecture seule et affiche les indicateurs calculés depuis les ventes, produits et dépenses. Il ne modifie ni ventes ni stock. Configure `.env` avec les mêmes URL et clé publique Supabase que Resale Studio. Les sessions restent séparées entre applications : une connexion est demandée dans chaque application. Le radar, l'assistant IA et les données de marché restent en préparation.

## Architecture cible
Voir [ARCHITECTURE.md](./ARCHITECTURE.md) et la migration additive [supabase/migrations/001_resale_intelligent.sql](./supabase/migrations/001_resale_intelligent.sql).

## État
Fondation mobile et navigation initiales. Pas encore de synchronisation réelle avec Resale Studio / Discord, ni d'accès aux données de marché Vinted. Les estimations ne sont pas présentées comme des données observées.


## Market Intelligence — idées 2 à 6

Les modules Radar, Fiches niches, Comparateur et Tendances utilisent les observations saisies manuellement et sont conservés localement sur l'appareil (AsyncStorage).

- Radar : classement des niches avec un indice de recherche sur 100.
- Score : pondération marge potentielle (25 %), ROI potentiel (20 %), ventes comparables observées (25 %), concurrence observée (15 %) et délai médian observé (15 %). Les critères non renseignés sont exclus du calcul.
- Fiches niches : marques, modèles, tailles, couleurs, prix d'achat cible, prix de revente observé, ventes comparables, concurrence, délai médian et notes.
- Comparateur : comparaison de deux à quatre niches à partir des mêmes indicateurs.
- Tendances : repères saisonniers généraux et routine de validation hebdomadaire.

Ces indices ne sont pas des statistiques Vinted ni des données de ventes en temps réel. Ils dépendent des observations saisies par l'utilisateur et ne garantissent pas la revente. Les écrans ne se connectent pas à Vinted pour extraire des ventes ou des annonces.
