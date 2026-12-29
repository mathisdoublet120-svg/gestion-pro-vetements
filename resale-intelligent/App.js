import React, { useEffect, useMemo, useState } from "react";
import { Alert, ScrollView, StatusBar, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NicheCatalog from "./src/NicheCatalog";
import ReferenceNicheHome from "./src/ReferenceNicheHome";
import MarketIntelligence from "./src/MarketIntelligence";
import ListingManager from "./src/ListingManager";
import ListingComparator from "./src/ListingComparator";
import { cloud } from "./src/resaleData";

const ANALYSIS_KEY = "ri-niche-analyses-v1";
const MARKET_KEY = "ri-market-observations-v1";
const BUDGET_KEY = "ri-budget-v1";
const GREEN = "#D4AF37";
const MUTED = "#ACA392";
const BG = "#090807";
const PANEL = "#17140F";
const BORDER = "#493B20";
const NAV = [
  ["niches", "Niches", "◇"],
  ["analysis", "Analyse", "⌕"],
  ["compare", "Comparer", "⇄"],
  ["ai", "Recherche", "✧"],
  ["budget", "Budget", "€"]
];

function NicheAIScreen({ onExplore, onAnalyse }) {
  const [criteria,setCriteria]=useState(["favorites","days","price"]);
  const [launched,setLaunched]=useState(false);
  const ideas=[
    {title:"Polaires outdoor vintage",detail:"Patagonia, Columbia, The North Face",note:"Comparer les favoris, le délai de vente et les prix réellement observés."},
    {title:"Vestes workwear",detail:"Carhartt, Dickies, vêtements robustes",note:"Étudier la concurrence, les tailles et les prix d’achat cibles."},
    {title:"Pulls demi-zip",detail:"Ralph Lauren, Chaps, Tommy Hilfiger",note:"Comparer les modèles, les matières et les marges possibles."}
  ];
  const toggle=id=>setCriteria(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
  return <ScrollView style={{flex:1,backgroundColor:BG}} contentContainerStyle={{padding:18,paddingBottom:30}}>
    <Text style={{color:GREEN,fontSize:10,fontWeight:"900",letterSpacing:1.8}}>RECHERCHE DE NICHES</Text>
    <Text style={{color:"#F5F6F8",fontSize:24,fontWeight:"900",marginTop:8}}>Trouvez les niches à étudier</Text>
    <Text style={{color:MUTED,fontSize:12,lineHeight:18,marginTop:6,marginBottom:15}}>Choisis les indicateurs à prendre en compte. Les résultats s’appuient sur les observations que tu renseignes, pas sur des statistiques Vinted en direct.</Text>
    <View style={{backgroundColor:PANEL,borderWidth:1,borderColor:BORDER,borderRadius:18,padding:14,marginBottom:12}}>
      <Text style={{color:"#F5F6F8",fontSize:13,fontWeight:"800",marginBottom:11}}>Critères analysés</Text>
      <View style={{flexDirection:"row",gap:7}}>
        {[["favorites","Favoris"],["days","Temps en ligne"],["price","Prix"]].map(([id,label])=><TouchableOpacity key={id} onPress={()=>toggle(id)} style={{flex:1,minHeight:42,alignItems:"center",justifyContent:"center",paddingHorizontal:6,borderRadius:22,borderWidth:2,borderColor:GREEN,backgroundColor:criteria.includes(id)?"#382E16":"#1A1A1A"}}><Text style={{color:criteria.includes(id)?GREEN:MUTED,fontSize:10,fontWeight:"800",textAlign:"center"}}>{label}</Text></TouchableOpacity>)}
      </View>
      <TouchableOpacity onPress={()=>{setLaunched(true);onAnalyse();}} style={{height:50,borderRadius:14,backgroundColor:GREEN,alignItems:"center",justifyContent:"center",marginTop:13}}>
        <Text style={{color:"#0D0D0D",fontSize:13,fontWeight:"900"}}>Lancer la recherche IA</Text>
      </TouchableOpacity>
    </View>
    <View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginBottom:9}}>
      <Text style={{color:"#F5F6F8",fontSize:16,fontWeight:"900"}}>{launched?"Pistes à analyser":"Pistes de recherche"}</Text>
      <Text style={{color:MUTED,fontSize:10}}>Données à renseigner</Text>
    </View>
    {ideas.map((item,index)=><View key={item.title} style={{backgroundColor:PANEL,borderWidth:1,borderColor:BORDER,borderRadius:17,padding:14,marginBottom:10}}>
      <View style={{flexDirection:"row",alignItems:"center",gap:9}}>
        <View style={{width:28,height:28,borderRadius:14,backgroundColor:index===0?GREEN:"transparent",borderWidth:1,borderColor:GREEN,alignItems:"center",justifyContent:"center"}}><Text style={{color:index===0?"#0D0D0D":GREEN,fontSize:12,fontWeight:"900"}}>{index+1}</Text></View>
        <Text style={{color:"#F5F1E6",fontSize:14,fontWeight:"800",flex:1}}>{item.title}</Text>
      </View>
      <Text style={{color:GREEN,fontSize:11,fontWeight:"700",marginTop:8}}>{item.detail}</Text>
      <Text style={{color:MUTED,fontSize:11,lineHeight:17,marginTop:6}}>{item.note}</Text>
      <TouchableOpacity onPress={onExplore} style={{alignSelf:"flex-start",marginTop:11}}><Text style={{color:GREEN,fontSize:10,fontWeight:"900"}}>ÉTUDIER CETTE NICHE ›</Text></TouchableOpacity>
    </View>)}
    <Text style={{color:MUTED,fontSize:10,lineHeight:16}}>Aucun score de demande n’est inventé : complète les fiches niches pour obtenir un classement fondé sur tes propres relevés.</Text>
  </ScrollView>;
}

function BudgetScreen() {
  const [budget,setBudget]=useState("300");
  const [target,setTarget]=useState("3000");
  const [records,setRecords]=useState({});
  const [loaded,setLoaded]=useState(false);
  useEffect(()=>{
    let alive=true;
    Promise.all([AsyncStorage.getItem(BUDGET_KEY),AsyncStorage.getItem(MARKET_KEY)]).then(([b,m])=>{
      if(!alive)return;
      if(b){try{const x=JSON.parse(b);setBudget(String(x.budget??300));setTarget(String(x.target??3000));}catch{}}
      if(m){try{setRecords(JSON.parse(m)||{});}catch{}}
    }).catch(()=>{}).finally(()=>{if(alive)setLoaded(true);});
    return ()=>{alive=false;};
  },[]);
  const names={fleece:"Polaires outdoor",outdoor:"Vestes outdoor",halfzip:"Pulls demi-zip",hoodie:"Sweats et hoodies",sportswear:"Sportswear vintage",vest:"Doudounes et gilets",polo:"Polos et chemises",trousers:"Jeans et pantalons"};
  const number=v=>{const n=Number(String(v??"").replace(",", "."));return Number.isFinite(n)&&n>0?n:0;};
  const eur=v=>number(v).toLocaleString("fr-FR",{style:"currency",currency:"EUR",maximumFractionDigits:2});
  const plan=useMemo(()=>{
    const cap=number(budget);
    const rows=Object.entries(records).map(([id,r])=>({id,name:names[id]||id,buy:number(r.buyTarget),sell:number(r.salePrice),favorites:number(r.favoritesAvg),days:number(r.daysMedian)})).filter(x=>x.buy>0&&x.sell>x.buy);
    const ranked=rows.map(x=>{
      const r=records[x.id]||{},weights=[];
      const sold=number(r.soldCount),listings=number(r.listingCount),ask=number(r.askPriceAvg);
      const clamp=v=>Math.max(0,Math.min(100,v));
      if(x.buy>0&&x.sell>x.buy){weights.push([clamp(((x.sell-x.buy)/x.sell*100)/40*100),25],[clamp(((x.sell-x.buy)/x.buy*100)/150*100),20]);}
      if(String(r.soldCount??"").trim()!=="")weights.push([clamp(sold/20*100),25]);
      if(String(r.listingCount??"").trim()!=="")weights.push([clamp(100-listings/10*100),15]);
      if(String(r.daysMedian??"").trim()!==""&&x.days>0)weights.push([clamp(x.days<=7?100:x.days<=14?85:x.days<=30?65:x.days<=60?40:15),20]);
      if(String(r.favoritesAvg??"").trim()!=="")weights.push([clamp(x.favorites/25*100),20]);
      if(ask>0&&x.sell>0)weights.push([clamp(100-Math.abs(ask-x.sell)/x.sell*100),15]);
      const total=weights.reduce((a,w)=>a+w[1],0);
      return {...x,score:weights.length<2?null:Math.round(weights.reduce((a,w)=>a+w[0]*w[1],0)/total)};
    }).filter(x=>x.score!==null&&x.score>=40).sort((a,b)=>b.score-a.score);
    if(!ranked.length||cap<=0)return {rows:[],spent:0,left:cap,gross:0};
    const sum=ranked.reduce((a,x)=>a+x.score,0);
    const allocations=ranked.map(x=>({...x,qty:Math.floor((cap*x.score/sum)/x.buy)}));
    let left=cap-allocations.reduce((a,x)=>a+x.qty*x.buy,0),changed=true;
    while(changed){changed=false;for(const x of allocations){if(left>=x.buy){x.qty++;left-=x.buy;changed=true;}}}
    return {rows:allocations,spent:cap-left,left,gross:allocations.reduce((a,x)=>a+x.qty*(x.sell-x.buy),0)};
  },[budget,records]);
  const save=async()=>{
    try{await AsyncStorage.setItem(BUDGET_KEY,JSON.stringify({budget:number(budget),target:number(target)}));Alert.alert("Budget enregistré","Tes paramètres de simulation sont sauvegardés sur cet appareil.");}
    catch{Alert.alert("Enregistrement impossible","Vérifie l’espace disponible sur ton appareil.");}
  };
  return <ScrollView style={{flex:1}} contentContainerStyle={{padding:18,paddingBottom:30}} keyboardShouldPersistTaps="handled">
    <Text style={{color:GREEN,fontSize:10,fontWeight:"900",letterSpacing:1.8}}>PILOTAGE FINANCIER</Text>
    <Text style={{color:"#F5F6F8",fontSize:26,fontWeight:"900",marginTop:8}}>Budget & simulation</Text>
    <Text style={{color:MUTED,fontSize:12,lineHeight:18,marginTop:6,marginBottom:15}}>Répartis ton enveloppe d’achat selon les niches que tu as réellement renseignées.</Text>
    <View style={{backgroundColor:PANEL,borderWidth:1,borderColor:BORDER,borderRadius:18,padding:15}}>
      <Text style={{color:"#D7D9DE",fontSize:11,fontWeight:"800"}}>BUDGET DISPONIBLE (€)</Text>
      <TextInput value={budget} onChangeText={setBudget} keyboardType="decimal-pad" placeholder="300" placeholderTextColor="#777B84" style={{color:"#F7F8FA",fontSize:25,fontWeight:"900",borderBottomWidth:1,borderBottomColor:BORDER,paddingVertical:9}}/>
      <Text style={{color:"#D7D9DE",fontSize:11,fontWeight:"800",marginTop:14}}>OBJECTIF DE CA MENSUEL (€)</Text>
      <TextInput value={target} onChangeText={setTarget} keyboardType="decimal-pad" placeholder="3000" placeholderTextColor="#777B84" style={{color:"#F7F8FA",fontSize:22,fontWeight:"900",borderBottomWidth:1,borderBottomColor:BORDER,paddingVertical:9}}/>
      <TouchableOpacity onPress={save} style={{backgroundColor:GREEN,borderRadius:11,padding:13,alignItems:"center",marginTop:15}}>
        <Text style={{color:"#11170C",fontSize:11,fontWeight:"900"}}>ENREGISTRER LE BUDGET</Text>
      </TouchableOpacity>
    </View>
    <Text style={{color:"#F5F6F8",fontSize:16,fontWeight:"900",marginTop:20,marginBottom:10}}>Répartition indicative</Text>
    {plan.rows.length?plan.rows.map(x=><View key={x.id} style={{backgroundColor:PANEL,borderWidth:1,borderColor:BORDER,borderRadius:15,padding:13,marginBottom:9}}>
      <View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center"}}>
        <View style={{flex:1,marginRight:8}}>
          <Text style={{color:"#F5F6F8",fontWeight:"900",fontSize:13}}>{x.name}</Text>
          <Text style={{color:MUTED,fontSize:10,marginTop:4}}>Indice {x.score}/100 · Achat cible {eur(x.buy)}</Text>
        </View>
        <View style={{alignItems:"flex-end"}}>
          <Text style={{color:GREEN,fontSize:17,fontWeight:"900"}}>{x.qty} article(s)</Text>
          <Text style={{color:MUTED,fontSize:10}}>{eur(x.qty*x.buy)}</Text>
        </View>
      </View>
    </View>):<View style={{backgroundColor:PANEL,borderWidth:1,borderColor:BORDER,borderRadius:15,padding:16}}>
      <Text style={{color:"#F5F6F8",fontWeight:"800",fontSize:13}}>Aucune niche éligible pour le moment</Text>
      <Text style={{color:MUTED,fontSize:11,lineHeight:17,marginTop:6}}>Ajoute un prix d’achat cible et un prix de revente dans les fiches niches. La simulation apparaîtra automatiquement.</Text>
    </View>}
    <View style={{backgroundColor:"#1C261A",borderWidth:1,borderColor:"#536747",borderRadius:16,padding:15,marginTop:5}}>
      <Text style={{color:GREEN,fontSize:10,fontWeight:"900"}}>RÉSUMÉ DE LA SIMULATION</Text>
      <View style={{marginTop:9,flexDirection:"row",justifyContent:"space-between"}}><Text style={{color:"#D5D8DE",fontSize:11}}>Montant réparti</Text><Text style={{color:"#F5F6F8",fontWeight:"800"}}>{eur(plan.spent)}</Text></View>
      <View style={{marginTop:7,flexDirection:"row",justifyContent:"space-between"}}><Text style={{color:"#D5D8DE",fontSize:11}}>Reste disponible</Text><Text style={{color:"#F5F6F8",fontWeight:"800"}}>{eur(plan.left)}</Text></View>
      <View style={{marginTop:7,flexDirection:"row",justifyContent:"space-between"}}><Text style={{color:"#D5D8DE",fontSize:11}}>Marge brute potentielle</Text><Text style={{color:GREEN,fontWeight:"900"}}>{eur(plan.gross)}</Text></View>
    </View>
    <Text style={{color:MUTED,fontSize:10,lineHeight:16,marginTop:12}}>Simulation théorique hors frais, négociation, expédition, invendus et temps passé. Les scores reposent uniquement sur tes saisies, pas sur des statistiques Vinted en direct.</Text>
  </ScrollView>;
}

export default function App() {
  const [tab,setTab]=useState("niches");
  const [analyses,setAnalyses]=useState([]);
  const [loaded,setLoaded]=useState(false);
  const [focusNiche,setFocusNiche]=useState("fleece");
  useEffect(()=>{
    AsyncStorage.getItem(ANALYSIS_KEY).then(raw=>{if(raw)setAnalyses(JSON.parse(raw));}).catch(()=>{}).finally(()=>setLoaded(true));
  },[]);
  const saveAnalysis=async item=>{
    const record={...item,analysisId:String(Date.now()),analyzedAt:new Date().toISOString()};
    const next=[record,...analyses].slice(0,100);
    try{await AsyncStorage.setItem(ANALYSIS_KEY,JSON.stringify(next));setAnalyses(next);setTab("saved");Alert.alert("Analyse enregistrée","La fiche est conservée dans Resale Intelligent. Aucun article n’a été ajouté au stock.");}
    catch(error){Alert.alert("Enregistrement impossible",error?.message||"Vérifie l’espace disponible sur ton appareil.");return;}
    if(cloud){try{const {data:auth,error:authError}=await cloud.auth.getUser();if(authError)throw authError;if(auth?.user?.id){const {error}=await cloud.from("ri_opportunity_analyses").insert({user_id:auth.user.id,item_label:String(item.title||"Article à analyser"),brand:item.brand||null,category:item.category||null,purchase_price:Number(item.buyPrice)||0,target_sale_price:Number(item.targetPrice)||0,estimated_fees:Number(item.fees)||0,other_costs:0,notes:JSON.stringify({...item,analysisId:record.analysisId})});if(error)throw error;}}catch(syncError){console.warn("La fiche est enregistrée localement, mais sa synchronisation cloud a échoué :",syncError?.message||syncError);}}
  };
  const deleteAnalysis=async id=>{const next=analyses.filter(x=>x.analysisId!==id);try{await AsyncStorage.setItem(ANALYSIS_KEY,JSON.stringify(next));setAnalyses(next);}catch(error){Alert.alert("Suppression impossible",error?.message||"Réessaie.");}};
  const title=tab==="saved"?"Mes analyses":tab==="niche-sheets"?"Fiche niche":NAV.find(x=>x[0]===tab)?.[1]||"Resale Intelligent";
  const content=tab==="analysis"
    ? <ListingManager/>
    : tab==="compare"
      ? <ListingComparator onGoAnalysis={()=>setTab("analysis")}/>
      : tab==="niche-sheets"
        ? <MarketIntelligence section="niche-sheets" onNavigate={setTab} focusNiche={focusNiche} onFocusNiche={setFocusNiche}/>
        : tab==="niches"
          ? <ReferenceNicheHome/>
          : tab==="ai"
            ? <NicheAIScreen onExplore={()=>setTab("niches")} onAnalyse={()=>setTab("analysis")}/>
            : tab==="budget"
              ? <BudgetScreen/>
              : <NicheCatalog section="saved" analyses={analyses} onSaveAnalysis={saveAnalysis} onDeleteAnalysis={deleteAnalysis} onNavigate={setTab}/>;
  return <SafeAreaProvider><SafeAreaView edges={["top","bottom"]} style={{flex:1,backgroundColor:BG}}>
    <StatusBar barStyle="light-content" backgroundColor={BG}/>
    <View style={{paddingHorizontal:20,paddingTop:14,paddingBottom:16,backgroundColor:"#000000",borderBottomWidth:2,borderBottomColor:GREEN,borderBottomLeftRadius:22,borderBottomRightRadius:22}}>
      <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}>
        <View style={{flex:1}}>
          <Text style={{color:GREEN,fontSize:10,fontWeight:"800",letterSpacing:2.4,marginBottom:5}}>◆ ACHAT · REVENTE</Text>
          <Text style={{color:GREEN,fontFamily:"Georgia",fontSize:27,fontWeight:"700",letterSpacing:-0.4}}>{tab==="niches"?"Mes niches":tab==="analysis"?"Analyse d’annonce":tab==="compare"?"Comparateur":tab==="ai"?"Recherche IA":tab==="budget"?"Budget":tab==="niche-sheets"?"Fiche niche":"Mes analyses"}</Text>
          <Text style={{color:"#B8B0A0",fontSize:11,marginTop:4}}>{tab==="niches"?"Données de tes recherches":tab==="analysis"?"Analyse tes annonces et leur concurrence":tab==="compare"?"Ton annonce face aux meilleures comparables":tab==="ai"?"Trouve les niches à étudier":tab==="budget"?"Répartis ton budget d’investissement":"Tes données enregistrées"}</Text>
        </View>
        <TouchableOpacity onPress={()=>setTab(tab==="saved"?"niches":"saved")} accessibilityRole="button" accessibilityLabel="Ouvrir mes analyses" style={{width:42,height:42,transform:[{rotate:"45deg"}],borderWidth:1,borderColor:GREEN,alignItems:"center",justifyContent:"center",marginRight:5}}>
          <Text style={{color:GREEN,fontFamily:"Georgia",fontSize:20,transform:[{rotate:"-45deg"}]}}>M</Text>
        </TouchableOpacity>
      </View>
    </View>
    <View style={{flex:1,minHeight:0}}>{content}</View>
    <View style={{flexDirection:"row",alignItems:"stretch",paddingHorizontal:8,paddingTop:8,paddingBottom:6,gap:4,borderTopWidth:1,borderTopColor:"#5A4A1C",backgroundColor:"#000000"}}>
      {NAV.map(([id,label,glyph])=>{const active=tab===id;return <TouchableOpacity key={id} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:active}} onPress={()=>setTab(id)} style={{flex:1,minHeight:53,justifyContent:"center",alignItems:"center",borderRadius:13,backgroundColor:active?GREEN:"transparent",borderWidth:1,borderColor:active?GREEN:"transparent"}}>
        <Text style={{color:active?"#0D0D0D":"#B8B0A0",fontSize:18,lineHeight:22,fontWeight:"800"}}>{glyph}</Text>
        <Text numberOfLines={1} style={{color:active?"#0D0D0D":"#B8B0A0",fontSize:8,fontWeight:active?"900":"700",marginTop:2}}>{label}</Text>
      </TouchableOpacity>;})}
    </View>
    <Text style={{color:"#756F62",textAlign:"center",fontSize:8,paddingTop:3,paddingBottom:2}}>{loaded?"Données conservées sur cet appareil":"Chargement des données…"}</Text>
  </SafeAreaView></SafeAreaProvider>;
}
