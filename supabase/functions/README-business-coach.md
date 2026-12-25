# Coach Business IA — déploiement

Le coach génère chaque semaine 14 conseils personnalisés à partir des données locales de Resale Studio (stock, achats, ventes, dépenses, budget et objectif). La clé OpenAI reste côté serveur.

## Déploiement de la fonction

Dans un terminal où Supabase CLI est connecté au projet `yjfprieidksvkyvfyfrt` :

```bash
supabase link --project-ref yjfprieidksvkyvfyfrt
supabase secrets set openai_api_key=VOTRE_CLE_API_OPENAI
supabase functions deploy business-coach
```

Si le secret `openai_api_key` est déjà présent pour la fonction `niche-finder`, il est partagé au niveau du projet et n'a pas besoin d'être recréé. Ne place jamais cette clé dans l'application, dans GitHub ou dans une variable `EXPO_PUBLIC_*`.

Le modèle utilisé par défaut est `gpt-4.1-mini`. Il peut être remplacé côté serveur avec le secret facultatif `OPENAI_COACH_MODEL`.

## Fonctionnement dans l'application

- À l'ouverture d'une nouvelle semaine, l'application demande 14 conseils à la fonction IA.
- Le contexte envoyé est limité aux données utiles de l'activité; aucun mot de passe ni clé privée n'est envoyé.
- Les conseils actifs sont conservés dans l'espace de travail local et synchronisé.
- Quand l'utilisateur coche « Conseil réalisé » sur l'accueil, le conseil est retiré de la liste active et archivé dans « Historique des conseils » avec sa date de réalisation.
- Au changement de semaine, les conseils actifs non terminés sont remplacés. L'historique des conseils cochés est conservé.
- Si l'IA ou le réseau est indisponible, une bibliothèque de conseils de secours s'affiche et l'application indique clairement que l'IA n'a pas répondu.

L'IA ne voit pas les vues, favoris ou ventes privées de Vinted. Elle ne doit pas présenter une estimation comme une garantie de vente.
