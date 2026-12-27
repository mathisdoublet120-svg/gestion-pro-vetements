import "dotenv/config";
import { Client, Events, GatewayIntentBits, EmbedBuilder } from "discord.js";
import ngrok from "@ngrok/ngrok";

const {
  DISCORD_TOKEN,
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_USER_ID,
  DISCORD_ALERT_CHANNEL_ID
} = process.env;

if (!DISCORD_TOKEN) throw new Error("DISCORD_TOKEN est manquant.");

const supabaseUrl = String(SUPABASE_URL || "").trim().replace(/\/+$/, "");
const supabaseKey = String(SUPABASE_SERVICE_ROLE_KEY || "").trim();
const supabaseConfigured = Boolean(supabaseUrl && supabaseKey && SUPABASE_USER_ID);
const alertChannelId = String(DISCORD_ALERT_CHANNEL_ID || "").trim();
const ingestSecret = String(process.env.INGEST_SECRET || "").trim();
const ingestPort = Number(process.env.INGEST_PORT || process.env.PORT || 3000);
let publicIngestUrl = String(process.env.PUBLIC_INGEST_URL || "").trim().replace(/\/+$/, "");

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

async function createSearchProfile({ name, keywords, maxPrice, minProfit }) {
  const endpoint = new URL("/rest/v1/resale_search_profiles", supabaseUrl);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      apikey: supabaseKey,
      "Content-Type": "application/json",
      Prefer: "return=representation"
    },
    body: JSON.stringify({
      user_id: String(SUPABASE_USER_ID).trim(),
      name: cleanLabel(name).slice(0, 50),
      keywords: cleanLabel(keywords).slice(0, 150),
      max_price: Number(maxPrice),
      min_profit: Number(minProfit || 15),
      active: true
    })
  });
  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Création recherche HTTP ${response.status}: ${details.slice(0, 250)}`);
  }
  return response.json();
}

async function listSearchProfiles() {
  const endpoint = new URL("/rest/v1/resale_search_profiles", supabaseUrl);
  endpoint.searchParams.set("select", "name,keywords,max_price,min_profit,active");
  endpoint.searchParams.set("user_id", `eq.${String(SUPABASE_USER_ID).trim()}`);
  endpoint.searchParams.set("active", "eq.true");
  endpoint.searchParams.set("order", "created_at.desc");
  const response = await fetch(endpoint, { headers: { apikey: supabaseKey, Accept: "application/json" } });
  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Lecture recherches HTTP ${response.status}: ${details.slice(0, 250)}`);
  }
  return response.json();
}

function matchingProfiles(listing, profiles) {
  const haystack = String(listing.title || "").toLocaleLowerCase("fr");
  return profiles.filter(profile => {
    const terms = String(profile.keywords || "").split(",").map(term => term.trim().toLocaleLowerCase("fr")).filter(Boolean);
    const keywordMatch = terms.length === 0 || terms.some(term => haystack.includes(term));
    return keywordMatch
      && Number(listing.purchase_price) <= Number(profile.max_price)
      && Number(listing.profit) >= Number(profile.min_profit);
  });
}



function currentParisMonth() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris", year: "numeric", month: "2-digit"
  }).formatToParts(new Date());
  return `${parts.find(p => p.type === "year")?.value}-${parts.find(p => p.type === "month")?.value}`;
}

function cleanLabel(value) {
  return String(value || "").trim().replace(/\s+/g, " ");
}

function quantity(item) {
  const value = Number(item?.qty);
  return Number.isFinite(value) && value > 0 ? value : 1;
}

function summarizeLearning(payload) {
  const sales = Array.isArray(payload.sales) ? payload.sales : [];
  const purchases = Array.isArray(payload.purchases) ? payload.purchases : [];
  const products = Array.isArray(payload.products) ? payload.products : [];
  const brandStats = new Map();
  const categoryStats = new Map();

  const addStat = (map, label, sale) => {
    const key = cleanLabel(label);
    if (!key) return;
    const stat = map.get(key) || { label: key, units: 0, revenue: 0, profit: 0, count: 0, days: 0, dated: 0 };
    const qty = Math.max(1, Number(sale.qty || 1));
    const revenue = Number(sale.price || 0) * qty;
    const profit = ((Number(sale.price || 0) - Number(sale.cost || 0)) * qty) - Number(sale.fees || 0);
    stat.units += qty;
    stat.revenue += revenue;
    stat.profit += profit;
    stat.count += 1;
    const listed = Date.parse(sale.listedAt || "");
    const sold = Date.parse(sale.date || "");
    if (Number.isFinite(listed) && Number.isFinite(sold) && sold >= listed) {
      stat.days += (sold - listed) / 86400000;
      stat.dated += 1;
    }
    map.set(key, stat);
  };

  const productById = new Map(products.map(product => [String(product.id), product]));
  for (const sale of sales) {
    const product = productById.get(String(sale.productId)) || {};
    addStat(brandStats, sale.brand || product.brand, sale);
    addStat(categoryStats, sale.category || sale.productCategory || product.category, sale);
  }

  const month = currentParisMonth();
  const spent = purchases
    .filter(item => String(item.date || "").slice(0, 7) === month)
    .reduce((sum, item) => sum + Number(item.total ?? (Number(item.cost || 0) * Number(item.qty || 0))), 0);

  const rank = map => [...map.values()].sort((a, b) => b.profit - a.profit);
  const knownBrands = new Set([
    ...products.map(p => cleanLabel(p.brand).toLowerCase()),
    ...purchases.map(p => cleanLabel(p.brand).toLowerCase()),
    ...sales.map(s => cleanLabel(s.brand).toLowerCase())
  ].filter(Boolean));

  return {
    salesCount: sales.length,
    purchaseCount: purchases.length,
    spent,
    remainingBudget: Math.max(0, 300 - spent),
    brands: rank(brandStats),
    categories: rank(categoryStats),
    knownBrands
  };
}

function learningLines(stats, rows) {
  if (!rows.length) return "Pas encore assez de ventes enregistrées pour établir un classement fiable.";
  return rows.slice(0, 4).map((item, index) => {
    const avg = item.units ? item.profit / item.units : 0;
    const days = item.dated ? ` · délai moyen ${Math.round(item.days / item.dated)} j` : "";
    return `${index + 1}. **${item.label}** — ${money(item.profit)} de bénéfice cumulé · ${money(avg)}/unité${days}`;
  }).join("\n");
}

const money = value => new Intl.NumberFormat("fr-FR", {
  style: "currency", currency: "EUR"
}).format(Number(value || 0));

function evaluateDeal(purchasePrice, resaleEstimate, fees, remainingBudget = 300) {
  const profit = resaleEstimate - purchasePrice - fees;
  const margin = resaleEstimate > 0 ? (profit / resaleEstimate) * 100 : 0;
  const profitScore = Math.max(0, Math.min(50, (profit / 50) * 50));
  const marginScore = Math.max(0, Math.min(30, (margin / 50) * 30));
  const affordabilityScore = remainingBudget > 0
    ? Math.max(0, Math.min(20, (remainingBudget / purchasePrice) * 20))
    : 0;
  const score = Math.round(profitScore + marginScore + affordabilityScore);
  let recommendation = "À ÉVITER";
  if (purchasePrice > remainingBudget) recommendation = "BUDGET INSUFFISANT";
  else if (profit >= 15 && margin >= 30) recommendation = "PRIORITÉ";
  else if (profit >= 8 && margin >= 20) recommendation = "À SURVEILLER";
  return { profit: Number(profit.toFixed(2)), margin: Number(margin.toFixed(2)), score, recommendation };
}

async function getMonthlyBudgetRemaining() {
  const { payload } = await readWorkspace();
  const purchases = Array.isArray(payload?.purchases) ? payload.purchases : [];
  const month = currentParisMonth();
  const spent = purchases
    .filter(item => String(item.date || "").slice(0, 7) === month)
    .reduce((sum, item) => sum + Number(item.total ?? (Number(item.cost || 0) * Number(item.qty || 0))), 0);
  return Math.max(0, 300 - spent);
}

async function saveOpportunity(opportunity) {
  if (!supabaseConfigured) throw new Error("Synchronisation Supabase non configurée.");
  const userId = String(SUPABASE_USER_ID).trim();
  const listingUrl = String(opportunity.listing_url || "").trim();
  const endpoint = new URL("/rest/v1/resale_opportunities", supabaseUrl);
  const hasListingUrl = Boolean(listingUrl);

  // Pour les annonces avec URL, l'index unique et l'upsert rendent
  // la déduplication atomique, même lors de webhooks simultanés.
  if (hasListingUrl) endpoint.searchParams.set("on_conflict", "user_id,listing_url");
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      apikey: supabaseKey,
      "Content-Type": "application/json",
      Prefer: hasListingUrl
        ? "resolution=ignore-duplicates,return=representation"
        : "return=minimal"
    },
    body: JSON.stringify({
      user_id: userId,
      ...opportunity,
      listing_url: hasListingUrl ? listingUrl : null
    })
  });
  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Supabase HTTP ${response.status}: ${details.slice(0, 250)}`);
  }
  if (!hasListingUrl) return { duplicate: false };
  const rows = await response.json();
  return { duplicate: Array.isArray(rows) && rows.length === 0 };
}

async function notifyOpportunity(opportunity) {
  if (!alertChannelId || !client.isReady()) return { sent: false, reason: "Canal d'alerte non configuré ou bot indisponible." };
  try {
    const channel = await client.channels.fetch(alertChannelId);
    if (!channel || !channel.isTextBased() || typeof channel.send !== "function") {
      return { sent: false, reason: "Canal Discord introuvable ou non textuel." };
    }
    const embed = new EmbedBuilder()
      .setColor(opportunity.profit >= 15 ? 0x42c98a : 0xd6b36a)
      .setTitle("Nouvelle opportunité détectée")
      .setDescription(`**${String(opportunity.title || "Article").slice(0, 180)}**`)
      .addFields(
        { name: "Plateforme", value: String(opportunity.platform || "Non précisée"), inline: true },
        { name: "Prix d'achat", value: money(opportunity.purchase_price), inline: true },
        { name: "Bénéfice estimé", value: money(opportunity.profit), inline: true },
        { name: "Score", value: `${Number(opportunity.score || 0)}/100`, inline: true },
        { name: "Décision", value: String(opportunity.recommendation || "À analyser").slice(0, 80), inline: true }
      )
      .setTimestamp(new Date());
    if (opportunity.listing_url && /^https?:\/\//i.test(opportunity.listing_url)) {
      embed.addFields({ name: "Annonce", value: `[Ouvrir l'annonce](<${opportunity.listing_url}>)` });
    }
    await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
    return { sent: true };
  } catch (error) {
    console.error("Notification Discord impossible :", error);
    return { sent: false, reason: String(error.message || "Erreur Discord").slice(0, 180) };
  }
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

    if (interaction.commandName === "recherche-ajouter") {
      await interaction.deferReply({ ephemeral: true });
      const name = interaction.options.getString("nom", true);
      const keywords = interaction.options.getString("mots_cles", true);
      const maxPrice = interaction.options.getNumber("prix_max", true);
      const minProfit = interaction.options.getNumber("benefice_min") ?? 15;
      const rows = await createSearchProfile({ name, keywords, maxPrice, minProfit });
      const profile = rows[0];
      const embed = new EmbedBuilder()
        .setColor(0x42c98a)
        .setTitle("🔎 Recherche personnalisée créée")
        .setDescription(`**${profile.name}**`)
        .addFields(
          { name: "Mots-clés", value: profile.keywords, inline: false },
          { name: "Prix maximum", value: money(profile.max_price), inline: true },
          { name: "Bénéfice minimum", value: money(profile.min_profit), inline: true },
          { name: "Mode", value: "Active en parallèle du scanner général", inline: false }
        )
        .setFooter({ text: "La recherche classe les annonces reçues par une source connectée ; elle ne collecte pas elle-même Vinted." });
      return interaction.editReply({ embeds: [embed] });
    }

    if (interaction.commandName === "recherches") {
      await interaction.deferReply({ ephemeral: true });
      const profiles = await listSearchProfiles();
      const description = profiles.length
        ? profiles.map((p, i) => `**${i + 1}. ${p.name}** — ${p.keywords}\nPrix max ${money(p.max_price)} · bénéfice min ${money(p.min_profit)}`).join("\n\n")
        : "Aucune recherche personnalisée enregistrée. Utilise /recherche-ajouter pour en créer une.";
      const embed = new EmbedBuilder()
        .setColor(0xd6b36a)
        .setTitle("📌 Tes recherches personnalisées")
        .setDescription(description.slice(0, 4000))
        .setFooter({ text: "Ces critères fonctionnent en parallèle du scanner général." });
      return interaction.editReply({ embeds: [embed] });
    }


    if (interaction.commandName === "comparatif") {
      console.log(`[COMPARATIF] Commande reçue de ${interaction.user?.tag || interaction.user?.id || "utilisateur inconnu"}.`);
      await interaction.deferReply({ ephemeral: true });
      const readListing = suffix => ({
        title: interaction.options.getString(`titre_${suffix}`, true),
        price: interaction.options.getNumber(`prix_${suffix}`, true),
        days: interaction.options.getInteger(`jours_${suffix}`, true),
        views: interaction.options.getInteger(`vues_${suffix}`, true),
        favorites: interaction.options.getInteger(`favoris_${suffix}`, true)
      });
      const a = readListing("a");
      const b = readListing("b");
      if (a.favorites > a.views || b.favorites > b.views) {
        return interaction.editReply({
          content: "Le nombre de favoris ne peut pas dépasser le nombre de vues. Vérifie les statistiques saisies."
        });
      }
      const metrics = item => ({
        viewRate: item.days > 0 ? item.views / item.days : null,
        favoriteRate: item.views > 0 ? (item.favorites / item.views) * 100 : 0,
        favoritesPerDay: item.days > 0 ? item.favorites / item.days : null
      });
      const ma = metrics(a);
      const mb = metrics(b);
      const pct = value => `${value.toFixed(1)} %`;
      const perDay = value => value === null ? "—" : value.toFixed(1) + "/jour";
      const priceDifference = b.price - a.price;
      const engagementWinner = ma.favoriteRate === mb.favoriteRate
        ? "Égalité sur le taux de favoris."
        : ma.favoriteRate > mb.favoriteRate ? "A attire proportionnellement plus de favoris." : "B attire proportionnellement plus de favoris.";
      const visibilityWinner = ma.viewRate === null || mb.viewRate === null
        ? "Renseigne au moins un jour en ligne pour comparer la visibilité quotidienne."
        : ma.viewRate === mb.viewRate ? "Visibilité quotidienne similaire."
        : ma.viewRate > mb.viewRate ? "A reçoit davantage de vues par jour." : "B reçoit davantage de vues par jour.";
      const observations = [];
      if (a.views === 0 || b.views === 0) observations.push("Une annonce n'a aucune vue : impossible d'évaluer son attractivité à ce stade.");
      if (ma.viewRate !== null && mb.viewRate !== null && Math.max(ma.viewRate, mb.viewRate) > 0) {
        const lowViews = ma.viewRate < mb.viewRate ? "A" : "B";
        if (Math.min(ma.viewRate, mb.viewRate) < Math.max(ma.viewRate, mb.viewRate) * 0.5) {
          observations.push(`${lowViews} a moins de la moitié des vues quotidiennes de l'autre : travaille d'abord la visibilité (photo de couverture, titre et catégorie).`);
        }
      }
      if (a.views > 0 && b.views > 0) {
        const lowFav = ma.favoriteRate < mb.favoriteRate ? "A" : "B";
        const highFav = ma.favoriteRate > mb.favoriteRate ? "A" : "B";
        if (Math.abs(ma.favoriteRate - mb.favoriteRate) >= 2) {
          observations.push(`${lowFav} convertit moins de vues en favoris : compare surtout le prix, la première photo, l'état indiqué et la précision du titre avec ${highFav}.`);
        }
      }
      if (!observations.length) observations.push("Les indicateurs sont proches : teste une modification à la fois et compare à nouveau après une période identique.");
      const embed = new EmbedBuilder()
        .setColor(0xd6b36a)
        .setTitle("📊 Comparatif de deux annonces")
        .setDescription("Comparaison possible entre tes propres annonces et des annonces externes. Les chiffres sont ceux que tu as saisis.")
        .addFields(
          { name: "Annonce A", value: `**${a.title}**\n${money(a.price)} · ${a.days} j en ligne`, inline: true },
          { name: "Annonce B", value: `**${b.title}**\n${money(b.price)} · ${b.days} j en ligne`, inline: true },
          { name: "Vues", value: `A : ${a.views} (${perDay(ma.viewRate)})\nB : ${b.views} (${perDay(mb.viewRate)})`, inline: true },
          { name: "Favoris", value: `A : ${a.favorites} (${pct(ma.favoriteRate)})\nB : ${b.favorites} (${pct(mb.favoriteRate)})`, inline: true },
          { name: "Écart de prix", value: priceDifference === 0 ? "Même prix" : `B est ${money(Math.abs(priceDifference))} ${priceDifference > 0 ? "plus chère" : "moins chère"} que A`, inline: true },
          { name: "Lecture des résultats", value: `${engagementWinner}\n${visibilityWinner}`, inline: false },
          { name: "Pistes à tester", value: observations.join("\n").slice(0, 1024), inline: false }
        )
        .setFooter({ text: "Compare des périodes similaires. Un favori n'est pas une vente et ces indicateurs ne prouvent pas à eux seuls la cause d'une performance." });
      console.log("[COMPARATIF] Analyse terminée, réponse envoyée.");
      return interaction.editReply({ embeds: [embed] });
    }

    if (interaction.commandName === "apprentissage") {
      await interaction.deferReply({ ephemeral: true });
      const { payload } = await readWorkspace();
      const stats = summarizeLearning(payload || {});
      const embed = new EmbedBuilder()
        .setColor(0xd6b36a)
        .setTitle("🧠 Profil adaptatif — Resale Bot Pro")
        .setDescription("Le profil est calculé à partir de tes achats et ventes synchronisés. Il évolue quand tu ajoutes de nouvelles données.")
        .addFields(
          { name: "Données analysées", value: `${stats.salesCount} ventes · ${stats.purchaseCount} achats`, inline: true },
          { name: "Budget restant ce mois", value: money(stats.remainingBudget), inline: true },
          { name: "Plafond mensuel", value: "300,00 € — aucune hausse automatique", inline: true },
          { name: "Marques les plus rentables", value: learningLines(stats, stats.brands), inline: false },
          { name: "Catégories les plus rentables", value: learningLines(stats, stats.categories), inline: false }
        )
        .setFooter({ text: "Les résultats dépendent des données saisies ; une corrélation ne garantit pas une future vente." });
      return interaction.editReply({ embeds: [embed] });
    }

    if (interaction.commandName === "niches") {
      await interaction.deferReply({ ephemeral: true });
      const { payload } = await readWorkspace();
      const stats = summarizeLearning(payload || {});
      const candidateBrands = [
        "Eddie Bauer", "L.L.Bean", "Berghaus", "Helly Hansen", "Fjällräven",
        "Mammut", "Salomon", "Jack Wolfskin", "Mountain Hardwear", "Napapijri",
        "Timberland", "Carhartt", "Dickies", "Obey", "Aime Leon Dore"
      ].filter(name => !stats.knownBrands.has(name.toLowerCase())).slice(0, 8);
      const knownCategories = new Set([
        ...(payload.products || []).map(p => cleanLabel(p.category).toLowerCase()),
        ...(payload.sales || []).map(s => cleanLabel(s.category || s.productCategory).toLowerCase())
      ]);
      const categoryIdeas = [
        "Polaires et gilets outdoor", "Vestes techniques et coupe-vent",
        "Sweats et demi-zips vintage", "Sportswear et survêtements",
        "Mailles et pulls de marque"
      ].filter(name => !knownCategories.has(name.toLowerCase()));
      const brandText = candidateBrands.length
        ? candidateBrands.map(name => `• **${name}**`).join("\n")
        : "Tu as déjà exploré toutes les marques de cette première liste.";
      const categoryText = categoryIdeas.slice(0, 5).map(name => `• ${name}`).join("\n") || "Continue à enrichir ton historique pour découvrir d'autres pistes.";
      const embed = new EmbedBuilder()
        .setColor(0xd6b36a)
        .setTitle("🧭 Explorateur de nouvelles niches")
        .setDescription("Pistes de test générées à partir de ton profil actuel et d'une liste de marques complémentaires. Ce ne sont pas des tendances vérifiées en temps réel.")
        .addFields(
          { name: "Marques encore peu explorées", value: brandText, inline: false },
          { name: "Catégories à tester", value: categoryText, inline: false },
          { name: "Budget disponible", value: money(stats.remainingBudget), inline: true },
          { name: "Règle de sécurité", value: "Aucun achat automatique ; plafond strict de 300 €/mois.", inline: true }
        )
        .setFooter({ text: "Teste une petite quantité, enregistre les résultats, puis /apprentissage affinera les priorités." });
      return interaction.editReply({ embeds: [embed] });
    }

    if (interaction.commandName === "source") {
      const endpoint = publicIngestUrl ? `${publicIngestUrl}/webhook/instantalert` : "";
      const configured = ingestSecret.length >= 24 && Boolean(endpoint);
      const payload = {
        platform: "Vinted",
        title: "Titre exact de l'annonce",
        price: 18,
        resale_estimate: 45,
        fees: 2,
        listing_url: "https://www.vinted.fr/items/1234567890",
        image_url: "https://exemple.fr/image.jpg"
      };
      const embed = new EmbedBuilder()
        .setColor(configured ? 0x42c98a : 0xd6b36a)
        .setTitle("Connecteur de source — Resale Bot Pro")
        .setDescription(configured
          ? "Le relais InstantAlert est prêt à recevoir les notifications Android transmises par MacroDroid."
          : "La passerelle existe, mais il manque sa configuration publique. Configure PUBLIC_INGEST_URL et INGEST_SECRET sur l'hébergement.")
        .addFields(
          { name: "État", value: configured ? "🟢 Prête à recevoir" : "🟠 Configuration incomplète", inline: false },
          { name: "URL de réception", value: endpoint || "URL HTTPS publique non détectée", inline: false },
          { name: "Authentification", value: "En-tête HTTP x-ingest-secret obligatoire. Ne partage jamais cette clé dans Discord.", inline: false },
          { name: "Données exigées", value: "`platform`, `title`, `price`, `resale_estimate`, `listing_url`. L'estimation de revente doit venir d'une source de prix fiable, elle n'est pas inventée par le bot.", inline: false }
        )
        .setFooter({ text: "Flux : notification InstantAlert → MacroDroid → application Resale Bot Pro. Configure la macro Android selon INSTANTALERT-INTEGRATION.md." });
      await interaction.reply({ embeds: [embed], ephemeral: true });
      return;
    }

    if (interaction.commandName === "test-webhook") {
      await interaction.deferReply({ ephemeral: true });
      if (ingestSecret.length < 24) {
        return interaction.editReply("🔴 Test impossible : INGEST_SECRET n'est pas configuré correctement sur Wispbyte.");
      }
      const webhookUrl = `http://127.0.0.1:${INGEST_PORT}/webhook/announcements`;
      const uniqueId = Date.now();
      const testListing = {
        platform: "Vinted",
        title: "TEST WEBHOOK Resale Bot Pro",
        price: 5,
        resale_estimate: 20,
        fees: 1,
        listing_url: `https://www.vinted.fr/items/webhook-test-${uniqueId}`
      };
      const body = JSON.stringify(testListing);
      const rejected = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body
      });
      if (rejected.status !== 401) {
        throw new Error(`Le contrôle d'authentification devrait refuser la requête sans secret (HTTP  ${rejected.status}).`);
      }
      const accepted = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-ingest-secret": INGEST_SECRET },
        body
      });
      const acceptedData = await accepted.json();
      if (!accepted.ok || acceptedData.ok !== true) {
        throw new Error(`Le webhook a refusé le test : ${JSON.stringify(acceptedData).slice(0, 220)}`);
      }
      const repeated = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-ingest-secret": INGEST_SECRET },
        body
      });
      const repeatedData = await repeated.json();
      if (!repeated.ok || repeatedData.duplicate !== true) {
        throw new Error(`Le contrôle des doublons webhook a échoué : ${JSON.stringify(repeatedData).slice(0, 220)}`);
      }
      return interaction.editReply(
        "🟢 Test webhook réussi :\n• requête sans secret refusée (401)\n• annonce authentifiée enregistrée\n• même annonce détectée comme doublon\n\nVérifie la fiche TEST WEBHOOK Resale Bot Pro dans l'onglet Bot de ton application."
      );
    }

    if (interaction.commandName === "diagnostic") {
      await interaction.deferReply({ ephemeral: true });
      let databaseStatus = "🔴 Non configurée";
      if (supabaseConfigured) {
        try {
          await readWorkspace();
          databaseStatus = "🟢 Connectée — espace utilisateur accessible";
        } catch (error) {
          databaseStatus = `🔴 Échec de lecture — ${String(error.message || "Erreur").slice(0, 140)}`;
        }
      }
      const embed = new EmbedBuilder()
        .setColor(databaseStatus.startsWith("🟢") ? 0x42c98a : 0xe47777)
        .setTitle("Diagnostic Resale Bot Pro")
        .addFields(
          { name: "Passerelle Discord", value: client.isReady() ? `🟢 En ligne · ${client.ws.ping} ms` : "🔴 Hors ligne", inline: true },
          { name: "Base Resale Studio", value: databaseStatus, inline: false },
          { name: "Alertes Discord", value: alertChannelId ? "🟢 Canal configuré" : "🟠 DISCORD_ALERT_CHANNEL_ID manquant", inline: false },
          { name: "Réception d'annonces", value: ingestSecret.length >= 24 ? "🟢 Webhook authentifié activable" : "🟠 INGEST_SECRET à configurer (24 caractères minimum)", inline: false }
        )
        .setFooter({ text: "Ce diagnostic vérifie les accès techniques ; il ne collecte pas automatiquement les annonces." });
      return interaction.editReply({ embeds: [embed] });
    }

    if (interaction.commandName === "ping") {
      return interaction.reply({ content: `🟢 Resale Bot Pro répond. Latence Discord : ${client.ws.ping} ms.`, ephemeral: true });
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
        sum + Number(item.price || 0) * quantity(item), 0);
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
      const budgetDisponible = await getMonthlyBudgetRemaining();
      const evaluation = evaluateDeal(achat, revente, frais, budgetDisponible);
      const benefice = evaluation.profit;
      const marge = evaluation.margin;
      const score = evaluation.score;
      const budgetRestant = Math.max(0, budgetDisponible - achat);
      const achatConseillé = evaluation.recommendation === "PRIORITÉ";
      const embed = new EmbedBuilder()
        .setColor(achatConseillé ? 0x42c98a : 0xe47777)
        .setTitle("🔎 Analyse d'opportunité — Resale Bot Pro")
        .setDescription(`**Article :** ${article}\n**Score estimé :** ${score}/100\n**Décision :** ${evaluation.recommendation === "PRIORITÉ" ? "🟢 PRIORITÉ" : evaluation.recommendation === "À SURVEILLER" ? "🟡 À SURVEILLER" : evaluation.recommendation === "BUDGET INSUFFISANT" ? "🟠 BUDGET INSUFFISANT" : "🔴 À ÉVITER"}`)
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
            recommendation: evaluation.recommendation,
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

      const month = currentParisMonth();
      const monthSales = sales.filter(item => String(item.date || "").slice(0, 7) === month);
      const revenue = monthSales.reduce((sum, item) => sum + Number(item.price || 0) * quantity(item), 0);
      const profit = monthSales.reduce((sum, item) =>
        sum + ((Number(item.price || 0) - Number(item.cost || 0)) * quantity(item)) - Number(item.fees || 0), 0);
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


// Passerelle HTTP pour les flux d'annonces autorisés.
// Configure INGEST_SECRET (secret long et aléatoire) dans l'hébergement.
// Le fournisseur doit envoyer ce secret dans l'en-tête x-ingest-secret.
import { createServer } from "node:http";

const MAX_WEBHOOK_BYTES = 256 * 1024;

function normalizeIncomingListing(input, remainingBudget = 300) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Le corps doit être un objet JSON.");
  const title = String(input.title || input.name || "").trim().slice(0, 180);
  const platformRaw = String(input.platform || "").toLowerCase();
  const platform = platformRaw.includes("vinted") ? "Vinted" : (platformRaw.includes("leboncoin") || platformRaw === "lbc") ? "Leboncoin" : "";
  const listingUrl = String(input.listing_url || input.url || "").trim();
  if (!title) throw new Error("Champ title manquant.");
  if (!platform) throw new Error("Plateforme non reconnue : Vinted ou Leboncoin attendue.");
  if (!/^https?:\/\//i.test(listingUrl)) throw new Error("Lien d'annonce HTTP(S) obligatoire.");
  const price = Number(input.purchase_price ?? input.price);
  if (!Number.isFinite(price) || price <= 0 || price > 100000) throw new Error("Prix d'achat invalide.");
  const resale = Number(input.resale_estimate || 0);
  if (!Number.isFinite(resale) || resale <= 0) throw new Error("Estimation de revente positive obligatoire pour classer l'annonce.");
  const fees = Math.max(0, Number(input.fees || 0));
  const evaluation = evaluateDeal(price, resale, fees, remainingBudget);
  const image = String(input.image_url || input.photo || "").trim();
  return { title, platform, purchase_price: price, resale_estimate: resale, fees, profit: evaluation.profit, margin: evaluation.margin, score: evaluation.score, recommendation: evaluation.recommendation, listing_url: listingUrl, image_url: /^https?:\/\//i.test(image) ? image : null };
}

function normalizeInstantAlertNotification(input, remainingBudget = 300) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Notification JSON invalide.");
  const app = String(input.packageName || input.app || input.source || "InstantAlert");
  if (!/instant.?alert/i.test(app)) throw new Error("Cette passerelle accepte uniquement les notifications InstantAlert.");
  const notificationTitle = cleanLabel(input.notificationTitle || input.title || "");
  const notificationText = cleanLabel(input.notificationText || input.text || input.body || "");
  const combined = [notificationTitle, notificationText].filter(Boolean).join(" — ");
  if (!combined) throw new Error("Notification vide.");
  const urlMatch = combined.match(/https?:\/\/[^\s<>"]+/i);
  const listingUrl = String(input.listing_url || input.url || urlMatch?.[0] || "").replace(/[),.;]+$/, "");
  if (!/^https?:\/\//i.test(listingUrl) || !/vinted\./i.test(listingUrl)) {
    throw new Error("Lien Vinted introuvable dans la notification. Ajoute l’URL de l’annonce dans le texte transmis par MacroDroid.");
  }
  const priceText = combined.match(/(?:€|EUR)\s*(\d{1,5}(?:[.,]\d{1,2})?)|(\d{1,5}(?:[.,]\d{1,2})?)\s*(?:€|EUR)/i);
  const price = Number(String(input.price || (priceText?.[1] || priceText?.[2] || "")).replace(",", "."));
  if (!Number.isFinite(price) || price <= 0 || price > 100000) throw new Error("Prix Vinted introuvable dans la notification.");
  const title = String(input.itemTitle || notificationTitle || notificationText || "Annonce Vinted reçue").slice(0, 180);
  const resale = Number(input.resale_estimate || 0);
  const fees = Math.max(0, Number(input.fees || 0));
  const hasEstimate = Number.isFinite(resale) && resale > 0;
  const evaluation = hasEstimate
    ? evaluateDeal(price, resale, fees, remainingBudget)
    : { profit: 0, margin: 0, score: 0, recommendation: "À ANALYSER — estimation de revente manquante" };
  const image = String(input.image_url || "").trim();
  return {
    title,
    platform: "Vinted",
    purchase_price: price,
    resale_estimate: hasEstimate ? resale : 0,
    fees,
    profit: evaluation.profit,
    margin: evaluation.margin,
    score: evaluation.score,
    recommendation: evaluation.recommendation,
    listing_url: listingUrl,
    image_url: /^https?:\/\//i.test(image) ? image : null
  };
}

function startIngestionServer() {
  const server = createServer(async (req, res) => {
    const send = (status, data) => { res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(data)); };
    if (req.method === "GET" && req.url === "/health") {
      const ready = client.isReady();
      return send(ready ? 200 : 503, {
        ok: ready,
        service: "Resale Bot Pro",
        discord: ready ? "online" : "offline",
        supabaseConfigured,
        alertChannelConfigured: Boolean(alertChannelId),
        webhookConfigured: ingestSecret.length >= 24
      });
    }
    const isInstantAlert = req.method === "POST" && req.url === "/webhook/instantalert";
    const isGenericAnnouncement = req.method === "POST" && req.url === "/webhook/announcements";
    if (!isInstantAlert && !isGenericAnnouncement) return send(404, { ok: false, error: "Route introuvable." });
    if (ingestSecret.length < 24) return send(503, { ok: false, error: "Passerelle non configurée." });
    if (req.headers["x-ingest-secret"] !== ingestSecret) return send(401, { ok: false, error: "Authentification invalide." });
    try {
      let raw = ""; let bytes = 0;
      for await (const chunk of req) { bytes += chunk.length; if (bytes > MAX_WEBHOOK_BYTES) { send(413, { ok: false, error: "Charge utile trop volumineuse." }); req.destroy(); return; } raw += chunk.toString("utf8"); }
      if (!supabaseConfigured) throw new Error("Synchronisation Supabase non configurée.");
      const remainingBudget = await getMonthlyBudgetRemaining();
      const incoming = JSON.parse(raw);
      const listing = isInstantAlert
        ? normalizeInstantAlertNotification(incoming, remainingBudget)
        : normalizeIncomingListing(incoming, remainingBudget);
      const profiles = await listSearchProfiles();
      const matched = matchingProfiles(listing, profiles);
      if (matched.length) {
        const labels = matched.slice(0, 2).map(profile => profile.name).join(", ");
        listing.recommendation = `${listing.recommendation} · ${labels}`.slice(0, 80);
      }
      const result = await saveOpportunity(listing);
      const alert = result.duplicate ? { sent: false, reason: "Doublon ignoré." } : await notifyOpportunity(listing);
      return send(result.duplicate ? 200 : 201, {
        ok: true,
        duplicate: result.duplicate,
        alertSent: alert.sent,
        message: result.duplicate ? "Annonce déjà enregistrée." : "Annonce ajoutée aux opportunités."
      });
    } catch (error) { console.error("Réception annonce impossible :", error); return send(400, { ok: false, error: String(error.message || "Données invalides").slice(0, 250) }); }
  });
  server.listen(ingestPort, "0.0.0.0", async () => {
    console.log("Serveur HTTP Resale Bot Pro prêt sur le port " + ingestPort + " (/health).");
    if (ingestSecret.length < 24) console.warn("Réception d'annonces désactivée : configure INGEST_SECRET (24 caractères minimum).");
    if (!process.env.NGROK_AUTHTOKEN) {
      console.warn("Tunnel HTTPS non démarré : configure NGROK_AUTHTOKEN dans les variables Wispbyte.");
      return;
    }
    try {
      const tunnel = await ngrok.forward({
        addr: "127.0.0.1:" + ingestPort,
        authtoken_from_env: true
      });
      publicIngestUrl = String(tunnel.url()).replace(/\/+$/, "");
      console.log("Passerelle HTTPS sécurisée : " + publicIngestUrl + "/webhook/announcements");
    } catch (error) {
      console.error("Démarrage du tunnel HTTPS ngrok impossible :", error);
    }
  });
  server.on("error", error => console.error("Erreur passerelle annonces :", error));
}
startIngestionServer();
client.login(DISCORD_TOKEN);
