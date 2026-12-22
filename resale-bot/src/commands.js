import { SlashCommandBuilder } from "discord.js";

export const commands = [
  new SlashCommandBuilder()
    .setName("ping")
    .setDescription("Vérifie que Resale Bot Pro fonctionne."),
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
    .setDescription("Affiche l'objectif mensuel de chiffre d'affaires.")
    .addNumberOption(option =>
      option.setName("montant").setDescription("Objectif mensuel en euros").setRequired(false).setMinValue(1)
    )
].map(command => command.toJSON());
