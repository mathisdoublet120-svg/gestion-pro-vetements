import React, { useMemo, useState } from "react";
import { ScrollView, View, Text, Pressable, TextInput, StyleSheet, Alert, Image, Linking } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NicheCatalog from "./src/NicheCatalog";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import { cloud, cloudConfigured, signInAndLoadWorkspace, restoreCloudSession, summarizeWorkspace, loadBotOpportunities } from "./src/resaleData";

const GOLD = "#D6B45F";
const MUTED = "#9A9A9A";
const modules = [
  ["home", "Vue d'ensemble", "Synthèse du business"],
  ["feed", "Live Feed", "Opportunités détectées par le bot"],
  ["radar", "Radar des niches", "Repérer les marchés intéressants"],
  ["stock", "Stock", "Consulter les articles enregistrés"],
  ["scanner", "Scanner", "Calculer une opportunité"],
  ["assistant", "Assistant IA", "Obtenir un diagnostic"],
  ["strategy", "Stratégie", "Organiser les prochaines actions"],
  ["market", "Market Intelligence", "Suivre les tendances sourcées"],
  ["analytics", "Analyses", "Comprendre les performances"],
  ["settings", "Centre de contrôle", "Objectifs et connexions"]
];

function Card({ children, style }) { return <View style={[s.card, style]}>{children}</View>; }
function Heading({ children }) { return <Text style={s.heading}>{children}</Text>; }
function Metric({ label, value, note }) {
  return <Card style={{ flex: 1 }}><Text style={s.muted}>{label}</Text><Text style={s.metric}>{value}</Text>{note ? <Text style={s.note}>{note}</Text> : null}</Card>;
}

export default function App() {
  return <SafeAreaProvider><AppContent /></SafeAreaProvider>;
}

function AppContent() {
  const insets = useSafeAreaInsets();
  const [active, setActive] = useState("home");
  const [buy, setBuy] = useState("30");
  const [sell, setSell] = useState("65");
  const [fees, setFees] = useState("4");
  const [extra, setExtra] = useState("0");
  const [goal, setGoal] = useState("3000");
  const [budget, setBudget] = useState("300");
  const [assistantQuestion, setAssistantQuestion] = useState("");
  const [saved, setSaved] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [cloudState, setCloudState] = useState("disconnected");
  const [cloudError, setCloudError] = useState("");
  const [workspaceStats, setWorkspaceStats] = useState(null);
  const [workspaceData, setWorkspaceData] = useState(null);
  const [workspaceUpdatedAt, setWorkspaceUpdatedAt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [savedAnalyses, setSavedAnalyses] = useState([]);
  const [botOpportunities, setBotOpportunities] = useState([]);
  const [feedLoading, setFeedLoading] = useState(false);
  const [feedError, setFeedError] = useState("");
  const [selectedOpportunity, setSelectedOpportunity] = useState(null);
  const refreshBotFeed = async () => {
    setFeedLoading(true); setFeedError("");
    try { setBotOpportunities(await loadBotOpportunities()); }
    catch (error) { setFeedError(error?.message || "Chargement du Live Feed impossible."); }
    finally { setFeedLoading(false); }
  };
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const prepareStockDraft = async item => {
    try {
      const key = "ri-stock-drafts-v1";
      const draft = { ...item, draftId: Date.now().toString(), preparedAt: new Date().toISOString() };
      const existing = JSON.parse((await AsyncStorage.getItem(key)) || "[]");
      await AsyncStorage.setItem(key, JSON.stringify([draft, ...existing]));
      let cloudSaved = false;
      if (cloud) {
        const { data: auth } = await cloud.auth.getUser();
        if (auth?.user?.id) {
          const { error } = await cloud.from("ri_opportunity_analyses").insert({
            user_id: auth.user.id, item_label: String(item.title || "Vêtement"), brand: item.brand || null, category: item.category || null,
            purchase_price: Number(item.buyPrice) || 0, target_sale_price: Number(item.targetPrice) || 0,
            estimated_fees: Number(item.fees) || 0, other_costs: 0, notes: JSON.stringify({ ...item, localDraftId: draft.draftId })
          });
          if (error) throw error;
          cloudSaved = true;
        }
      }
      Alert.alert(cloudSaved ? "Fiche synchronisée" : "Fiche enregistrée", cloudSaved ? "Analyse enregistrée dans Resale Intelligent. L'article reste à valider avant son entrée dans le stock." : "Fiche conservée sur ce téléphone. Connecte Supabase pour la synchroniser. Elle n'est pas encore dans le stock opérationnel.");
    } catch (error) { Alert.alert("Enregistrement impossible", error?.message || "Réessaie."); }
  };
  const applyWorkspace = result => {
    setWorkspaceData(result.workspace || {});
    setWorkspaceStats(summarizeWorkspace(result.workspace));
    setWorkspaceUpdatedAt(result.updatedAt || null);
    setCloudState("connected");
    setCloudError("");
  };
  const connectWorkspace = async () => {
    if (!email.trim() || !password) {
      setCloudError("Renseigne l'adresse e-mail et le mot de passe de ton compte Resale Studio.");
      return;
    }
    setBusy(true);
    setCloudError("");
    try { applyWorkspace(await signInAndLoadWorkspace(email, password)); }
    catch (error) {
      setCloudState("error");
      setCloudError(error?.message || "Connexion impossible.");
    } finally { setBusy(false); }
  };
  React.useEffect(() => {
    let active = true;
    AsyncStorage.multiGet(["ri-goal-v1","ri-budget-v1","ri-scanner-history-v1"]).then(entries => {
      if (!active) return;
      const values = Object.fromEntries(entries);
      if (values["ri-goal-v1"]) setGoal(values["ri-goal-v1"]);
      if (values["ri-budget-v1"]) setBudget(values["ri-budget-v1"]);
      if (values["ri-scanner-history-v1"]) { try { setSavedAnalyses(JSON.parse(values["ri-scanner-history-v1"])); } catch (error) {} }
      setSettingsLoaded(true);
    }).catch(() => setSettingsLoaded(true));
    restoreCloudSession().then(result => { if (active && result) applyWorkspace(result); })
      .catch(error => { if (active) { setCloudState("error"); setCloudError(error?.message || "Lecture cloud impossible."); } });
    return () => { active = false; };
  }, []);

  React.useEffect(() => {
    if (!settingsLoaded) return;
    AsyncStorage.multiSet([["ri-goal-v1", String(goal)], ["ri-budget-v1", String(budget)]]).catch(() => {});
  }, [goal, budget, settingsLoaded]);

  const profit = useMemo(() => (Number(sell)||0) - (Number(buy)||0) - (Number(fees)||0) - (Number(extra)||0), [buy,sell,fees,extra]);
  const roi = Number(buy) > 0 ? profit / Number(buy) * 100 : 0;
  const current = modules.find(x => x[0] === active) || modules[0];
  React.useEffect(() => { if (active === "feed") refreshBotFeed(); }, [active]);

  const nav = (id) => setActive(id);
  const Header = ({ style }) => <View style={[s.header,style]}>
    <View><Text style={s.brand}>RESALE <Text style={{color:GOLD}}>BOT PRO</Text></Text><Text style={s.eyebrow}>CENTRAL BUSINESS INTELLIGENCE</Text></View>
    <View style={s.avatar}><Text style={{color:GOLD,fontWeight:"800"}}>RB</Text></View>
  </View>;

  const Dashboard = () => <>
    <Text style={s.eyebrow}>ESPACE DE PILOTAGE</Text>
    <Text style={s.title}>Ton business,{"\n"}en un seul endroit.</Text>
    <Text style={s.sub}>Pilotage basé sur les données de Resale Studio lorsque la connexion cloud est active.</Text>
    <View style={s.row}><Metric label="Objectif mensuel" value={goal + " €"} note="Objectif configuré"/><Metric label="Budget d'achat" value={budget + " €"} note="Budget configuré"/></View>
    {workspaceStats ? <View style={s.row}><Metric label="CA total" value={workspaceStats.revenue.toFixed(2) + " €"} note={workspaceStats.salesCount + " ventes enregistrées"}/><Metric label="Résultat estimé" value={workspaceStats.profit.toFixed(2) + " €"} note={workspaceStats.stockCount + " références en stock"}/></View> : null}
    {workspaceStats ? <Card><Text style={s.goldLabel}>DONNÉES RESALE STUDIO</Text><Text style={s.cardTitle}>CA du mois : {workspaceStats.monthRevenue.toFixed(2)} €</Text><Text style={s.body}>Résultat estimé du mois : {workspaceStats.monthProfit.toFixed(2)} €</Text><Text style={s.note}>Dernière mise à jour : {workspaceUpdatedAt ? new Date(workspaceUpdatedAt).toLocaleString("fr-FR") : "non renseignée"}.</Text></Card> : null}
    <Card><Text style={s.goldLabel}>CENTRE DE DÉCISIONS</Text><Text style={s.cardTitle}>Commence par analyser une opportunité.</Text><Text style={s.body}>Le scanner calcule une marge indicative. Le radar permet de documenter les niches et leurs sources.</Text><Pressable style={s.primary} onPress={()=>nav("scanner")}><Text style={s.primaryText}>Ouvrir le scanner</Text></Pressable></Card>
    <Heading>Accès rapide</Heading>
    <View style={s.grid}>{modules.slice(1,7).map(m=><Pressable key={m[0]} style={s.tile} onPress={()=>nav(m[0])}><Text style={s.tileTitle}>{m[1]}</Text><Text style={s.note}>{m[2]}</Text></Pressable>)}</View>
    <Text style={s.disclaimer}>{workspaceStats ? "Indicateurs lus depuis Resale Studio. Résultat indicatif selon les champs enregistrés." : "Aucune donnée de vente réelle chargée : connecte Resale Studio dans le Centre de contrôle."}</Text>
  </>;

  const Scanner = () => <>
    <Heading>Scanner de rentabilité</Heading>
    <Text style={s.sub}>Renseigne les coûts et le prix de revente envisagé.</Text>
    {[["Prix d'achat (€)",buy,setBuy],["Prix de revente (€)",sell,setSell],["Frais estimés (€)",fees,setFees],["Autres coûts (€)",extra,setExtra]].map(([label,value,set])=><View key={label} style={{marginBottom:14}}><Text style={s.label}>{label}</Text><TextInput value={value} onChangeText={set} keyboardType="decimal-pad" style={s.input}/></View>)}
    <Card><Text style={s.muted}>Bénéfice estimé</Text><Text style={[s.metric,{color:profit>=0? "#79C99A":"#F08A83"}]}>{profit.toFixed(2)} €</Text><View style={s.separator}/><View style={s.rowBetween}><Text style={s.body}>ROI sur achat</Text><Text style={s.value}>{roi.toFixed(1)} %</Text></View><Text style={s.note}>Calcul indicatif avant impôts et coûts non renseignés. Les frais réels dépendent de la transaction.</Text></Card>
    <Pressable style={s.primary} onPress={async()=>{const item={id:Date.now().toString(),buy:Number(buy)||0,sell:Number(sell)||0,fees:Number(fees)||0,extra:Number(extra)||0,profit,roi,createdAt:new Date().toISOString()};const next=[item,...savedAnalyses].slice(0,100);setSavedAnalyses(next);try{await AsyncStorage.setItem("ri-scanner-history-v1",JSON.stringify(next));setSaved(true);}catch(error){Alert.alert("Erreur",error?.message||"Sauvegarde impossible.");}}}><Text style={s.primaryText}>Enregistrer cette analyse</Text></Pressable>
    {saved ? <Text style={s.success}>Analyse enregistrée sur ce téléphone.</Text> : null}
    {savedAnalyses.length ? <Card><Text style={s.cardTitle}>Historique des analyses ({savedAnalyses.length})</Text>{savedAnalyses.slice(0,5).map(item=><View key={item.id} style={s.rowBetween}><Text style={s.body}>{new Date(item.createdAt).toLocaleDateString("fr-FR")}</Text><Text style={s.value}>{Number(item.profit).toFixed(2)} €</Text></View>)}</Card> : null}
  </>;

  const LiveFeed = () => <>
    <Heading>Live Feed</Heading>
    <Text style={s.sub}>Les opportunités détectées par Resale Bot Pro. Elles ne sont jamais ajoutées automatiquement au stock.</Text>
    <Pressable style={s.primary} onPress={refreshBotFeed} disabled={feedLoading}><Text style={s.primaryText}>{feedLoading ? "Actualisation..." : "Actualiser les opportunités"}</Text></Pressable>
    {feedError ? <Card><Text style={{color:"#F08A83"}}>{feedError}</Text><Text style={s.note}>Vérifie la connexion et les droits de lecture Supabase.</Text></Card> : null}
    {!botOpportunities.length && !feedLoading && !feedError ? <Card><Text style={s.cardTitle}>Aucune opportunité pour le moment</Text><Text style={s.body}>Les annonces apparaîtront ici dès que le bot les enregistrera dans l'espace Supabase de ce compte.</Text></Card> : null}
    {botOpportunities.map(item => <Card key={item.id}>
      <View style={s.rowBetween}><Text style={s.goldLabel}>{String(item.platform || "Plateforme")}</Text><Text style={s.value}>Score {Number(item.score || 0)}/100</Text></View>
      <Text style={s.cardTitle}>{item.title}</Text>
      {item.image_url ? <Image source={{uri:item.image_url}} style={s.opportunityImage} resizeMode="cover" /> : null}
      <View style={s.rowBetween}><Text style={s.body}>Achat : {Number(item.purchase_price || 0).toFixed(2)} €</Text><Text style={s.body}>Revente : {Number(item.resale_estimate || 0).toFixed(2)} €</Text></View>
      <View style={s.rowBetween}><Text style={[s.value,{color:Number(item.profit)>=0?"#79C99A":"#F08A83"}]}>{Number(item.profit || 0).toFixed(2)} €</Text><Text style={s.body}>Marge : {Number(item.margin || 0).toFixed(1)} %</Text></View>
      <Text style={s.note}>{item.recommendation || "À analyser"} · {item.created_at ? new Date(item.created_at).toLocaleString("fr-FR") : ""}</Text>
      <Pressable style={s.secondary} onPress={()=>setSelectedOpportunity(selectedOpportunity?.id===item.id?null:item)}><Text style={s.secondaryText}>{selectedOpportunity?.id===item.id?"Masquer la fiche":"Voir la fiche produit"}</Text></Pressable>
      {selectedOpportunity?.id===item.id ? <View style={s.detail}><Text style={s.body}>Frais : {Number(item.fees||0).toFixed(2)} €</Text><Text style={s.body}>Bénéfice estimé : {Number(item.profit||0).toFixed(2)} €</Text>{item.listing_url ? <Pressable style={s.secondary} onPress={()=>Linking.openURL(item.listing_url).catch(()=>Alert.alert("Lien indisponible","Impossible d’ouvrir cette annonce."))}><Text style={s.secondaryText}>Ouvrir l’annonce d’origine</Text></Pressable> : null}<Pressable style={s.primary} onPress={()=>prepareStockDraft({title:item.title,buyPrice:item.purchase_price,targetPrice:item.resale_estimate,fees:item.fees,platform:item.platform,listingUrl:item.listing_url,sourceOpportunityId:item.id})}><Text style={s.primaryText}>Préparer une fiche (sans ajout au stock)</Text></Pressable></View> : null}
    </Card>)}
  </>;

  const Niches = () => <NicheCatalog onPrepareStock={prepareStockDraft} />;

  const Stock = () => {
    const products = Array.isArray(workspaceData?.products) ? workspaceData.products : [];
    return <>
      <Heading>Stock disponible</Heading>
      <Text style={s.sub}>Lecture seule depuis Resale Studio pour éviter de créer un stock en double.</Text>
      {workspaceStats ? <View style={s.row}><Metric label="Références" value={String(workspaceStats.stockCount)} note="Quantité disponible"/><Metric label="Articles suivis" value={String(products.length)} note="Lignes du catalogue"/></View> : null}
      {!workspaceData ? <Card><Text style={s.cardTitle}>Connecte Resale Studio</Text><Text style={s.body}>Le stock apparaîtra ici après connexion à ton compte partagé dans le Centre de contrôle.</Text></Card> : products.length ? products.map((item,index)=><Card key={String(item.id || item.product_id || index)}><Text style={s.cardTitle}>{item.name || item.title || item.label || "Article sans nom"}</Text><View style={s.rowBetween}><Text style={s.body}>Quantité : {Number(item.qty ?? item.quantity ?? 0)}</Text><Text style={s.value}>{Number(item.buy ?? item.cost ?? item.purchase_price ?? 0).toFixed(2)} € / unité</Text></View><Text style={s.note}>Données issues de Resale Studio. Modifie le stock depuis l'application opérationnelle.</Text></Card>) : <Card><Text style={s.cardTitle}>Aucun article dans le stock</Text><Text style={s.body}>Aucun produit n'a été trouvé dans le catalogue synchronisé.</Text></Card>}
    </>;
  };

  const Analytics = () => <>
    <Heading>Analyses du business</Heading>
    <Text style={s.sub}>Indicateurs issus de Resale Studio et historique local du scanner.</Text>
    {workspaceStats ? <>
      <View style={s.row}><Metric label="Chiffre d'affaires" value={workspaceStats.revenue.toFixed(2)+" €"} note="Total enregistré"/><Metric label="Bénéfice estimé" value={workspaceStats.profit.toFixed(2)+" €"} note="Après coûts et dépenses disponibles"/></View>
      <View style={s.row}><Metric label="Ventes" value={String(workspaceStats.salesCount)} note="Transactions"/><Metric label="Stock" value={String(workspaceStats.stockCount)} note="Références avec quantité"/></View>
      <Card><Text style={s.cardTitle}>Ce mois-ci</Text><Text style={s.metric}>{workspaceStats.monthRevenue.toFixed(2)} €</Text><Text style={s.note}>Chiffre d'affaires mensuel synchronisé. Résultat estimé : {workspaceStats.monthProfit.toFixed(2)} €.</Text></Card>
    </> : <Card><Text style={s.cardTitle}>Données de vente non connectées</Text><Text style={s.body}>Connecte Resale Studio pour obtenir des statistiques réelles. Aucun chiffre n'est inventé.</Text></Card>}
    <Card><Text style={s.cardTitle}>Analyses du scanner</Text><Text style={s.body}>{savedAnalyses.length} analyse(s) enregistrée(s) sur cet appareil.</Text>{savedAnalyses.slice(0,8).map(item=><View key={item.id} style={s.rowBetween}><Text style={s.body}>{new Date(item.createdAt).toLocaleDateString("fr-FR")}</Text><Text style={s.value}>{Number(item.profit).toFixed(2)} €</Text></View>)}</Card>
  </>;

  const Assistant = () => <>
    <Heading>Assistant stratégique</Heading><Text style={s.sub}>Préparation de l'assistant connecté au moteur IA serveur.</Text>
    <Card><Text style={s.goldLabel}>EXEMPLES DE MISSIONS</Text>{["Analyser mes catégories les plus rentables","Construire un plan pour atteindre mon objectif mensuel","Repérer les risques dans mon stock"].map(t=><Text key={t} style={s.body}>• {t}</Text>)}</Card>
    <Text style={s.label}>Ta question</Text><TextInput value={assistantQuestion} onChangeText={setAssistantQuestion} placeholder="Ex. Comment mieux répartir mon budget ?" placeholderTextColor={MUTED} multiline style={[s.input,{height:100,textAlignVertical:"top"}]}/>
    <Pressable style={s.primary} onPress={()=>setSaved(true)}><Text style={s.primaryText}>Préparer ma demande</Text></Pressable>
    <Text style={s.note}>Le moteur IA n'est pas encore connecté : aucune réponse automatique n'est simulée.</Text>
  </>;

  const Settings = () => <>
    <Heading>Centre de contrôle</Heading><Text style={s.sub}>Paramètres de départ du projet.</Text>
    <Text style={s.label}>Objectif mensuel (€)</Text><TextInput value={goal} onChangeText={setGoal} keyboardType="decimal-pad" style={s.input}/>
    <Text style={s.label}>Budget d'achat mensuel (€)</Text><TextInput value={budget} onChangeText={setBudget} keyboardType="decimal-pad" style={s.input}/>
    <Card><Text style={s.cardTitle}>Connexion à Resale Studio</Text><Text style={s.body}>Utilise le même e-mail et mot de passe que Resale Studio. Les données sont lues depuis l'espace partagé ; cette application ne modifie pas les ventes ni le stock.</Text>
      <Text style={s.label}>Adresse e-mail</Text><TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" style={s.input} placeholder="ton@email.com" placeholderTextColor={MUTED}/>
      <Text style={s.label}>Mot de passe</Text><TextInput value={password} onChangeText={setPassword} secureTextEntry style={s.input} placeholder="Mot de passe" placeholderTextColor={MUTED}/>
      <Pressable style={s.primary} disabled={busy || !cloudConfigured} onPress={connectWorkspace}><Text style={s.primaryText}>{busy ? "Connexion..." : cloudConfigured ? "Connecter Resale Studio" : "Configuration Supabase requise"}</Text></Pressable>
      <Text style={s.note}>État : {cloudState === "connected" ? "connecté" : cloudState === "error" ? "erreur" : "non connecté"}</Text>
      {cloudError ? <Text style={{color:"#F08A83",fontSize:11,marginTop:8}}>{cloudError}</Text> : null}
    </Card>
    <Card><Text style={s.cardTitle}>Autres connexions</Text><Text style={s.body}>Resale Bot Pro : partage du même espace Supabase à finaliser côté bot.</Text><Text style={s.body}>Assistant IA : moteur serveur sécurisé à déployer.</Text><Text style={s.body}>Market Intelligence : sources externes autorisées à connecter.</Text></Card>
    <Text style={s.disclaimer}>Les paramètres affichés sont conservés dans l'état de cette session pour cette première maquette.</Text>
  </>;

  const Generic = () => <><Heading>{current[1]}</Heading><Text style={s.sub}>{current[2]}</Text><Card><Text style={s.cardTitle}>Module prêt à être connecté</Text><Text style={s.body}>Cette section est créée dans la navigation. Les données réelles et automatisations seront ajoutées après la mise en place de l'API centrale.</Text></Card></>;

  return <View style={s.safe}><ExpoStatusBar style="light" backgroundColor="#0D0E10" /><Header style={{paddingTop:Math.max(insets.top,12)}}/>
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      {active==="home"?<Dashboard/>:active==="feed"?<LiveFeed/>:active==="scanner"?<Scanner/>:active==="radar"?<Niches/>:active==="stock"?<Stock/>:active==="analytics"?<Analytics/>:active==="assistant"?<Assistant/>:active==="settings"?<Settings/>:<Generic/>}
    </ScrollView>
    <View style={[s.bottom,{height:66+insets.bottom,paddingBottom:insets.bottom}]}>{modules.filter(m=>["home","feed","radar","stock","scanner","analytics"].includes(m[0])).map(m=><Pressable key={m[0]} onPress={()=>nav(m[0])} style={s.navItem}><Text style={[s.navIcon,{color:active===m[0]?GOLD:MUTED}]}>{({home:"⌂",feed:"⌁",radar:"◉",stock:"▣",scanner:"⌕",assistant:"✧",analytics:"▥"})[m[0]]}</Text><Text style={[s.navText,{color:active===m[0]?GOLD:MUTED}]}>{({home:"Accueil",feed:"Live",radar:"Niches",stock:"Stock",scanner:"Scanner",assistant:"IA",analytics:"Stats"})[m[0]]}</Text></Pressable>)}</View>
  </View>;
}

const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:"#0D0E10"},header:{paddingHorizontal:20,paddingTop:12,paddingBottom:16,borderBottomWidth:1,borderBottomColor:"#242528",flexDirection:"row",alignItems:"center",justifyContent:"space-between"},
 secondary:{backgroundColor:"#24262A",borderRadius:12,padding:11,alignItems:"center",marginTop:12},secondaryText:{color:"#F4F1E9",fontWeight:"800",fontSize:12},detail:{marginTop:12,paddingTop:10,borderTopWidth:1,borderTopColor:"#303236"},brand:{color:"#F4F1E9",fontSize:17,fontWeight:"900",letterSpacing:1.2},eyebrow:{color:GOLD,fontSize:9,fontWeight:"800",letterSpacing:1.5,marginTop:4},avatar:{width:38,height:38,borderRadius:13,borderWidth:1,borderColor:"#6D5930",alignItems:"center",justifyContent:"center",backgroundColor:"#211D14"},
 opportunityImage:{width:"100%",height:190,borderRadius:12,marginTop:8,marginBottom:10,backgroundColor:"#24262A"},content:{padding:18,paddingBottom:28},title:{fontSize:30,fontWeight:"800",color:"#F4F1E9",marginTop:10,lineHeight:36},sub:{color:MUTED,fontSize:13,lineHeight:20,marginTop:6,marginBottom:18},heading:{color:"#F4F1E9",fontSize:22,fontWeight:"800",marginBottom:12},
 row:{flexDirection:"row",gap:10,marginBottom:12},card:{backgroundColor:"#17191C",borderColor:"#292B2F",borderWidth:1,borderRadius:16,padding:15,marginBottom:12},metric:{fontSize:25,color:"#F4F1E9",fontWeight:"800",marginTop:8},muted:{color:MUTED,fontSize:11},note:{color:MUTED,fontSize:10,lineHeight:15,marginTop:7},goldLabel:{color:GOLD,fontSize:10,fontWeight:"800",letterSpacing:1.2,marginBottom:8},cardTitle:{color:"#F4F1E9",fontSize:16,fontWeight:"700",marginBottom:6},body:{color:"#C4C5C7",fontSize:13,lineHeight:20,marginTop:4},primary:{backgroundColor:GOLD,borderRadius:12,padding:13,alignItems:"center",marginTop:14},primaryText:{color:"#17130A",fontWeight:"900",fontSize:13},grid:{flexDirection:"row",flexWrap:"wrap",gap:10},tile:{width:"48%",minHeight:82,backgroundColor:"#17191C",borderWidth:1,borderColor:"#292B2F",borderRadius:14,padding:13,justifyContent:"center"},tileTitle:{color:"#F4F1E9",fontSize:13,fontWeight:"700"},disclaimer:{color:"#777B80",fontSize:10,lineHeight:15,marginTop:14},label:{color:"#D9DADD",fontSize:12,fontWeight:"600",marginBottom:7},input:{backgroundColor:"#17191C",borderWidth:1,borderColor:"#35373B",borderRadius:11,padding:13,color:"#F4F1E9",fontSize:15},separator:{height:1,backgroundColor:"#303236",marginVertical:12},rowBetween:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},value:{color:GOLD,fontWeight:"800",fontSize:16},success:{color:"#79C99A",fontSize:12,marginTop:10},bottom:{height:66,borderTopWidth:1,borderTopColor:"#25272A",backgroundColor:"#111214",flexDirection:"row",justifyContent:"space-around",alignItems:"center"},navItem:{alignItems:"center",justifyContent:"center",minWidth:52},navIcon:{fontSize:20,fontWeight:"700"},navText:{fontSize:9,marginTop:3,fontWeight:"700"}
});
