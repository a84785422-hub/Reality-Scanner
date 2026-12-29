const corsHeaders = {"Access-Control-Allow-Origin":"https://a84785422-hub.github.io","Access-Control-Allow-Methods":"POST, OPTIONS, GET","Access-Control-Allow-Headers":"Content-Type","Vary":"Origin"};
export default { async fetch(request, env) {
  const origin=request.headers.get("Origin")||"";
  const headers={...corsHeaders,"Content-Type":"application/json; charset=utf-8"};
  if(origin && origin!=="https://a84785422-hub.github.io") return Response.json({error:"Origine non autorisée."},{status:403,headers});
  if(request.method==="OPTIONS") return new Response(null,{status:204,headers});
  if(request.method==="GET") return Response.json({status:"ok",service:"Reality Scanner AI gateway",geminiKeyConfigured:Boolean(env.GEMINI_API_KEY)},{headers});
  if(request.method!=="POST") return Response.json({error:"Méthode non autorisée."},{status:405,headers});
  if(!env.GEMINI_API_KEY) return Response.json({error:"Clé IA serveur non configurée."},{status:503,headers});
  try {
    const body=await request.json(); const {mimeType,imageBase64,context=""}=body||{};
    if(!["image/jpeg","image/png","image/webp"].includes(mimeType)||typeof imageBase64!=="string"||imageBase64.length>16000000) return Response.json({error:"Image invalide ou trop volumineuse."},{status:400,headers});
    const prompt=`Tu es Reality Scanner, assistant généraliste d'analyse visuelle. Réponds en français et avec prudence. Contexte : "${String(context).slice(0,1000)}". Sépare observations visibles et hypothèses. Ne prétends pas être certain sans preuve. Ne donne pas de diagnostic médical, électrique, gazier ou structurel définitif. En cas de danger possible, recommande de sécuriser la zone et de consulter un professionnel. Ne conseille aucune manipulation risquée. Structure : Identification probable, Observations, Causes possibles, Étapes prudentes, Matériel éventuel, Estimation indicative si justifiable, Confiance et informations manquantes. Si tu ne peux pas identifier, dis-le.`;
    const upstream=await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key="+encodeURIComponent(env.GEMINI_API_KEY),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({contents:[{parts:[{text:prompt},{inlineData:{mimeType:mimeType,data:imageBase64}}]}],generationConfig:{temperature:0.25,maxOutputTokens:1400}})});
    const data=await upstream.json();
    if(!upstream.ok) return Response.json({error:upstream.status===429?"Quota gratuit IA atteint ou temporairement indisponible.":"Le fournisseur IA a refusé la demande. Vérifie l’accès gratuit et la clé."},{status:upstream.status===429?429:502,headers});
    const analysis=data.candidates?.[0]?.content?.parts?.map(p=>p.text||"").join("").trim();
    if(!analysis) return Response.json({error:"Réponse IA vide ou bloquée par les filtres de sécurité."},{status:502,headers});
    return Response.json({analysis},{headers});
  } catch { return Response.json({error:"Requête invalide ou erreur temporaire."},{status:400,headers}); }
}};