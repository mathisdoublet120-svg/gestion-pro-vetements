# Niche Finder AI — activation

Le module utilise une Supabase Edge Function pour garder la clé OpenAI côté serveur. **Ne place jamais OPENAI_API_KEY dans l'application Android ni dans EXPO_PUBLIC_*.**

## Prérequis
- Projet Supabase déjà relié à l'application (EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_ANON_KEY).
- Compte API OpenAI avec facturation activée et une clé API.

## Déploiement (une seule fois)
Depuis la racine du dépôt, avec Supabase CLI installé et connecté :

```bash
supabase link --project-ref VOTRE_PROJECT_REF
supabase secrets set OPENAI_API_KEY=VOTRE_CLE_API
# Facultatif : choisir un autre modèle Responses compatible
supabase secrets set OPENAI_MODEL=gpt-6-luna
supabase functions deploy niche-finder
```

La fonction utilise la Responses API avec image input et l'outil web_search. Les recherches web et les tokens API peuvent être facturés par OpenAI selon le modèle et l'usage. Vérifie les tarifs et les limites dans ton compte.

## Ce que l'analyse peut et ne peut pas faire
- La photo sert à reconnaître les éléments visibles, avec un niveau de confiance.
- L'analyse de marque et le mode découverte recherchent des signaux publics en ligne.
- Les annonces et ventes internes à Vinted ne sont pas accessibles par défaut. La fonction ne scrape pas Vinted et ne prétend pas disposer de ventes conclues si aucune source ne les publie.
- Les prix, marges et prix d'achat maximum restent nuls si les sources ne permettent pas un calcul fiable.

## Test
Dans l'application, ouvre Niches, sélectionne Photo / marque, Explorer une marque ou Découverte, puis lance l'analyse. Une erreur explicite s'affiche si le secret n'est pas configuré ou si le déploiement n'a pas été effectué.
