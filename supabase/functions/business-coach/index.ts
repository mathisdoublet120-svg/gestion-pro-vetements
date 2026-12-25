// Supabase Edge Function: weekly business coach for Resale Studio.
// Uses the same server-side OpenAI secret as niche-finder. Never expose this key in the mobile app.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const instructions = `
Tu es le coach business senior de Resale Studio, spécialisé dans l'achat-revente en France, Vinted et le commerce de seconde main.
Tu aides concrètement l'utilisateur à acheter avec discipline, identifier des niches, négocier, créer des annonces qui convertissent, vendre au bon prix, gérer le stock, protéger la trésorerie et développer son chiffre d'affaires.
Réponds exclusivement en français et retourne un JSON valide avec la propriété "tips", tableau de 14 conseils.
Chaque conseil doit être actionnable, spécifique et distinct, avec les champs:
{"category":"ACHAT|NICHE|VINTED|VENTE|STOCK|FINANCE|CROISSANCE|STRATÉGIE","title":"titre court","detail":"explication pratique et étape concrète","action":"Voir les achats|Voir les analyses|Voir les ventes|Ouvrir le stock","priority":1}
Adapte les conseils aux données réelles fournies: stock, achats, ventes, marges, budget et objectif. Si les données sont insuffisantes, donne des méthodes à appliquer sans inventer de statistiques.
Ne prétends jamais connaître les vues, favoris, ventes privées, taux de conversion ou données internes Vinted. Ne garantis aucune vente.
N'invente aucun chiffre de marché, prix moyen, tendance ou règle Vinted. Si tu évoques une tendance actuelle ou une règle de plateforme, vérifie-la avec la recherche web et reste prudent; sinon formule un conseil intemporel sans prétendre qu'il est récent.
Donne une répartition équilibrée des 14 conseils: sourcing/achat et négociation, validation de niches, optimisation Vinted (photos, titres, descriptions, hashtags pertinents, conformité), conversion et négociation acheteur, rotation du stock, marge nette/trésorerie, stratégie et croissance.
Évite les banalités répétées. Chaque conseil doit proposer une action précise que l'utilisateur peut réaliser cette semaine.
`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);
  const apiKey = Deno.env.get("openai_api_key");
  if (!apiKey) return json({ error: "Le secret openai_api_key doit être configuré dans Supabase Edge Function Secrets." }, 503);
  try {
    const body = await req.json();
    const context = body?.context && typeof body.context === "object" ? body.context : {};
    const safeContext = JSON.stringify(context).slice(0, 18000);
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Authorization": "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: Deno.env.get("OPENAI_COACH_MODEL") || "gpt-4.1-mini",
        instructions,
        input: [{ role: "user", content: "Prépare 14 conseils pour la semaine " + String(body?.weekKey || "") + ". Voici le contexte métier et les données de l'utilisateur (JSON):\n" + safeContext }],
        text: { format: { type: "json_object" } },
        max_output_tokens: 5000
      })
    });
    const payload = await response.json();
    if (!response.ok) {
      console.error("OpenAI business coach error", response.status, JSON.stringify(payload).slice(0, 1000));
      return json({ error: "Le service IA n'a pas répondu. Vérifie la clé et la facturation API OpenAI." }, 502);
    }
    const outputText = payload.output?.flatMap((item: any) => item.content || [])
      ?.filter((item: any) => item.type === "output_text")?.map((item: any) => item.text)?.join("\n") || payload.output_text || "";
    if (!outputText) return json({ error: "Réponse IA vide." }, 502);
    let parsed: any;
    try { parsed = JSON.parse(outputText); } catch { return json({ error: "Réponse IA illisible." }, 502); }
    const tips = Array.isArray(parsed.tips) ? parsed.tips.filter((tip: any) =>
      tip && typeof tip.title === "string" && typeof tip.detail === "string"
    ).slice(0, 14) : [];
    if (tips.length < 7) return json({ error: "L'IA n'a pas généré assez de conseils exploitables." }, 502);
    return json({ tips, meta: { model: Deno.env.get("OPENAI_COACH_MODEL") || "gpt-4.1-mini", generatedAt: new Date().toISOString(), weekKey: body?.weekKey || null } });
  } catch (error) {
    console.error("business-coach error", error);
    return json({ error: "Erreur inattendue pendant la génération des conseils." }, 500);
  }
});
