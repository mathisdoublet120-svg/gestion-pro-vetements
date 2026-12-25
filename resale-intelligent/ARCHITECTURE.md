# Architecture centrale Resale

## Applications
- Resale Intelligent (Android) : décideur, recherche, analyses et recommandations.
- Resale Studio : système opérationnel et registre de référence pour articles, achats, stock et ventes.
- Resale Bot Pro : interface Discord pour alertes et commandes autorisées.

## Principe de vérité des données
Les données opérationnelles ne doivent pas être recopiées dans trois bases indépendantes. Supabase est la source partagée, avec des identifiants stables, des dates d'événement et une clé utilisateur. Resale Studio reste l'interface d'écriture privilégiée des ventes et mouvements de stock. Resale Intelligent lit ces données pour analyser; il ne modifie pas une vente sans action explicite de l'utilisateur.

## Flux
1. L'utilisateur s'authentifie avec Supabase Auth dans chaque application. Resale Intelligent lit actuellement `public.workspaces.payload` en lecture seule avec le compte authentifié.
2. Chaque application appelle le backend avec le jeton de session. Resale Studio reste l'unique interface d'écriture du document opérationnel ; Resale Intelligent n'effectue aucune écriture dans `workspaces`.
3. Les politiques RLS limitent chaque ligne à son propriétaire.
4. Les événements métier (achat, vente, modification de stock) alimentent les indicateurs.
5. Le moteur IA côté serveur reçoit uniquement le contexte nécessaire et retourne une analyse structurée avec source, date et niveau de confiance.
6. Le bot consomme les mêmes services et publie les notifications Discord autorisées.

## Modules produit
- Dashboard : CA, bénéfice, stock immobilisé, progression vers objectif.
- Radar : fiches de niches, hypothèses, observations, sources et score explicable.
- Scanner : prix d'achat, prix cible, frais, coûts annexes, bénéfice et ROI.
- Assistant : diagnostic et plan d'action; aucune donnée inventée.
- Stratégie : actions de mise en vente, ajustement de prix et priorités.
- Market Intelligence : tendances seulement si une source autorisée et datée existe.
- Analytics : analyses par mois, marque, catégorie et rotation.
- Centre de contrôle : profil, budget, objectifs, connexions et journal d'activité.

## Garde-fous
- Aucun scraping ou accès non autorisé à Vinted.
- Toute donnée marché doit afficher sa source et sa date.
- Les prédictions sont des estimations, jamais des garanties.
- Clés privées et secrets IA uniquement dans les fonctions serveur.
- Synchronisation idempotente; conflits détectés plutôt qu'écrasés silencieusement.
- Les métriques financières doivent réutiliser les définitions de Resale Studio et être testées contre les ventes enregistrées.

## Déploiement progressif
1. Auth + schéma commun et RLS.
2. Contrat API commun et adaptateurs Studio/Bot.
3. Import historique en lecture seule et rapprochement des IDs.
4. Fonctions IA serveur et journal des analyses.
5. Alertes Discord et tests de bout en bout.
