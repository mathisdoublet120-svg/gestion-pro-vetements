import { SlashCommandBuilder } from "discord.js";

export const commands = [

  new SlashCommandBuilder()
    .setName("recherche-ajouter")
    .setDescription("Crée une recherche personnalisée en parallèle du scanner général.")
    .addStringOption(option =>
      option.setName("nom").setDescription("Nom de ta recherche").setRequired(true).setMaxLength(50)
    )
    .addStringOption(option =>
      option.setName("mots_cles").setDescription("Mots-clés séparés par des virgules (marques, types, modèles)").setRequired(true).setMaxLength(150)
    )
    .addNumberOption(option =>
      option.setName("prix_max").setDescription("Prix d'achat maximum en euros").setRequired(true).setMinValue(1).setMaxValue(300)
    )
    .addNumberOption(option =>
      option.setName("benefice_min").setDescription("Bénéfice net minimum visé (défaut 15 €)").setRequired(false).setMinValue(1).setMaxValue(300)
    ),
  new SlashCommandBuilder()
    .setName("recherches")
    .setDescription("Affiche tes recherches personnalisées actives."),



  new SlashCommandBuilder()
    .setName("comparatif")
    .setDescription("Compare deux annonces, y compris des annonces externes, à partir de leurs statistiques.")
    .addStringOption(option => option.setName("titre_a").setDescription("Titre de la première annonce").setRequired(true).setMaxLength(100))
    .addNumberOption(option => option.setName("prix_a").setDescription("Prix de la première annonce (€)").setRequired(true).setMinValue(0))
    .addIntegerOption(option => option.setName("jours_a").setDescription("Nombre de jours en ligne pour A").setRequired(true).setMinValue(0).setMaxValue(3650))
    .addIntegerOption(option => option.setName("vues_a").setDescription("Nombre de vues pour A").setRequired(true).setMinValue(0))
    .addIntegerOption(option => option.setName("favoris_a").setDescription("Nombre de favoris pour A").setRequired(true).setMinValue(0))
    .addStringOption(option => option.setName("titre_b").setDescription("Titre de la deuxième annonce").setRequired(true).setMaxLength(100))
    .addNumberOption(option => option.setName("prix_b").setDescription("Prix de la deuxième annonce (€)").setRequired(true).setMinValue(0))
    .addIntegerOption(option => option.setName("jours_b").setDescription("Nombre de jours en ligne pour B").setRequired(true).setMinValue(0).setMaxValue(3650))
    .addIntegerOption(option => option.setName("vues_b").setDescription("Nombre de vues pour B").setRequired(true).setMinValue(0))
    .addIntegerOption(option => option.setName("favoris_b").setDescription("Nombre de favoris pour B").setRequired(true).setMinValue(0)),
  new SlashCommandBuilder()
    .setName("apprentissage")
    .setDescription("Analyse tes achats et ventes pour adapter ton profil de revente."),
  new SlashCommandBuilder()
    .setName("niches")
    .setDescription("Découvre des marques et catégories à tester selon ton profil."),

  new SlashCommandBuilder()
    .setName("source")
    .setDescription("Affiche l’URL et le format sécurisé pour connecter une source d’annonces autorisée."),
  new SlashCommandBuilder()
    .setName("test-webhook")
    .setDescription("Teste la réception sécurisée des annonces et la détection des doublons."),
  new SlashCommandBuilder()
    .setName("diagnostic")
    .setDescription("Vérifie Discord, Supabase et la passerelle d'annonces."),
  new SlashCommandBuilder()
    .setName("ping")
    .setDescription("Vérifie que Resale Bot Pro fonctionne et mesure la latence."),
  new SlashCommandBuilder()
    .setName("marge")
    .setDescription("Calcule la marge estimée d'un article.")
    .addNumberOption(option =>
      option.setName("achat").setDescription("Prix d'achat en euros").setRequired(true).setMinValue(0)
    )
    .addNumberOption(option =>
      option.setName("revente").setDescription("Prix de revente estimé en euros").setRequired(true).setMinValue(0)
    )
    .addNumberOption(option =>
      option.setName("frais").setDescription("Frais estimés en euros").setRequired(false).setMinValue(0)
    ),
  new SlashCommandBuilder()
    .setName("objectif")
    .setDescription("Affiche la progression réelle de ton objectif mensuel.")
    .addNumberOption(option =>
      option.setName("montant").setDescription("Objectif mensuel en euros (facultatif, défaut : 3000)").setRequired(false).setMinValue(1)
    ),
  new SlashCommandBuilder()
    .setName("bonnes-affaires")
    .setDescription("Ouvre une recherche ciblée de bonnes affaires sur Vinted et Leboncoin.")
    .addStringOption(option =>
      option.setName("recherche").setDescription("Article ou mots-clés (ex. polaire Patagonia)").setRequired(true).setMaxLength(100)
    )
    .addIntegerOption(option =>
      option.setName("prix_max").setDescription("Prix d'achat maximum en euros").setRequired(true).setMinValue(1).setMaxValue(10000)
    ),
  new SlashCommandBuilder()
    .setName("scanner")
    .setDescription("Évalue et note une annonce avant achat.")
    .addStringOption(option =>
      option.setName("article").setDescription("Nom de l'article et marque").setRequired(true).setMaxLength(100)
    )
    .addNumberOption(option =>
      option.setName("achat").setDescription("Prix demandé en euros").setRequired(true).setMinValue(0.01)
    )
    .addNumberOption(option =>
      option.setName("revente").setDescription("Prix de revente réaliste estimé").setRequired(true).setMinValue(0.01)
    )
    .addNumberOption(option =>
      option.setName("frais").setDescription("Frais éventuels (transport, nettoyage...)").setRequired(false).setMinValue(0)
    )
    .addStringOption(option =>
      option.setName("lien").setDescription("Lien de l'annonce Vinted ou Leboncoin (facultatif)").setRequired(false).setMaxLength(500)
    )
    .addStringOption(option =>
      option.setName("photo").setDescription("URL directe de la photo de l'article (facultatif)").setRequired(false).setMaxLength(500)
    ),
  new SlashCommandBuilder()
    .setName("evaluer")
    .setDescription("Évalue la rentabilité d'un article avant achat.")
    .addStringOption(option =>
      option.setName("article").setDescription("Nom de l'article et marque").setRequired(true).setMaxLength(100)
    )
    .addNumberOption(option =>
      option.setName("achat").setDescription("Prix d'achat en euros").setRequired(true).setMinValue(0.01)
    )
    .addNumberOption(option =>
      option.setName("revente").setDescription("Prix de revente estimé en euros").setRequired(true).setMinValue(0.01)
    )
    .addNumberOption(option =>
      option.setName("frais").setDescription("Frais éventuels en euros").setRequired(false).setMinValue(0)
    ),
  new SlashCommandBuilder()
    .setName("stock")
    .setDescription("Consulte le stock synchronisé de Gestion Pro Vêtements."),
  new SlashCommandBuilder()
    .setName("stats")
    .setDescription("Affiche les statistiques de ventes du mois depuis Gestion Pro Vêtements.")
].map(command => command.toJSON());
