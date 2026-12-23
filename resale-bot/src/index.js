import "dotenv/config";
import { Client, Events, GatewayIntentBits, EmbedBuilder } from "discord.js";

const {
  DISCORD_TOKEN,
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_USER_ID
} = process.env;

if (!DISCORD_TOKEN) throw new Error("DISCORD_TOKEN est manquant.");

const supabaseUrl = String(SUPABASE_URL || "").trim().replace(/\/+$/, "");
const supabaseKey = String(SUPABASE_SERVICE_ROLE_KEY || "").trim();
const supabaseConfigured = Boolean(supabaseUrl && supabaseKey && SUPABASE_USER_ID);

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

async function readWorkspace() {
  if (!supabaseConfigured) {
    throw new Error("Synchronisation non configurée : vérifie les variables Supabase sur Wispbyte.");
  }

  const endpoint = new URL("/rest/v1/workspaces", supabaseUrl);
  endpoint.searchParams.set("select", "payload,updated_at");
  endpoint.searchParams.set("id", `eq.${String(SUPABASE_USER_ID).trim()}`);

  // Les nouvelles clés sb_secret_ sont des clés API, pas des JWT.
  // On les transmet dans apikey uniquement, sans Authorization: Bearer.
  const response = await fetch(endpoint, {
    method: "GET",
    headers: {
      apikey: supabaseKey,
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Supabase HTTP ${response.status}: ${details.slice(0, 300)}`);
  }

  const rows = await response.json();
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error("Aucun espace trouvé pour cet identifiant utilisateur.");
  }
  return rows[0];
}

const money = value => new Intl.NumberFormat("fr-FR", {
  style: "currency", currency: "EUR"
}).format(Number(value || 0));

async function saveOpportunity(opportunity) {
  if (!supabaseConfigured) throw new Error("Synchronisation Supabase non configurée.");
  const userId = String(SUPABASE_USER_ID).trim();

  // Détection des doublons par URL d'annonce (sans bloquer deux articles similaires).
  const listingUrl = String(opportunity.listing_url || "").trim();
  if (listingUrl) {
    const checkUrl = new URL("/rest/v1/resale_opportunities", supabaseUrl);
    checkUrl.searchParams.set("select", "id");
    checkUrl.searchParams.set("user_id", `eq.${userId}`);
    checkUrl.searchParams.set("listing_url", `eq.${listingUrl}`);
    checkUrl.searchParams.set("limit", "1");
    const checkResponse = await fetch(checkUrl, {
      method: "GET",
      headers: { apikey: supabaseKey, Accept: "application/json" }
    });
    if (!checkResponse.ok) {
      const details = await checkResponse.text();
      throw new Error(`Vérification doublon Supabase HTTP ${checkResponse.status}: ${details.slice(0, 250)}`);
    }
    const matches = await checkResponse.json();
    if (Array.isArray(matches) && matches.length > 0) return { duplicate: true };
  }

  const endpoint = new URL("/rest/v1/resale_opportunities", supabaseUrl);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      apikey: supabaseKey,
      "Content-Type": "application/json",
      Prefer: "return=minimal"
    },
    body: JSON.stringify({ user_id: userId, ...opportunity })
  });
  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Supabase HTTP ${response.status}: ${details.slice(0, 250)}`);
  }
  return { duplicate: false };
}

client.once(Events.ClientReady, readyClient => {
  console.log(`Resale Bot Pro connecté : ${readyClient.user.tag}`);
  console.log(`Serveurs Discord : ${readyClient.guilds.cache.size}`);
});

client.on(Events.ShardDisconnect, (event, shardId) => {
  console.warn(`Passerelle Discord déconnectée (shard ${shardId}, code ${event.code}). Reconnexion automatique discord.js en cours.`);
});
client.on(Events.ShardReconnecting, shardId => {
  console.log(`Reconnexion Discord en cours (shard ${shardId}).`);
});
client.on(Events.ShardResume, (shardId, replayedEvents) => {
  console.log(`Connexion Discord rétablie (shard ${shardId}, ${replayedEvents} événements rejoués).`);
});
client.on(Events.Error, error => console.error("Erreur du client Discord :", error));
process.on("unhandledRejection", error => console.error("Promesse non gérée :", error));
process.on("uncaughtException", error => {
  console.error("Exception non interceptée :", error);
  process.exit(1);
});

const shutdown = async signal => {
  console.log(`Arrêt demandé (${signal}).`);
  client.destroy();
  process.exit(0);
};
process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));

client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.isChatInputCommand()) return;
  try {
    if (interaction.commandName === "ping") {
      return interaction.reply({ content: "🟢 Resale Bot Pro est opérationnel.", ephemeral: true });
    }

    if (interaction.commandName === "marge") {
      const achat = interaction.options.getNumber("achat", true);
      const revente = interaction.options.getNumber("revente", true);
      const frais = interaction.options.getNumber("frais") ?? 0;
      const benefice = revente - achat - frais;
      const marge = revente > 0 ? (benefice / revente) * 100 : 0;
      const embed = new EmbedBuilder()
        .setColor(benefice >= 0 ? 0x42c98a : 0xe47777)
        .setTitle("Calcul de rentabilité")
        .addFields(
          { name: "Prix d'achat", value: money(achat), inline: true },
          { name: "Revente estimée", value: money(revente), inline: true },
          { name: "Frais", value: money(frais), inline: true },
          { name: "Bénéfice estimé", value: money(benefice), inline: true },
          { name: "Marge sur revente", value: `${marge.toFixed(1)} %`, inline: true }
        )
        .setFooter({ text: "Estimation indicative, à confirmer avec les frais réels." });
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (interaction.commandName === "objectif") {
      await interaction.deferReply({ ephemeral: true });
      const montant = interaction.options.getNumber("montant") ?? 3000;
      const budgetMensuel = 300;
      const { payload } = await readWorkspace();
      const sales = payload.sales || [];
      const purchases = payload.purchases || [];

      const dateParts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Europe/Paris",
        year: "numeric",
        month: "2-digit"
      }).formatToParts(new Date());
      const year = dateParts.find(part => part.type === "year")?.value;
      const monthNumber = dateParts.find(part => part.type === "month")?.value;
      const currentMonth = `${year}-${monthNumber}`;
      const monthLabel = new Intl.DateTimeFormat("fr-FR", {
        timeZone: "Europe/Paris",
        month: "long",
        year: "numeric"
      }).format(new Date());

      const monthSales = sales.filter(item => String(item.date || "").slice(0, 7) === currentMonth);
      const monthPurchases = purchases.filter(item => String(item.date || "").slice(0, 7) === currentMonth);
      const revenue = monthSales.reduce((sum, item) =>
        sum + Number(item.price || 0) * Number(item.qty || 0), 0);
      const spent = monthPurchases.reduce((sum, item) =>
        sum + Number(item.total ?? (Number(item.cost || 0) * Number(item.qty || 0))), 0);
      const remainingRevenue = Math.max(0, montant - revenue);
      const remainingBudget = Math.max(0, budgetMensuel - spent);
      const progress = Math.min(100, montant > 0 ? (revenue / montant) * 100 : 0);
      const budgetProgress = Math.min(100, (spent / budgetMensuel) * 100);
      const progressBar = "█".repeat(Math.round(progress / 10)) + "░".repeat(10 - Math.round(progress / 10));
      const budgetBar = "█".repeat(Math.round(budgetProgress / 10)) + "░".repeat(10 - Math.round(budgetProgress / 10));

      const embed = new EmbedBuilder()
        .setColor(progress >= 100 ? 0x42c98a : 0xd6b36a)
        .setTitle("🎯 Objectif mensuel — Gestion Pro Vêtements")
        .setDescription(`Période : **${monthLabel}**\n${progressBar} **${progress.toFixed(1)} %**`)
        .addFields(
          { name: "Chiffre d'affaires réalisé", value: money(revenue), inline: true },
          { name: "Objectif mensuel", value: money(montant), inline: true },
          { name: "Reste à atteindre", value: money(remainingRevenue), inline: true },
          { name: "Budget d'achat consommé", value: money(spent), inline: true },
          { name: "Budget de référence", value: money(budgetMensuel), inline: true },
          { name: "Budget restant", value: money(remainingBudget), inline: true }
        )
        .addFields({ name: "Suivi du budget", value: budgetBar + ` **${budgetProgress.toFixed(1)} %**` })
        .setFooter({ text: "Calculé automatiquement depuis les ventes et achats synchronisés." });
      return interaction.editReply({ embeds: [embed] });
    }

    if (interaction.commandName === "bonnes-affaires") {
      const recherche = interaction.options.getString("recherche", true).trim();
      const prixMax = interaction.options.getInteger("prix_max", true);
      const query = encodeURIComponent(recherche);
      const vintedUrl = `https://www.vinted.fr/catalog?search_text=${query}&price_to=${prixMax}`;
      const leboncoinUrl = `https://www.leboncoin.fr/recherche?text=${query}&price=min-${prixMax}`;
      const embed = new EmbedBuilder()
        .setColor(0xd6b36a)
        .setTitle("🔎 Recherche de bonnes affaires")
        .setDescription(`Recherche : **${recherche}**\\nPrix d'achat maximum : **${money(prixMax)}**`)
        .addFields(
          { name: "Vinted", value: `[Voir les annonces Vinted](<${vintedUrl}>)`, inline: true },
          { name: "Leboncoin", value: `[Voir les annonces Leboncoin](<${leboncoinUrl}>)`, inline: true },
          { name: "Conseil achat-revente", value: "Compare l'état, la marque, la taille et les prix de revente avant d'acheter. Utilise /marge pour calculer le bénéfice estimé." }
        )
        .setFooter({ text: "Recherche ouverte sur les plateformes ; aucune annonce n'est collectée automatiquement." });
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (interaction.commandName === "scanner" || interaction.commandName === "evaluer") {
      const article = interaction.options.getString("article", true).trim();
      const achat = interaction.options.getNumber("achat", true);
      const revente = interaction.options.getNumber("revente", true);
      const frais = interaction.options.getNumber("frais") ?? 0;
      const lien = interaction.options.getString("lien");
      const photo = interaction.options.getString("photo");
      const benefice = revente - achat - frais;
      const marge = revente > 0 ? (benefice / revente) * 100 : 0;
      const scoreBenefice = Math.max(0, Math.min(60, (benefice / 50) * 60));
      const scoreMarge = Math.max(0, Math.min(40, (marge / 50) * 40));
      const score = Math.round(scoreBenefice + scoreMarge);
      const budgetRestant = Math.max(0, 300 - achat);
      const achatConseillé = benefice >= 15 && marge >= 30 && achat <= 300;
      const embed = new EmbedBuilder()
        .setColor(achatConseillé ? 0x42c98a : 0xe47777)
        .setTitle("🔎 Analyse d'opportunité — Resale Bot Pro")
        .setDescription(`**Article :** ${article}\n**Score estimé :** ${score}/100\n**Décision :** ${achatConseillé ? "🟢 ACHAT À ÉTUDIER" : "🔴 À ÉVITER OU À NÉGOCIER"}`)
        .addFields(
          { name: "Prix demandé", value: money(achat), inline: true },
          { name: "Revente estimée", value: money(revente), inline: true },
          { name: "Frais estimés", value: money(frais), inline: true },
          { name: "Bénéfice potentiel", value: money(benefice), inline: true },
          { name: "Marge sur revente", value: `${marge.toFixed(1)} %`, inline: true },
          { name: "Budget mensuel restant après achat", value: money(budgetRestant), inline: true }
        )
        .setFooter({ text: "Estimation indicative : vérifie l'état, l'authenticité, la demande et les frais réels avant achat." });
      if (lien && /^https?:\/\//i.test(lien)) {
        embed.addFields({ name: "Annonce à vérifier", value: `[Ouvrir l'annonce](<${lien}>)` });
      }
      if (interaction.commandName === "scanner") {
        try {
          const saveResult = await saveOpportunity({
            title: article,
            platform: lien?.includes("leboncoin.") ? "Leboncoin" : lien?.includes("vinted.") ? "Vinted" : "Non précisée",
            purchase_price: achat,
            resale_estimate: revente,
            fees: frais,
            profit: benefice,
            margin: Number(marge.toFixed(2)),
            score,
            recommendation: achatConseillé ? "ACHAT À ÉTUDIER" : "À ÉVITER OU À NÉGOCIER",
            listing_url: lien && (lien.startsWith("http://") || lien.startsWith("https://")) ? lien.trim() : null,
            image_url: photo && (photo.startsWith("http://") || photo.startsWith("https://")) ? photo : null
          });
          embed.addFields({
            name: "Application",
            value: saveResult.duplicate
              ? "🟡 Cette annonce est déjà enregistrée : aucun doublon ajouté."
              : "🟢 Opportunité enregistrée dans Gestion Pro Vêtements."
          });
        } catch (saveError) {
          console.error("Enregistrement opportunité impossible :", saveError);
          embed.addFields({ name: "Application", value: "🟠 Analyse effectuée, mais enregistrement cloud impossible. Vérifie la table Supabase." });
        }
      }
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (interaction.commandName === "stock" || interaction.commandName === "stats") {
      await interaction.deferReply({ ephemeral: true });
      const { payload } = await readWorkspace();
      const products = payload.products || [];
      const sales = payload.sales || [];
      const purchases = payload.purchases || [];
      if (interaction.commandName === "stock") {
        const units = products.reduce((sum, item) => sum + Number(item.qty || 0), 0);
        const stockValue = products.reduce((sum, item) => sum + Number(item.qty || 0) * Number(item.buy || 0), 0);
        const low = products.filter(item => Number(item.qty || 0) <= 1);
        const embed = new EmbedBuilder()
          .setColor(0xd6b36a)
          .setTitle("Stock — Gestion Pro Vêtements")
          .addFields(
            { name: "Références", value: String(products.length), inline: true },
            { name: "Unités disponibles", value: String(units), inline: true },
            { name: "Valeur d'achat du stock", value: money(stockValue), inline: true },
            { name: "Articles à 1 unité ou moins", value: String(low.length), inline: true }
          );
        const lowNames = low.slice(0, 8).map(item => `• ${item.name || "Article"} — ${Number(item.qty || 0)}`).join("\n");
        if (lowNames) embed.addFields({ name: "À surveiller", value: lowNames.slice(0, 1024) });
        return interaction.editReply({ embeds: [embed] });
      }

      const month = new Date().toISOString().slice(0, 7);
      const monthSales = sales.filter(item => String(item.date || "").slice(0, 7) === month);
      const revenue = monthSales.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0), 0);
      const profit = monthSales.reduce((sum, item) =>
        sum + ((Number(item.price || 0) - Number(item.cost || 0)) * Number(item.qty || 0)) - Number(item.fees || 0), 0);
      const expenses = (payload.expenses || [])
        .filter(item => String(item.date || "").slice(0, 7) === month)
        .reduce((sum, item) => sum + Number(item.amount || 0), 0);
      const embed = new EmbedBuilder()
        .setColor(0x42c98a)
        .setTitle("Statistiques — mois en cours")
        .addFields(
          { name: "Ventes", value: String(monthSales.length), inline: true },
          { name: "Chiffre d'affaires", value: money(revenue), inline: true },
          { name: "Bénéfice estimé", value: money(profit - expenses), inline: true },
          { name: "Achats enregistrés", value: String(purchases.filter(item => String(item.date || "").slice(0, 7) === month).length), inline: true },
          { name: "Dépenses", value: money(expenses), inline: true }
        )
        .setFooter({ text: "Données lues depuis l'espace Gestion Pro Vêtements synchronisé." });
      return interaction.editReply({ embeds: [embed] });
    }
  } catch (error) {
    console.error("Erreur d'interaction :", error);
    const message = error?.message?.includes("Synchronisation non configurée")
      ? "La base partagée n'est pas encore configurée. Vérifie les variables Supabase sur l'hébergement."
      : "Impossible de lire les données synchronisées. Vérifie la configuration Supabase.";
    const response = { content: message, ephemeral: true };
    if (interaction.deferred) await interaction.editReply(response);
    else if (interaction.replied) await interaction.followUp(response);
    else await interaction.reply(response);
  }
});

if (supabaseConfigured && SUPABASE_USER_ID) console.log("Configuration Supabase présente ; lecture de l'espace activée.");
else console.log("Supabase non configuré : le bot reste disponible en mode commandes locales.");

client.login(DISCORD_TOKEN);
