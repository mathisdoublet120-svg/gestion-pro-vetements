import "dotenv/config";
import { Client, Events, GatewayIntentBits, EmbedBuilder } from "discord.js";
import { createClient } from "@supabase/supabase-js";

const { DISCORD_TOKEN, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!DISCORD_TOKEN) throw new Error("DISCORD_TOKEN est manquant.");

const supabase = SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
  ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false }
    })
  : null;

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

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
client.on(Events.Error, error => {
  console.error("Erreur du client Discord :", error);
});

process.on("unhandledRejection", error => {
  console.error("Promesse non gérée :", error);
});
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
          { name: "Prix d'achat", value: `${achat.toFixed(2)} €`, inline: true },
          { name: "Revente estimée", value: `${revente.toFixed(2)} €`, inline: true },
          { name: "Frais", value: `${frais.toFixed(2)} €`, inline: true },
          { name: "Bénéfice estimé", value: `${benefice.toFixed(2)} €`, inline: true },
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
  } catch (error) {
    console.error("Erreur d'interaction :", error);
    const response = { content: "Une erreur est survenue. Réessaie dans un instant.", ephemeral: true };
    if (interaction.replied || interaction.deferred) await interaction.followUp(response);
    else await interaction.reply(response);
  }
});

if (supabase) console.log("Configuration Supabase détectée (connexion vérifiée lors de la prochaine étape).");
else console.log("Supabase non configuré : le bot démarre en mode commandes locales.");

client.login(DISCORD_TOKEN);
