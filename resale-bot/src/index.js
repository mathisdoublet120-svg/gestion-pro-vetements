import "dotenv/config";
import { Client, Events, GatewayIntentBits, EmbedBuilder } from "discord.js";
const {
  DISCORD_TOKEN,
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  SUPABASE_USER_ID
} = process.env;
if (!DISCORD_TOKEN) throw new Error("DISCORD_TOKEN est manquant.");

const supabaseUrl = String(SUPABASE_URL || "").trim().replace(/\\/+$/, "");
const supabaseKey = String(SUPABASE_SERVICE_ROLE_KEY || "").trim();
const supabaseConfigured = Boolean(supabaseUrl && supabaseKey);

async function readWorkspace() {
  if (!supabaseConfigured || !SUPABASE_USER_ID) {
    throw new Error("Synchronisation non configurée : ajoute SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY et SUPABASE_USER_ID.");
  }
  const userId = String(SUPABASE_USER_ID).trim();
  const endpoint = new URL("/rest/v1/workspaces", supabaseUrl);
  endpoint.searchParams.set("select", "payload,updated_at");
  endpoint.searchParams.set("id", `eq.${userId}`);

  const response = await fetch(endpoint, {
    method: "GET",
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Supabase HTTP ${response.status}: ${details.slice(0, 400)}`);
  }

  const rows = await response.json();
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error("Aucun espace trouvé pour SUPABASE_USER_ID. Vérifie l'identifiant utilisateur.");
  }
  return rows[0];
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

async function readWorkspace() {
  if (!supabase || !SUPABASE_USER_ID) {
    throw new Error("Synchronisation non configurée : ajoute SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY et SUPABASE_USER_ID.");
  }
  const { data, error } = await supabase
    .from("workspaces")
    .select("payload, updated_at")
    .eq("id", SUPABASE_USER_ID)
    .single();
  if (error) throw error;
  return data;
}

const money = value => new Intl.NumberFormat("fr-FR", {
  style: "currency", currency: "EUR"
}).format(Number(value || 0));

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
      const montant = interaction.options.getNumber("montant") ?? 3000;
      return interaction.reply({
        content: `🎯 Objectif mensuel de chiffre d'affaires : **${montant.toLocaleString("fr-FR")} €**.\nBudget d'achat de référence : **300 € / mois**.`,
        ephemeral: true
      });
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
