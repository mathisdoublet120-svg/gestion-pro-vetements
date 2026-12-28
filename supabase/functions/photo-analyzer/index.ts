import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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
Tu es l'assistant visuel de Resale Intelligent, spécialisé dans l'identification prudente de vêtements d'occasion.
Réponds uniquement en français et retourne un objet JSON valide.
Observe toutes les photos fournies comme plusieurs vues du même article.
Identifie uniquement ce qui est visible. N'invente jamais une marque, un modèle, une matière, une taille ou un état.
Si le logo ou l'étiquette n'est pas lisible, retourne null pour la marque ou la taille et explique l'incertitude.
Une marque ne doit être considérée comme identifiée que si son logo, son étiquette ou un détail distinctif est suffisamment visible.
Le nom du modèle doit rester "probable" si tu ne peux pas le confirmer.
La matière ne doit être présentée comme probable que si elle est visuellement estimable; sinon null.
L'état visuel ne concerne que les défauts réellement visibles sur les photos; ne déduis pas l'état des parties non photographiées.
Ne donne aucun prix, aucune statistique de ventes et aucune promesse de revente dans cette analyse photo.
Retourne exactement ces champs :
{
  "brand": string|null,
  "brand_confidence": "faible"|"moyenne"|"élevée",
  "product": string|null,
  "category": string|null,
  "color": string|null,
  "style": string|null,
  "materials": string|null,
  "condition": string|null,
  "size": string|null,
  "logo_or_label_text": string|null,
  "confidence": "faible"|"moyenne"|"élevée",
  "visible_details": string[],
  "uncertainties": string[],
  "suggested_search_terms": string[]
}
Si une information est inconnue, utilise null ou une liste vide, jamais une supposition présentée comme un fait.
`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée." }, 405);

  try {
    const authorization = req.headers.get("Authorization") || "";
    if (!authorization.startsWith("Bearer ")) {
      return json({ error: "Connexion requise pour lancer l'analyse photo." }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const openAiKey = Deno.env.get("OPENAI_API_KEY");
    if (!supabaseUrl || !anonKey) {
      return json({ error: "Configuration Supabase serveur incomplète." }, 503);
    }
    if (!openAiKey) {
      return json({ error: "La clé OPENAI_API_KEY doit être ajoutée aux secrets Supabase pour activer l'analyse visuelle." }, 503);
    }

    const supabase = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      return json({ error: "Session invalide ou expirée. Reconnecte-toi puis réessaie." }, 401);
    }

    const body = await req.json();
    const images = Array.isArray(body.images) ? body.images : [];
    if (images.length < 1 || images.length > 3) {
      return json({ error: "Ajoute entre 1 et 3 photos depuis ta galerie." }, 400);
    }

    let totalLength = 0;
    const imageParts: Record<string, unknown>[] = [];
    for (const image of images) {
      const mimeType = String(image?.mimeType || "");
      const base64 = typeof image?.base64 === "string" ? image.base64 : "";
      if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
        return json({ error: "Format photo non pris en charge. Utilise JPG, PNG ou WEBP." }, 400);
      }
      if (!base64 || !/^[A-Za-z0-9+/=]+$/.test(base64)) {
        return json({ error: "Une des photos est invalide. Réimporte-la depuis ta galerie." }, 400);
      }
      if (base64.length > 2_800_000) {
        return json({ error: "Une photo est trop volumineuse. Choisis une image d'environ 2 Mo maximum." }, 413);
      }
      totalLength += base64.length;
      imageParts.push({
        type: "input_image",
        image_url: `data:${mimeType};base64,${base64}`,
        detail: "high",
      });
    }
    if (totalLength > 7_500_000) {
      return json({ error: "Les photos sélectionnées sont trop volumineuses. Réduis leur taille puis réessaie." }, 413);
    }

    const inputContent = [
      {
        type: "input_text",
        text: "Analyse ce vêtement à partir des photos. Les photos peuvent montrer la face avant, l'arrière et un détail de logo ou d'étiquette. Prépare une identification prudente pour une fiche de recherche achat-revente.",
      },
      ...imageParts,
    ];

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 50_000);
    let response: Response;
    try {
      response = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${openAiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: Deno.env.get("OPENAI_VISION_MODEL") || "gpt-6.3-astra",
          instructions,
          input: [{ role: "user", content: inputContent }],
          text: { format: { type: "json_object" } },
          max_output_tokens: 1400,
          store: false,
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

    const payload = await response.json();
    if (!response.ok) {
      console.error("Photo analyzer provider error:", response.status, JSON.stringify(payload).slice(0, 1000));
      return json({ error: "Le service d'analyse a rencontré une erreur. Vérifie la configuration IA puis réessaie." }, 502);
    }

    const outputText = payload.output
      ?.flatMap((item: any) => item.content || [])
      ?.filter((item: any) => item.type === "output_text")
      ?.map((item: any) => item.text)
      ?.join("\n") || payload.output_text || "";

    if (!outputText) return json({ error: "L'analyse n'a pas retourné de résultat. Réessaie avec des photos plus nettes." }, 502);

    let analysis: Record<string, unknown>;
    try {
      analysis = JSON.parse(outputText);
    } catch {
      return json({ error: "Le résultat de l'analyse n'a pas pu être structuré. Réessaie." }, 502);
    }

    return json({
      analysis,
      meta: {
        model: Deno.env.get("OPENAI_VISION_MODEL") || "gpt-6.3-astra",
        analyzedAt: new Date().toISOString(),
        imageCount: images.length,
        userId: authData.user.id,
        note: "Identification visuelle indicative : vérifie les logos, étiquettes et défauts avant publication ou achat.",
      },
    });
  } catch (error) {
    console.error("photo-analyzer error:", error);
    return json({
      error: error instanceof Error && error.name === "AbortError"
        ? "L'analyse a pris trop de temps. Réessaie avec une ou deux photos."
        : "Une erreur inattendue a interrompu l'analyse photo.",
    }, 500);
  }
});
