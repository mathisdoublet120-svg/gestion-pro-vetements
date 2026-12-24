// Supabase Edge Function: Niche Finder AI
// Required secret: OPENAI_API_KEY (set with: supabase secrets set OPENAI_API_KEY=...)
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const instructions = `
Tu es Niche Finder AI, un analyste prudent de l'achat-revente multi-catégories.
Tu dois répondre en français et produire UNIQUEMENT un objet JSON valide.
Analyse les informations données et utilise la recherche web intégrée pour trouver des éléments publics récents et vérifiables.
Ne prétends jamais accéder aux ventes privées, aux statistiques internes Vinted, ni à des annonces non consultées.
Distingue explicitement les faits sourcés, les estimations et les données manquantes.
Ne fabrique aucun prix moyen, volume de ventes, taux d'écoulement ou nombre d'annonces.
Quand les sources ne donnent pas de prix de ventes conclues, écris null pour les données chiffrées de ventes et explique la limite.
Le score (0-100) est un score d'opportunité indicatif calculé à partir de la qualité des preuves, demande observable, concurrence observable, marge simulable et risque; ce n'est pas une probabilité de vente.
Le prix d'achat maximum doit être calculé seulement si un prix de revente de référence et les frais/objectif de marge fournis ou clairement explicités sont disponibles. Sinon null.
Pour une analyse de photo, identifie seulement ce qui est visible; donne un niveau de confiance et les détails à confirmer.
Pour explorer une marque, recherche plusieurs catégories et familles de produits de cette marque.
Pour la découverte, propose des marques et produits multi-catégories et explique les preuves de demande et les risques.
Retourne ce schéma:
{
 "title": string,
 "identified": {"brand": string|null, "product": string|null, "category": string|null, "confidence": "faible"|"moyenne"|"élevée", "visible_details": string[]},
 "verdict": "Niche très prometteuse"|"Prometteuse"|"À approfondir"|"Concurrence élevée"|"Potentiel faible"|"Données insuffisantes",
 "score": number|null,
 "score_explanation": string,
 "opportunities": [{"brand":string,"product":string,"category":string,"why":string,"demand_evidence":string,"competition":"faible"|"moyenne"|"élevée"|"inconnue","resale_price_low":number|null,"resale_price_high":number|null,"buy_price_max":number|null,"estimated_profit":number|null,"confidence":"faible"|"moyenne"|"élevée","risk":string}],
 "market_signals": [{"label":string,"value":string,"kind":"fact"|"estimate"|"missing","explanation":string}],
 "next_searches": string[],
 "sources": [{"title":string,"url":string,"date":string|null,"supports":string}],
 "limitations": string[]
}
Si aucune source fiable ne soutient un chiffre, laisse le champ numérique à null.
`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);

  const apiKey = Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) return json({ error: "OPENAI_API_KEY n'est pas configurée dans les secrets Supabase." }, 503);

  try {
    const body = await req.json();
    const mode = String(body.mode || "photo").slice(0, 40);
    const brand = String(body.brand || "").slice(0, 120);
    const product = String(body.product || "").slice(0, 180);
    const category = String(body.category || "").slice(0, 100);
    const imageDataUrl = typeof body.imageDataUrl === "string" ? body.imageDataUrl : null;
    const targetMargin = Number(body.targetMargin) || 30;
    const buyBudget = Number(body.buyBudget) || 0;

    if (!brand && !product && !imageDataUrl && mode !== "discovery") {
      return json({ error: "Ajoute une marque, un produit ou une photo." }, 400);
    }
    if (imageDataUrl && (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(imageDataUrl) || imageDataUrl.length > 7_000_000)) {
      return json({ error: "Image invalide ou trop volumineuse (limite 5 Mo environ)." }, 400);
    }

    const context = [
      "Mode demandé: " + mode,
      "Marque saisie: " + (brand || "non précisée"),
      "Produit/modèle: " + (product || "à identifier"),
      "Catégorie: " + (category || "toutes catégories"),
      "Objectif de marge nette visé (hypothèse utilisateur): " + targetMargin + "%",
      "Budget d'achat indicatif par article: " + (buyBudget > 0 ? buyBudget + " EUR" : "non précisé"),
      mode === "discovery"
        ? "Découvre des niches et marques de plusieurs catégories de produits pour l'achat-revente en France/Europe. Propose des opportunités concrètes et vérifiables."
        : mode === "brand"
          ? "Explore toute la marque, pas seulement le produit cité. Identifie plusieurs gammes, modèles, catégories et sous-niches potentiellement intéressants."
          : "Identifie l'article à partir de l'image si elle est fournie, puis explore aussi les autres produits et sous-niches de la marque identifiée."
    ].join("\n");

    const content: Record<string, unknown>[] = [{ type: "input_text", text: context }];
    if (imageDataUrl) content.push({ type: "input_image", image_url: imageDataUrl, detail: "high" });

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Authorization": "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: Deno.env.get("OPENAI_MODEL") || "gpt-6-luna",
        instructions,
        tools: [{ type: "web_search" }],
        input: [{ role: "user", content }],
        text: { format: { type: "json_object" } },
        max_output_tokens: 5000,
      }),
    });

    const payload = await response.json();
    if (!response.ok) {
      console.error("OpenAI API error", response.status, JSON.stringify(payload).slice(0, 1200));
      return json({ error: "Le service IA a refusé la demande. Vérifie la clé, le modèle et la facturation API." }, 502);
    }

    const outputText = payload.output
      ?.flatMap((item: any) => item.content || [])
      ?.filter((item: any) => item.type === "output_text")
      ?.map((item: any) => item.text)
      ?.join("\n") || payload.output_text || "";

    if (!outputText) return json({ error: "La réponse IA est vide. Réessaie avec une autre photo ou une recherche plus précise." }, 502);
    let analysis;
    try { analysis = JSON.parse(outputText); }
    catch { return json({ error: "La réponse IA n'a pas pu être structurée. Réessaie." }, 502); }

    return json({
      analysis,
      meta: {
        model: Deno.env.get("OPENAI_MODEL") || "gpt-6-luna",
        webSearchUsed: true,
        generatedAt: new Date().toISOString(),
        note: "Les sources web sont des signaux publics, pas des données exhaustives de ventes conclues."
      }
    });
  } catch (error) {
    console.error("niche-finder error", error);
    return json({ error: "Erreur inattendue pendant l'analyse. Réessaie." }, 500);
  }
});
