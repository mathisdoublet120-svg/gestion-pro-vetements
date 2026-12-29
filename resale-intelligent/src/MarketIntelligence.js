import React, { useEffect, useMemo, useState } from "react";
import { Alert, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "ri-market-observations-v1";
const GREEN = "#35E879";
const MUTED = "#9A9DA5";
const PANEL = { backgroundColor:"#121820", borderWidth:1, borderColor:"#293440", borderRadius:20, padding:17, marginBottom:14, shadowColor:"#000", shadowOpacity:0.14, shadowRadius:14, elevation:3 };
const niches = [
  {id:"fleece",name:"Polaires vintage",category:"Polaire",season:"Automne / hiver",brands:["Patagonia","The North Face","Columbia","Eddie Bauer","Quechua"],models:["Polaire zippée","Demi-zip","Gilet polaire"],sizes:["S","M","L","XL"],colors:["Noir","Bleu marine","Gris","Color block"],checks:"Bouloches, zip, poignets, coutures, étiquette et mesures."},
  {id:"outdoor",name:"Vestes techniques",category:"Veste outdoor",season:"Automne / hiver",brands:["The North Face","Columbia","Arc'teryx","Salomon","Berghaus"],models:["Coquille imperméable","Coupe-vent","Veste doublée"],sizes:["S","M","L","XL"],colors:["Noir","Bleu","Rouge","Vert"],checks:"Coutures, membrane, zip, capuche, doublure et délamination."},
  {id:"halfzip",name:"Pulls demi-zip",category:"Pull",season:"Automne / hiver",brands:["Ralph Lauren","Tommy Hilfiger","Lacoste","Chaps","Gant"],models:["Coton demi-zip","Maille col zippé","Trucker collar"],sizes:["S","M","L","XL"],colors:["Bleu marine","Rouge","Beige","Gris"],checks:"Composition, col, maille, bouloches, broderies et mesures."},
  {id:"hoodie",name:"Sweats et hoodies",category:"Sweat",season:"Toutes saisons",brands:["Nike","Adidas","Carhartt","Champion","Nike ACG"],models:["Hoodie","Crewneck","Zip hoodie"],sizes:["S","M","L","XL"],colors:["Noir","Gris","Bleu","Blanc"],checks:"Taches, cordons, poignets, impression, coutures et usure."},
  {id:"sportswear",name:"Sportswear vintage",category:"Sportswear",season:"Toutes saisons",brands:["Nike","Adidas","Puma","Asics","Under Armour"],models:["Veste de survêtement","Maillot","Pantalon sport"],sizes:["S","M","L","XL"],colors:["Noir","Bleu","Rouge","Blanc"],checks:"Flocage, coutures, authenticité, étiquettes et état."},
  {id:"vest",name:"Doudounes et gilets",category:"Doudoune",season:"Automne / hiver",brands:["Ralph Lauren","The North Face","JOTT","Columbia","Patagonia"],models:["Gilet sans manches","Doudoune légère","Gilet matelassé"],sizes:["S","M","L","XL"],colors:["Noir","Bleu marine","Beige","Rouge"],checks:"Gonflant, coutures, zip, accrocs et rembourrage."},
  {id:"polo",name:"Polos et chemises",category:"Haut",season:"Printemps / été",brands:["Ralph Lauren","Lacoste","Tommy Hilfiger","Fred Perry","Gant"],models:["Polo manches courtes","Chemise oxford","Polo manches longues"],sizes:["S","M","L","XL"],colors:["Blanc","Bleu ciel","Marine","Rose"],checks:"Col, boutons, taches, composition et broderies."},
  {id:"trousers",name:"Jeans et pantalons",category:"Pantalon",season:"Toutes saisons",brands:["Levi's","Carhartt","Dickies","Wrangler","Lee"],models:["Jean droit","Pantalon workwear","Cargo"],sizes:["28","30","32","34","36"],colors:["Bleu denim","Noir","Beige","Kaki"],checks:"Entrejambe, ourlets, fermeture, taches et mesures."}
];

const emptyRecord = () => ({buyTarget:"",salePrice:"",soldCount:"",listingCount:"",daysMedian:"",favoritesAvg:"",askPriceAvg:"",brands:"",models:"",sizes:"",colors:"",notes:""});
const number = value => {
  const parsed = Number(String(value || "").replace(",", "."));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
};
const clamp = value => Math.max(0, Math.min(100, value));
const euro = value => number(value).toLocaleString("fr-FR",{style:"currency",currency:"EUR",maximumFractionDigits:0});
const scoreFor = record => {
  const weights = [];
  const buy = number(record.buyTarget);
  const sale = number(record.salePrice);
  const sold = number(record.soldCount);
  const listings = number(record.listingCount);
  const days = number(record.daysMedian);
  const favorites = number(record.favoritesAvg);
  const askPrice = number(record.askPriceAvg);
  if (buy > 0 && sale > 0 && sale > buy) {
    const margin = (sale-buy)/sale*100;
    const roi = (sale-buy)/buy*100;
    weights.push([clamp(margin/40*100),25],[clamp(roi/150*100),20]);
  }
  if (String(record.soldCount).trim() !== "") weights.push([clamp(sold/20*100),25]);
  if (String(record.listingCount).trim() !== "") weights.push([clamp(100-listings/10*100),15]);
  if (String(record.daysMedian).trim() !== "" && days > 0) weights.push([clamp(days<=7?100:days<=14?85:days<=30?65:days<=60?40:15),20]);
  if (String(record.favoritesAvg).trim() !== "") weights.push([clamp(favorites/25*100),20]);
  if (askPrice > 0 && sale > 0) weights.push([clamp(100-Math.abs(askPrice-sale)/sale*100),15]);
  if (weights.length < 2) return null;
  const totalWeight = weights.reduce((sum,item)=>sum+item[1],0);
  return Math.round(weights.reduce((sum,item)=>sum+item[0]*item[1],0)/totalWeight);
};
const Txt = ({children,style}) => <Text style={[{color:"#F5F6F8"},style]}>{children}</Text>;
const Field = ({label,value,onChangeText,placeholder,keyboardType="default"}) => <View style={{marginTop:9}}><Text style={{color:"#D7D9DE",fontSize:10,fontWeight:"800",marginBottom:5}}>{label}</Text><TextInput value={value||""} onChangeText={onChangeText} placeholder={placeholder||label} placeholderTextColor="#777B84" keyboardType={keyboardType} style={{backgroundColor:"#0D1219",color:"#F7F8FA",borderWidth:1,borderColor:"#303A48",borderRadius:10,padding:10,fontSize:13,minHeight:42}}/></View>;
const Button = ({label,onPress,active=false}) => <TouchableOpacity onPress={onPress} style={{paddingHorizontal:12,paddingVertical:9,borderRadius:18,backgroundColor:active?"#1D4932":"#1A2029",borderWidth:1,borderColor:active?GREEN:"#303946",marginRight:7,marginBottom:7}}><Text style={{color:active?GREEN:"#E5E7EB",fontSize:10,fontWeight:"900"}}>{label}</Text></TouchableOpacity>;
const SectionTitle = ({title,subtitle}) => <View style={{marginBottom:14}}><Txt style={{fontSize:23,fontWeight:"900"}}>{title}</Txt><Txt style={{color:MUTED,fontSize:12,lineHeight:18,marginTop:5}}>{subtitle}</Txt></View>;

export default function MarketIntelligence({section,onNavigate,focusNiche,onFocusNiche}) {
  const [records,setRecords] = useState({});
  const [selected,setSelected] = useState(focusNiche || "fleece");
  const [compare,setCompare] = useState(["fleece","outdoor"]);
  const [loaded,setLoaded] = useState(false);
  const [showDetails,setShowDetails] = useState(false);
  const [showAdvanced,setShowAdvanced] = useState(false);
  const [budgetInput,setBudgetInput] = useState("300");
  const [targetInput,setTargetInput] = useState("3000");
  const [budgetLoaded,setBudgetLoaded] = useState(false);
  useEffect(()=>{
    let alive = true;
    AsyncStorage.getItem(KEY).then(raw=>{
      if(!alive || !raw) return;
      try { setRecords(JSON.parse(raw) || {}); } catch {}
    }).catch(()=>{}).finally(()=>{if(alive)setLoaded(true);});
    return ()=>{alive=false;};
  },[]);
  const update = (id,field,value) => {
    setRecords(old=>({...old,[id]:{...emptyRecord(),...(old[id]||{}),[field]:value}}));
  };
  const save = async next => {
    try { await AsyncStorage.setItem(KEY,JSON.stringify(next)); }
    catch { Alert.alert("Enregistrement impossible","Vérifie l’espace disponible sur ton appareil."); }
  };
  useEffect(()=>{if(loaded)save(records);},[records,loaded]);
  useEffect(()=>{
    let alive = true;
    AsyncStorage.getItem("ri-budget-planner-v1").then(raw=>{
      if(!alive || !raw) return;
      try {
        const saved = JSON.parse(raw);
        if(saved && typeof saved === "object") {
          setBudgetInput(String(saved.budget ?? 300));
          setTargetInput(String(saved.target ?? 3000));
        }
      } catch {}
    }).catch(()=>{}).finally(()=>{if(alive)setBudgetLoaded(true);});
    return ()=>{alive=false;};
  },[]);
  const selectedNiche = niches.find(item=>item.id===selected) || niches[0];
  const scored = useMemo(()=>niches.map(item=>({...item,record:records[item.id]||emptyRecord(),score:scoreFor(records[item.id]||emptyRecord())})).sort((a,b)=>(b.score??-1)-(a.score??-1)),[records]);
  const toggle = id => setCompare(old=>old.includes(id)?old.filter(x=>x!==id):old.length>=4?(Alert.alert("Comparateur","Sélectionne au maximum quatre niches."),old):[...old,id]);
  const metric = (record,key) => String(record[key]||"").trim() ? record[key] : "—";
  const record = records[selected] || emptyRecord();
  const score = scoreFor(record);
  const input = (label,key,placeholder,type) => <Field label={label} value={record[key]} placeholder={placeholder} keyboardType={type||"default"} onChangeText={value=>update(selected,key,value)}/>;
  const heading = section==="radar" ? ["Radar des niches","Classe les pistes à partir de tes observations de prix, ventes comparables et concurrence."] :
    section==="compare" ? ["Comparateur de niches","Compare jusqu’à quatre niches avec les mêmes indicateurs de recherche."] :
    section==="trends" ? ["Tendances saisonnières","Repères de saison pour planifier tes recherches. À confirmer avec des annonces et ventes observées."] :
    section==="budget" ? ["Budget & simulation","Répartis ton budget à partir des prix et scores que tu as réellement renseignés."] :
    ["Fiches niches","Centralise les marques, modèles, tailles, couleurs et repères d’achat par niche."];
  return <ScrollView style={{flex:1}} contentContainerStyle={{paddingHorizontal:18,paddingTop:20,paddingBottom:36}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
    <SectionTitle title={heading[0]} subtitle={heading[1]}/>
    {section==="radar" ? <>
      <View style={{backgroundColor:"#14251B",padding:17,borderRadius:18,marginBottom:14}}><Text style={{color:GREEN,fontSize:10,fontWeight:"900",letterSpacing:1.5}}>RADAR · INDICE DE RECHERCHE</Text><Txt style={{fontSize:24,fontWeight:"900",marginTop:7}}>Où regarder en premier ?</Txt><Txt style={{color:"#B7C9BD",fontSize:10,lineHeight:16,marginTop:5}}>Classement calculé uniquement à partir de tes observations saisies. Il ne mesure pas les ventes réelles de toute la plateforme.</Txt></View><View style={{paddingHorizontal:2}}>{scored.map((item,index)=><TouchableOpacity key={item.id} onPress={()=>{setSelected(item.id);onFocusNiche?.(item.id);onNavigate?.("niche-sheets");}} style={{flexDirection:"row",alignItems:"center",paddingVertical:15,borderBottomWidth:1,borderBottomColor:"#28303A"}}><Txt style={{width:28,color:MUTED,fontSize:11,fontWeight:"900"}}>{String(index+1).padStart(2,"0")}</Txt><View style={{flex:1,marginRight:12}}><Txt style={{fontSize:13,fontWeight:"900"}}>{item.name}</Txt><Txt style={{color:MUTED,fontSize:9,marginTop:4}}>{item.season} · {item.brands.slice(0,2).join(", ")}</Txt><View style={{height:4,backgroundColor:"#29313B",borderRadius:4,overflow:"hidden",marginTop:9}}><View style={{height:4,width:(item.score||0)+"%",backgroundColor:GREEN}}/></View></View><View style={{alignItems:"flex-end",minWidth:52}}><Txt style={{fontSize:18,fontWeight:"900",color:item.score===null?MUTED:item.score>=70?GREEN:"#E8BD79"}}>{item.score===null?"—":item.score}</Txt><Text style={{fontSize:8,color:MUTED}}>SUR 100</Text></View><Text style={{color:GREEN,fontSize:18,marginLeft:8}}>›</Text></TouchableOpacity>)}</View>
      <View style={PANEL}><Txt style={{fontSize:12,fontWeight:"900"}}>Méthode de calcul</Txt><Txt style={{color:MUTED,fontSize:10,lineHeight:17,marginTop:6}}>Marge potentielle 25 % · ROI potentiel 20 % · ventes comparables observées 25 % · concurrence observée 15 % · délai de vente observé 15 %. Les critères non renseignés sont exclus du calcul.</Txt></View>
    </> : null}
    {section==="niche-sheets" ? <>
      <View style={{marginBottom:12}}>
        <Txt style={{fontSize:12,fontWeight:"800",marginBottom:8}}>1. CHOISIS TA NICHE</Txt>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {niches.map(item=><Button key={item.id} label={item.name} active={selected===item.id} onPress={()=>{setSelected(item.id);setShowDetails(false);setShowAdvanced(false);}}/>)}
        </ScrollView>
      </View>
      <View style={PANEL}>
        <Txt style={{fontSize:19,fontWeight:"900"}}>{selectedNiche.name}</Txt>
        <Txt style={{color:MUTED,fontSize:11,marginTop:4}}>{selectedNiche.category} · {selectedNiche.season}</Txt>
        <TouchableOpacity onPress={()=>setShowDetails(v=>!v)} style={{marginTop:12,paddingVertical:10,borderTopWidth:1,borderTopColor:"#293440",flexDirection:"row",justifyContent:"space-between"}}>
          <Txt style={{fontSize:11,fontWeight:"800",color:GREEN}}>{showDetails?"Masquer les repères":"Voir les marques et modèles conseillés"}</Txt>
          <Txt style={{color:GREEN}}>{showDetails?"−":"＋"}</Txt>
        </TouchableOpacity>
        {showDetails ? <View style={{gap:9}}>
          {[["Marques",selectedNiche.brands.join(" · ")],["Modèles",selectedNiche.models.join(" · ")],["Tailles",selectedNiche.sizes.join(" · ")],["Couleurs",selectedNiche.colors.join(" · ")],["À vérifier",selectedNiche.checks]].map(([label,value])=><View key={label}><Txt style={{fontSize:10,fontWeight:"900",color:MUTED}}>{label.toUpperCase()}</Txt><Txt style={{fontSize:11,lineHeight:17,marginTop:3}}>{value}</Txt></View>)}
        </View>:null}
      </View>
      <View style={PANEL}>
        <Txt style={{fontSize:14,fontWeight:"900"}}>2. Tes chiffres clés</Txt>
        <Txt style={{fontSize:10,color:MUTED,marginTop:4}}>Renseigne seulement ce que tu connais. Le score se complète automatiquement.</Txt>
        {input("Prix d’achat maximum (€)","buyTarget","Ex. 15","decimal-pad")}
        {input("Prix de revente réaliste (€)","salePrice","Ex. 45","decimal-pad")}
        {input("Favoris moyens par annonce","favoritesAvg","Ex. 12","numeric")}
        {input("Temps moyen en ligne (jours)","daysMedian","Ex. 18","numeric")}
        <View style={{marginTop:13,backgroundColor:"#0D1218",borderRadius:13,padding:13}}>
          <Txt style={{fontSize:9,fontWeight:"900",color:MUTED}}>POTENTIEL DE LA NICHE</Txt>
          <Txt style={{fontSize:27,fontWeight:"900",color:score===null?MUTED:score>=70?GREEN:"#E8BD79",marginTop:3}}>{score===null?"À compléter":score+"/100"}</Txt>
          <Txt style={{fontSize:10,color:MUTED,marginTop:4}}>Marge brute indicative : {number(record.salePrice)>number(record.buyTarget)&&number(record.salePrice)>0?euro(number(record.salePrice)-number(record.buyTarget)):"—"} · ROI : {number(record.buyTarget)>0&&number(record.salePrice)>number(record.buyTarget)?Math.round((number(record.salePrice)-number(record.buyTarget))/number(record.buyTarget)*100)+"%":"—"}</Txt>
        </View>
        <TouchableOpacity onPress={()=>setShowAdvanced(v=>!v)} style={{marginTop:13,paddingVertical:11,borderTopWidth:1,borderTopColor:"#293440",flexDirection:"row",justifyContent:"space-between"}}>
          <Txt style={{fontSize:11,fontWeight:"800"}}>{showAdvanced?"Masquer les autres critères":"Ajouter des critères (facultatif)"}</Txt>
          <Txt style={{color:GREEN}}>{showAdvanced?"−":"＋"}</Txt>
        </TouchableOpacity>
        {showAdvanced ? <View>
          {input("Ventes comparables observées (30 jours)","soldCount","Ex. 8","numeric")}
          {input("Annonces concurrentes","listingCount","Ex. 35","numeric")}
          {input("Prix moyen affiché (€)","askPriceAvg","Ex. 39","decimal-pad")}
          {input("Marques prioritaires","brands","Ex. Patagonia, Columbia")}
          {input("Modèles recherchés","models","Ex. Denali, demi-zip")}
          {input("Tailles","sizes","Ex. S, M, L")}
          {input("Couleurs","colors","Ex. noir, bleu marine")}
          {input("Notes personnelles","notes","Tes observations…")}
        </View>:null}
        <TouchableOpacity onPress={()=>{save(records);Alert.alert("Fiche enregistrée","Tes observations pour "+selectedNiche.name+" sont sauvegardées.");}} style={{backgroundColor:GREEN,padding:14,borderRadius:12,alignItems:"center",marginTop:12}}>
          <Text style={{color:"#07140B",fontWeight:"900",fontSize:12}}>ENREGISTRER MA NICHE</Text>
        </TouchableOpacity>
      </View>
    </> : null}
    {section==="compare" ? <>
      <View style={PANEL}><Txt style={{fontSize:13,fontWeight:"900"}}>Sélectionne 2 à 4 niches</Txt><Txt style={{color:MUTED,fontSize:10,marginTop:5}}>Les valeurs affichées proviennent de tes fiches de recherche enregistrées.</Txt><View style={{flexDirection:"row",flexWrap:"wrap",marginTop:11}}>{niches.map(item=><Button key={item.id} label={item.name} active={compare.includes(item.id)} onPress={()=>toggle(item.id)}/>)}</View></View>
      {compare.length<2?<View style={PANEL}><Txt style={{color:MUTED,fontSize:12}}>Choisis au moins deux niches pour afficher le comparatif.</Txt></View>:compare.map(id=>{const item=niches.find(x=>x.id===id);const data=records[id]||emptyRecord();const value=scoreFor(data);return <View key={id} style={PANEL}><View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center"}}><Txt style={{fontSize:14,fontWeight:"900",flex:1}}>{item.name}</Txt><Txt style={{fontSize:20,fontWeight:"900",color:value===null?MUTED:value>=70?GREEN:"#E8BD79"}}>{value===null?"—":value+"/100"}</Txt></View><View style={{marginTop:10,gap:7}}>{[["Achat cible",data.buyTarget?euro(data.buyTarget):"—"],["Revente comparable",data.salePrice?euro(data.salePrice):"—"],["Prix affiché moyen",data.askPriceAvg?euro(data.askPriceAvg):"—"],["Favoris moyens",metric(data,"favoritesAvg")],["Ventes observées / 30 j",metric(data,"soldCount")],["Annonces concurrentes",metric(data,"listingCount")],["Temps moyen en ligne",data.daysMedian?data.daysMedian+" jours":"—"],["ROI indicatif",number(data.buyTarget)>0&&number(data.salePrice)>number(data.buyTarget)?Math.round((number(data.salePrice)-number(data.buyTarget))/number(data.buyTarget)*100)+"%":"—"]].map(([label,val])=><View key={label} style={{flexDirection:"row",justifyContent:"space-between",borderBottomWidth:1,borderBottomColor:"#2A3039",paddingBottom:6}}><Text style={{color:MUTED,fontSize:10}}>{label}</Text><Txt style={{fontSize:11,fontWeight:"800"}}>{val}</Txt></View>)}</View><TouchableOpacity onPress={()=>{setSelected(id);onFocusNiche?.(id);onNavigate?.("niche-sheets");}} style={{marginTop:10}}><Text style={{color:GREEN,fontSize:10,fontWeight:"900"}}>SÉLECTIONNER CETTE NICHE POUR MODIFICATION ›</Text></TouchableOpacity></View>;})}
    </> : null}
    {section==="budget" ? <>
      <View style={{backgroundColor:"#14251B",padding:17,borderRadius:18,marginBottom:14}}>
        <Text style={{color:GREEN,fontSize:10,fontWeight:"900",letterSpacing:1.5}}>PLANIFICATEUR D’ACHAT</Text>
        <Txt style={{fontSize:23,fontWeight:"900",marginTop:7}}>Comment utiliser ton budget ?</Txt>
        <Txt style={{color:"#B7C9BD",fontSize:10,lineHeight:16,marginTop:5}}>La simulation utilise tes prix d’achat cibles, tes prix de revente et le score de tes fiches niches. Elle ne prédit pas les ventes et ne réserve aucun achat.</Txt>
      </View>
      <View style={PANEL}>
        <Field label="Budget disponible (€)" value={budgetInput} onChangeText={setBudgetInput} keyboardType="decimal-pad" placeholder="300"/>
        <Field label="Objectif de chiffre d’affaires (€)" value={targetInput} onChangeText={setTargetInput} keyboardType="decimal-pad" placeholder="3000"/>
        <TouchableOpacity onPress={async()=>{
          const next={budget:Math.max(0,number(budgetInput)),target:Math.max(0,number(targetInput))};
          setBudgetInput(String(next.budget));setTargetInput(String(next.target));
          try{await AsyncStorage.setItem("ri-budget-planner-v1",JSON.stringify(next));Alert.alert("Budget enregistré","Tes paramètres de simulation sont sauvegardés sur cet appareil.");}
          catch{Alert.alert("Enregistrement impossible","Vérifie l’espace disponible sur ton appareil.");}
        }} style={{backgroundColor:GREEN,padding:13,borderRadius:12,alignItems:"center",marginTop:12}}>
          <Text style={{color:"#07140B",fontWeight:"900",fontSize:11}}>ENREGISTRER LE BUDGET</Text>
        </TouchableOpacity>
      </View>
      {(()=>{
        const amount=Math.max(0,number(budgetInput));
        const goal=Math.max(0,number(targetInput));
        const eligible=niches.map(item=>({item,data:records[item.id]||emptyRecord(),score:scoreFor(records[item.id]||emptyRecord())}))
          .filter(row=>row.score!==null&&row.score>0&&number(row.data.buyTarget)>0&&number(row.data.salePrice)>number(row.data.buyTarget))
          .sort((a,b)=>b.score-a.score);
        if(!eligible.length)return <View style={PANEL}><Txt style={{fontSize:13,fontWeight:"900"}}>Pas encore assez de données</Txt><Txt style={{color:MUTED,fontSize:11,lineHeight:17,marginTop:6}}>Complète au moins une fiche niche avec un prix d’achat cible, un prix de revente supérieur et suffisamment d’observations pour calculer son score. Elle apparaîtra ici automatiquement.</Txt><TouchableOpacity onPress={()=>onNavigate?.("niche-sheets")} style={{marginTop:12}}><Text style={{color:GREEN,fontSize:11,fontWeight:"900"}}>COMPLÉTER MES FICHES ›</Text></TouchableOpacity></View>;
        const totalScore=eligible.reduce((sum,row)=>sum+Math.max(1,row.score),0);
        const plan=eligible.map(row=>({ ...row,qty:Math.floor((amount*row.score/totalScore)/number(row.data.buyTarget)) }));
        let remaining=amount-plan.reduce((sum,row)=>sum+row.qty*number(row.data.buyTarget),0);
        let progressed=true;
        while(progressed){
          progressed=false;
          for(const row of plan){
            const cost=number(row.data.buyTarget);
            if(cost>0&&remaining+0.0001>=cost){row.qty+=1;remaining-=cost;progressed=true;}
          }
        }
        const invested=amount-remaining;
        const units=plan.reduce((sum,row)=>sum+row.qty,0);
        const revenue=plan.reduce((sum,row)=>sum+row.qty*number(row.data.salePrice),0);
        const gross= revenue-invested;
        return <>
          <View style={{flexDirection:"row",flexWrap:"wrap",gap:8,marginBottom:13}}>
            {[["Investissement",euro(invested)],["Reste",euro(remaining)],["Articles estimés",String(units)],["Marge brute estimée",euro(gross)]].map(([label,value])=><View key={label} style={{flexGrow:1,flexBasis:"45%",backgroundColor:"#111820",borderWidth:1,borderColor:"#293440",borderRadius:14,padding:13}}><Text style={{color:MUTED,fontSize:9,fontWeight:"800"}}>{label.toUpperCase()}</Text><Txt style={{fontSize:18,fontWeight:"900",color:label==="Marge brute estimée"?(gross>=0?GREEN:"#F18B85"):"#F5F6F8",marginTop:5}}>{value}</Txt></View>)}
          </View>
          <View style={PANEL}>
            <Txt style={{fontSize:14,fontWeight:"900"}}>Répartition indicative</Txt>
            <Txt style={{color:MUTED,fontSize:10,lineHeight:16,marginTop:4}}>Les niches avec un meilleur score reçoivent une part plus importante du budget. Les quantités sont arrondies à des articles entiers.</Txt>
            {plan.map(row=><View key={row.item.id} style={{paddingVertical:12,borderBottomWidth:1,borderBottomColor:"#293440"}}>
              <View style={{flexDirection:"row",justifyContent:"space-between",gap:8}}>
                <View style={{flex:1}}><Txt style={{fontSize:12,fontWeight:"900"}}>{row.item.name}</Txt><Txt style={{fontSize:9,color:MUTED,marginTop:3}}>Score {row.score}/100 · Achat cible {euro(row.data.buyTarget)} · Revente {euro(row.data.salePrice)}</Txt></View>
                <View style={{alignItems:"flex-end"}}><Txt style={{color:GREEN,fontSize:16,fontWeight:"900"}}>{row.qty} article(s)</Txt><Txt style={{fontSize:9,color:MUTED}}>{euro(row.qty*number(row.data.buyTarget))}</Txt></View>
              </View>
              <View style={{height:5,backgroundColor:"#29313B",borderRadius:5,overflow:"hidden",marginTop:8}}><View style={{height:5,width:(amount>0?Math.min(100,row.qty*number(row.data.buyTarget)/amount*100):0)+"%",backgroundColor:GREEN}}/></View>
            </View>)}
            <View style={{backgroundColor:"#0D1218",borderRadius:11,padding:12,marginTop:12}}>
              <Txt style={{fontSize:10,fontWeight:"900",color:GREEN}}>OBJECTIF DE CA</Txt>
              <Txt style={{fontSize:12,marginTop:5}}>Chiffre d’affaires potentiel si tout est revendu : {euro(revenue)}.</Txt>
              <Txt style={{fontSize:11,color:goal>0&&revenue>=goal?GREEN:MUTED,marginTop:4}}>{goal>0?(revenue>=goal?"Objectif atteint dans cette simulation.":"Objectif non atteint dans cette simulation."):"Aucun objectif mensuel renseigné."}</Txt>
            </View>
          </View>
        </>;
      })()}
      <Txt style={{color:MUTED,fontSize:9,lineHeight:14,marginTop:4}}>Simulation brute hors frais de plateforme, négociation, expédition, invendus et temps passé. Ne dépense pas tout ton budget sur la seule base d’un score.</Txt>
    </> : null}
    {section==="trends" ? <>
      <View style={PANEL}><Txt style={{fontSize:13,fontWeight:"900"}}>Lecture saisonnière</Txt><Txt style={{color:MUTED,fontSize:10,lineHeight:16,marginTop:5}}>Ces fenêtres sont des hypothèses de planification générales, pas des tendances mesurées sur Vinted. Confirme-les par tes observations.</Txt></View>
      {[{title:"Automne / hiver",window:"Septembre à février",ids:["fleece","outdoor","halfzip","vest"],note:"Préparer les recherches de polaires, vestes techniques, pulls demi-zip et gilets matelassés avant le pic de froid."},{title:"Printemps / été",window:"Mars à août",ids:["polo","sportswear","trousers"],note:"Étudier les polos, chemises légères, sportswear et pantalons adaptés à la saison."},{title:"Toute l’année",window:"Recherche continue",ids:["hoodie","sportswear","trousers"],note:"Suivre les basiques, vêtements de sport et pièces workwear sans supposer une demande constante."}].map(group=><View key={group.title} style={PANEL}><Txt style={{fontSize:15,fontWeight:"900",color:GREEN}}>{group.title}</Txt><Txt style={{color:MUTED,fontSize:10,marginTop:4}}>{group.window}</Txt><Txt style={{fontSize:11,lineHeight:18,marginTop:8}}>{group.note}</Txt><View style={{flexDirection:"row",flexWrap:"wrap",marginTop:9}}>{group.ids.map(id=>{const item=niches.find(x=>x.id===id);return <Button key={id} label={item.name} active={false} onPress={()=>{setSelected(id);onNavigate?.("niche-sheets");}}/>;})}</View></View>)}
      <View style={PANEL}><Txt style={{fontSize:13,fontWeight:"900"}}>Routine de validation hebdomadaire</Txt>{["Comparer les prix de plusieurs annonces similaires.","Noter les ventes conclues réellement observées, si disponibles.","Compter les annonces concurrentes et repérer les doublons.","Actualiser les prix d’achat cibles et délais constatés.","Écarter les niches dont les marges reposent uniquement sur des prix affichés."].map((line,index)=><View key={line} style={{flexDirection:"row",marginTop:9}}><Txt style={{color:GREEN,fontWeight:"900",marginRight:8}}>{index+1}.</Txt><Txt style={{color:"#D5D8DE",fontSize:11,lineHeight:17,flex:1}}>{line}</Txt></View>)}</View>
    </> : null}
    <Txt style={{color:MUTED,fontSize:9,lineHeight:14,marginTop:4}}>Les repères de marque, modèle et saison servent à guider la recherche. Les scores et marges dépendent de tes observations et ne garantissent ni vente ni bénéfice.</Txt>
  </ScrollView>;
}
