# Architecture des applications Resale

## Les trois produits

| Application | Responsabilité | Source de données |
|---|---|---|
| Resale Studio | Achats, stock, ventes, dépenses, bénéfices et historique mensuel. | Propriétaire des écritures dans `public.workspaces`. |
| Resale Intelligence | Recherche de niches, analyse d'opportunités, scanner de rentabilité et stratégie. | Lecture de l'espace partagé ; les analyses propres à Intelligence seront stockées dans leurs tables dédiées. |
| Resale Bot Pro | Commandes Discord, alertes et notifications. | Lecture de l'espace partagé ; écritures spécialisées limitées aux tables du bot. |

Aucune synchronisation automatique avec Vinted n'est prévue. Les données de marché et les annonces doivent provenir de sources autorisées et identifiées.

## Workflows GitHub Actions

Il est normal d'avoir deux workflows pour trois applications :

- `.github/workflows/build-apk.yml` : un workflow Android avec deux jobs pour le projet Expo racine (Studio et l'interface mobile Bot Pro) et un job séparé qui compile le projet Expo autonome `resale-intelligent/`. Il produit trois APK distincts.
- `.github/workflows/resale-bot.yml` : contrôle séparé du service Discord Node.js et enregistrement optionnel des commandes Discord.

Le nombre de workflows décrit les pipelines d'automatisation, pas le nombre d'applications.

## Icônes

Les trois sources SVG sont dans `assets/icons/`. Le script `scripts/generate-app-icons.js` génère un fichier d'icône et un premier plan Android pour la variante sélectionnée. Le premier plan est redimensionné en `contain` et le rendu complet est composé au centre sur un fond uniforme. Le workflow APK exécute ce script pour chaque variante.

## État technique à ne pas confondre

- Le workflow Android produit trois artefacts distincts : Studio et l'interface mobile Bot Pro depuis le projet racine, Intelligence depuis son propre projet Expo dans `resale-intelligent/`.
- Les identifiants Android des trois produits sont distincts.
- `resale-bot/` contient le service Discord, tandis que la variante mobile `bot` est une application Android distincte.
- La lecture Supabase d'Intelligence est en lecture seule. La connexion doit utiliser le même projet et le même compte que Studio.
- La présence de tables SQL ou de modules d'interface ne signifie pas que les migrations ont été déployées, que l'IA est connectée ou que les sources de marché sont actives.

## Règles d'architecture

1. Studio reste la source de vérité pour les achats, produits, ventes et dépenses.
2. Intelligence consomme les données partagées et ne réécrit pas les ventes ou le stock.
3. Bot Pro lit les données nécessaires aux commandes et alertes ; les secrets serveur restent dans l'hébergeur du bot, jamais dans l'APK.
4. Chaque application doit avoir son identifiant Android, son nom, son icône et son artefact propres.
5. Les changements fonctionnels doivent être testés sur chaque variante, pas seulement compilés.
