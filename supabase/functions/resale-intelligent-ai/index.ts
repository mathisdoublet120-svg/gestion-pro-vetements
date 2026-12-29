const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return new Response(JSON.stringify({error:"Method not allowed"}),{status:405,headers:{...cors,"Content-Type":"application/json"}});
 try{
  const key=Deno.env.get("OPENAI_API_KEY");if(!key)throw new Error("OPENAI_API_KEY manquante dans les secrets Supabase.");
  const {action,listing={},competitors=[],images=[]}=await req.json();
  const instruction=action==="fill"?"À partir des photos et données visibles, propose un titre français précis, une description honnête sans inventer marque, taille ou état, et un prix de revente indicatif en euros. Réponds uniquement en JSON valide avec title, description, price.":"Analyse cette annonce en français. Donne au maximum 5 problèmes concrets et corrections actionnables en comparant avec les concurrents. N'invente aucun chiffre et ne prétends pas connaître les statistiques Vinted.";
  const content=[{type:"input_text",text:instruction+"\nANNONCE : "+JSON.stringify(listing)+"\nCONCURRENTS : "+JSON.stringify(competitors)}];
  for(const image of (Array.isArray(images)?images.slice(0,4):[]))if(typeof image==="string"&&image.startsWith("data:image/"))content.push({type:"input_image",image_url:image});
  const response=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({model:"gpt-4.1-mini",input:[{role:"user",content}],max_output_tokens:700})});
  const data=await response.json();if(!response.ok)throw new Error(data?.error?.message||"Erreur du service IA.");
  const text=data.output?.flatMap(x=>x.content||[]).find(x=>x.type==="output_text")?.text||"";
  if(action==="fill"){let result={};try{result=JSON.parse(text.trim())}catch{}return new Response(JSON.stringify({result}),{headers:{...cors,"Content-Type":"application/json"}});}
  return new Response(JSON.stringify({text}),{headers:{...cors,"Content-Type":"application/json"}});
 }catch(error){return new Response(JSON.stringify({error:error?.message||"Erreur IA"}),{status:500,headers:{...cors,"Content-Type":"application/json"}});}
});
