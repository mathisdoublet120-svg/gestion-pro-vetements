# Connexion Supabase — Gestion Pro Vêtements

## 1. Créer le projet Supabase
- Créer un projet Supabase.
- Dans Authentication → Providers, activer **Anonymous Sign-Ins**.
- Dans SQL Editor, exécuter le contenu de `supabase/schema.sql`.
- Récupérer Project URL et la clé publishable/anon (jamais la clé service_role pour l'application mobile).

## 2. Application mobile
Définir ces variables dans l'environnement de build Expo/EAS :
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`

L'application conserve AsyncStorage comme sauvegarde locale, crée une session anonyme Supabase, puis synchronise le document de l'espace dans `public.workspaces`. Le premier lancement copie les données locales si aucun espace cloud n'existe ; si un espace existe, il est chargé dans l'application.

## 3. Bot Discord sur Wispbyte
Ajouter ces variables d'environnement (ne jamais publier le fichier qui les contient) :
- `SUPABASE_URL` = Project URL
- `SUPABASE_SERVICE_ROLE_KEY` = clé secrète service_role (uniquement côté serveur)
- `SUPABASE_USER_ID` = identifiant affiché dans l'onglet Bot de l'application après sa première synchronisation cloud.

Le bot utilise la clé service_role uniquement sur Wispbyte et limite ses lectures à l'identifiant d'espace `SUPABASE_USER_ID`.

## 4. Commandes
Après déploiement du code, lancer une fois `npm run register` dans le dossier du bot pour enregistrer `/stock` et `/stats`, puis redémarrer `npm start`.

## Sécurité
- Ne jamais ajouter `SUPABASE_SERVICE_ROLE_KEY` dans l'application mobile, GitHub, ou un dépôt public.
- La clé mobile est une clé publique publishable/anon protégée par les règles RLS.
- Le bot ne modifie pas les données ; il les lit seulement.
- L'activation réelle nécessite la création du projet Supabase et la configuration des trois variables mobiles et des trois variables du bot.
