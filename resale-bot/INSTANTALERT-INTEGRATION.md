# InstantAlert → Resale Bot Pro

## Flux

Notification Android InstantAlert → MacroDroid → HTTPS Resale Bot Pro → Supabase → application Resale Bot Pro.

L'intégration ne lit pas le compte Vinted et ne scrape pas Vinted. Elle relaie uniquement le contenu des notifications affichées par InstantAlert.

## Endpoint

`POST /webhook/instantalert`

Headers:
- `Content-Type: application/json`
- `x-ingest-secret: <INGEST_SECRET>`

JSON transmis par MacroDroid (adapter les variables MacroDroid à l'écran de configuration) :

```json
{
  "packageName": "InstantAlert",
  "notificationTitle": "{titre de notification}",
  "notificationText": "{texte de notification}"
}
```

Le texte de notification doit contenir le lien Vinted et le prix pour créer la fiche. Si l'estimation de revente n'est pas transmise, la fiche est enregistrée avec le statut « À ANALYSER », score 0 et bénéfice 0 : aucune rentabilité n'est inventée. L'utilisateur pourra compléter l'analyse ensuite.

## MacroDroid

Créer une macro :
1. Déclencheur : Notification reçue.
2. Application : InstantAlert.
3. Action : Requête HTTP POST.
4. URL : URL HTTPS affichée par la commande Discord `/source`, suivie de `/webhook/instantalert`.
5. En-tête : `x-ingest-secret` = valeur `INGEST_SECRET` configurée sur Wispbyte.
6. En-tête : `Content-Type` = `application/json`.
7. Corps : JSON ci-dessus, avec les variables de titre et de texte proposées par le sélecteur de variables MacroDroid.

Ne pas publier le secret dans Discord, une capture d'écran ou un canal partagé.

## Limites

InstantAlert ne fournit pas nécessairement le lien direct ou le prix dans chaque notification. Dans ce cas, le relais renvoie une erreur explicite et ne crée pas une annonce incomplète. Les notifications ne sont reçues que lorsque le téléphone et MacroDroid peuvent les traiter.