const ALLOWED_ORIGIN = "https://a84785422-hub.github.io";
const corsHeaders = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Methods": "POST, OPTIONS, GET",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin"
};

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const headers = { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" };

    if (origin && origin !== ALLOWED_ORIGIN) {
      return Response.json({ error: "Origine non autorisée." }, { status: 403, headers });
    }
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });

    if (request.method === "GET") {
      return Response.json({
        status: "ok",
        service: "Reality Scanner AI gateway",
        geminiKeyConfigured: Boolean(env.GEMINI_API_KEY)
      }, { headers });
    }

    if (request.method !== "POST") {
      return Response.json({ error: "Méthode non autorisée." }, { status: 405, headers });
    }
    if (!env.GEMINI_API_KEY) {
      return Response.json({
        error: "Le secret GEMINI_API_KEY n'est pas attaché au Worker en production.",
        code: "MISSING_RUNTIME_SECRET"
      }, { status: 503, headers });
    }

    try {
      const declaredLength = Number(request.headers.get("Content-Length") || 0);
      if (declaredLength > 5_200_000) {
        return Response.json({ error: "Requête trop volumineuse. La photo doit être compressée avant l'envoi." }, { status: 413, headers });
      }
      const rawBody = await request.text();
      if (new TextEncoder().encode(rawBody).byteLength > 5_200_000) {
        return Response.json({ error: "Requête trop volumineuse. La photo doit être compressée avant l'envoi." }, { status: 413, headers });
      }
      let body;
      try { body = JSON.parse(rawBody); }
      catch { return Response.json({ error: "Corps JSON invalide." }, { status: 400, headers }); }

      const { mimeType, imageBase64, context = "" } = body || {};
      const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
      if (!allowedTypes.includes(mimeType) || typeof imageBase64 !== "string" || imageBase64.length > 4_200_000) {
        return Response.json({ error: "Image invalide, format non pris en charge ou fichier trop volumineux." }, { status: 400, headers });
      }

      const prompt = `Tu es Reality Scanner, un assistant expert en analyse visuelle généraliste. Réponds uniquement en français, avec un ton clair, utile et prudent.
Contexte utilisateur : "${String(context).slice(0, 1000)}".

Analyse uniquement ce qui est visible. Distingue clairement les faits observables, les hypothèses et les informations impossibles à confirmer. N'invente jamais une marque, une référence, une panne, un prix ou une mesure. Si plusieurs identifications sont plausibles, donne au maximum trois possibilités et explique comment les départager. Pour un produit, indique marque/modèle seulement si les indices visuels sont suffisants ; sinon demande une photo de l'étiquette ou de la référence.

Utilise exactement cette structure, avec des titres courts en Markdown :
## Identification
## Observations visibles
## État et causes possibles
## Conseils pratiques
## Matériel ou pièces éventuels
## Prix indicatif
## Confiance et limites

Dans chaque section, écris des puces courtes. Si une section ne s'applique pas, écris "Non pertinent" ou "Impossible à estimer sur cette photo". Ne donne une fourchette de prix que si l'objet est suffisamment identifié et que tu peux l'estimer raisonnablement ; précise qu'il s'agit d'un ordre de grandeur, pas d'un prix vérifié.
Ne donne aucun diagnostic médical, électrique, gazier ou structurel définitif. Ne conseille aucune manipulation risquée. En cas de danger possible, recommande de sécuriser la zone et de faire appel à un professionnel. Ne prétends jamais qu'une action a été effectuée.`;

      const apiUrl = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent";
      const apiOptions = {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": env.GEMINI_API_KEY
        },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: prompt },
              { inlineData: { mimeType, data: imageBase64 } }
            ]
          }],
          generationConfig: { temperature: 0.25, maxOutputTokens: 1800 }
        })
      };

      // Retry transient upstream errors only; never retry quota or auth failures.
      let upstream, data = {};
      for (let attempt = 0; attempt < 3; attempt++) {
        upstream = await fetch(apiUrl, apiOptions);
        data = await upstream.json().catch(() => ({}));
        if (![502, 503, 504].includes(upstream.status) || attempt === 2) break;
        await new Promise(resolve => setTimeout(resolve, 500 * (2 ** attempt)));
      }
      if (!upstream.ok) {
        const providerMessage = String(data?.error?.message || "").slice(0, 240);
        const message = upstream.status === 429
          ? "Quota Gemini atteint ou temporairement indisponible."
          : (upstream.status === 401 || upstream.status === 403)
            ? "Google refuse la clé ou l'accès à l'API Gemini. Vérifie la clé et les autorisations dans AI Studio."
            : upstream.status === 404
              ? "Le modèle Gemini demandé est introuvable ou indisponible pour ce projet."
              : "Le fournisseur Gemini a refusé la requête.";
        return Response.json({
          error: message,
          providerStatus: upstream.status,
          providerMessage
        }, { status: upstream.status === 429 ? 429 : 502, headers });
      }

      const analysis = data.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("").trim();
      if (!analysis) {
        return Response.json({ error: "Réponse Gemini vide ou bloquée par les filtres de sécurité." }, { status: 502, headers });
      }
      return Response.json({ analysis }, { headers });
    } catch (error) {
      return Response.json({
        error: "Requête invalide ou erreur temporaire côté Worker.",
        detail: String(error?.message || "Erreur inconnue").slice(0, 180)
      }, { status: 400, headers });
    }
  }
};
