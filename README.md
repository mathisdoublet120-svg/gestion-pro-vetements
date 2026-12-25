# Gestion Pro Vêtements — Resale Studio

Application mobile Expo/React Native pour l'achat-revente de vêtements, accompagnée de deux produits distincts : Resale Intelligence et Resale Bot Pro.

## Les trois applications

- **Resale Studio** : achats, stock, ventes, dépenses, bénéfices et historique mensuel. C'est la source de vérité des données opérationnelles.
- **Resale Intelligence** : recherche de niches, scanner de rentabilité, analyses et stratégie. Elle consomme les données partagées sans modifier les ventes ni le stock.
- **Resale Bot Pro** : bot Discord pour commandes, alertes et notifications, avec son service serveur séparé.

Les trois produits partagent le même espace Supabase. Il n'y a pas de synchronisation automatique avec Vinted. Les annonces et données de marché doivent venir de sources autorisées.

## Automatisations GitHub

Deux workflows pour trois applications est normal :
- `.github/workflows/build-apk.yml` compile Studio et l'interface mobile Bot Pro depuis le projet racine, puis Resale Intelligence depuis son projet Expo autonome : trois jobs et trois APK.
- `.github/workflows/resale-bot.yml` vérifie séparément le service Discord et permet l'enregistrement des commandes.

Voir [docs/APP_ARCHITECTURE.md](docs/APP_ARCHITECTURE.md) pour le périmètre, les responsabilités et les limites techniques actuelles.

## Fonctions Resale Studio

- Fiches vêtement : marque, catégorie, taille, couleur, référence, saison, fournisseur, quantité, prix d'achat et prix de vente.
- Ventes avec déduction du stock.
- Réassorts avec augmentation du stock.
- Chiffre d'affaires, coût des articles vendus, marge brute, frais et résultat estimé.
- Analyse par mois et collections printemps-été / automne-hiver.
- Import CSV de ventes, restauration JSON, exports CSV/JSON.
- Sauvegarde locale automatique.
- Connexion Supabase et synchronisation manuelle.

## Configuration Supabase

1. Créer un projet Supabase.
2. Exécuter `supabase/schema.sql` dans SQL Editor.
3. Activer Email dans Authentication > Providers.
4. Copier `.env.example` vers `.env` et renseigner l'URL Supabase et la clé publique anon/publishable.
5. Redémarrer Expo.

La synchronisation cloud actuelle est manuelle. Éviter les modifications simultanées sur deux appareils : la résolution automatique des conflits n'est pas encore complète.

Ne jamais placer une clé `service_role` dans une application mobile. Le bot doit garder ses secrets serveur uniquement dans les variables privées de son hébergeur.

## Compilation Android

Le workflow `Build Android APK` génère un artefact par variante. Le nom de l'artefact indique l'application : `resale-studio-apk`, `resale-intelligence-apk`, `resale-bot-apk`.

## Limites à garder visibles

- La génération des APK ne prouve pas qu'une fonctionnalité métier est terminée.
- Resale Intelligence est maintenant compilé depuis son projet Expo autonome `resale-intelligent/`, et non depuis l'écran de démonstration de la variante racine.
- La reconnaissance IA, les données de marché en temps réel et les alertes automatiques nécessitent des services et sources autorisés réellement configurés.
- Les calculs de résultat sont indicatifs et ne remplacent pas une comptabilité.
