import React, { useMemo, useState } from "react";
import { Alert, Image, Linking, ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";

const GOLD = "#D6B45F";
const MUTED = "#9A9A9A";
const sampleProducts = [
  { id:"fleece", title:"Polaire vintage", brand:"Marque à identifier", category:"Polaire", size:"À renseigner", condition:"À vérifier", buyMin:0, buyMax:0, sellMin:0, sellMax:0, image:null, url:null, note:"Fiche modèle : complète les informations avec une annonce réelle avant de décider d'acheter." },
  { id:"outdoor", title:"Veste outdoor", brand:"Marque à identifier", category:"Veste", size:"À renseigner", condition:"À vérifier", buyMin:0, buyMax:0, sellMin:0, sellMax:0, image:null, url:null, note:"Vérifie l'état des coutures, fermetures, membranes et étiquettes." },
  { id:"halfzip", title:"Pull demi-zip", brand:"Marque à identifier", category:"Pull", size:"À renseigner", condition:"À vérifier", buyMin:0, buyMax:0, sellMin:0, sellMax:0, image:null, url:null, note:"Contrôle la composition, les bouloches, les mesures et l'état du col." }
];

const money = n => Number(n || 0).toLocaleString("fr-FR", { style:"currency", currency:"EUR" });
function Button({ title, onPress, secondary=false, disabled=false }) {
  return <TouchableOpacity disabled={disabled} onPress={onPress} style={{ padding:13, borderRadius:12, alignItems:"center", backgroundColor:secondary?"#211D14":GOLD, borderWidth:1, borderColor:"#6D5930", opacity:disabled?.45:1, marginTop:9 }}>
    <Text style={{ color:secondary?"#E8D6AC":"#17130A", fontWeight:"900", fontSize:12 }}>{title}</Text>
  </TouchableOpacity>;
}
function Field({ label, value, onChangeText, placeholder }) {
  return <View style={{ marginTop:10 }}>
    <Text style={{ color:"#D8DADD", fontSize:11, fontWeight:"700", marginBottom:5 }}>{label}</Text>
    <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder || label} placeholderTextColor="#777" style={{ backgroundColor:"#0D0E10", color:"#FFF", borderWidth:1, borderColor:"#35373B", borderRadius:10, padding:11 }} />
  </View>;
}
export default function NicheCatalog({ onPrepareStock }) {
  const [selected, setSelected] = useState(null);
  const [buy, setBuy] = useState("");
  const [sell, setSell] = useState("");
  const [fees, setFees] = useState("");
  const [brand, setBrand] = useState("");
  const [size, setSize] = useState("");
  const [condition, setCondition] = useState("");
  const [url, setUrl] = useState("");
  const profit = useMemo(() => (Number(sell.replace(",","."))||0)-(Number(buy.replace(",","."))||0)-(Number(fees.replace(",","."))||0),[buy,sell,fees]);
  const openProduct = item => {
    setSelected(item); setBrand(item.brand==="Marque à identifier"?"":item.brand); setSize(item.size==="À renseigner"?"":item.size);
    setCondition(item.condition==="À vérifier"?"":item.condition); setBuy(item.buyMin?String(item.buyMin):""); setSell(item.sellMax?String(item.sellMax):""); setFees(""); setUrl(item.url||"");
  };
  if (selected) return <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom:35 }}>
    <TouchableOpacity onPress={()=>setSelected(null)} style={{ paddingVertical:12 }}><Text style={{ color:GOLD, fontWeight:"800" }}>‹ Retour aux niches</Text></TouchableOpacity>
    <Text style={{ color:GOLD, fontSize:10, letterSpacing:2, fontWeight:"900" }}>FICHE PRODUIT · RESALE INTELLIGENT</Text>
    <Text style={{ color:"#F4F1E9", fontSize:25, fontWeight:"900", marginTop:7 }}>{selected.title}</Text>
    <Text style={{ color:MUTED, fontSize:12, marginTop:5 }}>Fiche à compléter avec les informations de l'annonce réelle.</Text>
    <View style={{ backgroundColor:"#17191C", borderColor:"#292B2F", borderWidth:1, borderRadius:16, padding:15, marginTop:14 }}>
      <Text style={{ color:"#F4F1E9", fontSize:15, fontWeight:"800" }}>Identification du vêtement</Text>
      <Field label="Marque" value={brand} onChangeText={setBrand} placeholder="Ex. Patagonia" />
      <Field label="Modèle / description" value={selected.title} onChangeText={v=>setSelected({...selected,title:v})} />
      <Field label="Taille" value={size} onChangeText={setSize} placeholder="Ex. M" />
      <Field label="État" value={condition} onChangeText={setCondition} placeholder="Ex. Très bon état" />
      <Field label="Lien de l'annonce originale" value={url} onChangeText={setUrl} placeholder="https://..." />
    </View>
    <View style={{ backgroundColor:"#17191C", borderColor:"#292B2F", borderWidth:1, borderRadius:16, padding:15, marginTop:12 }}>
      <Text style={{ color:"#F4F1E9", fontSize:15, fontWeight:"800" }}>Calcul de rentabilité</Text>
      <Field label="Prix d'achat (€)" value={buy} onChangeText={setBuy} placeholder="0,00" />
      <Field label="Prix de revente visé (€)" value={sell} onChangeText={setSell} placeholder="0,00" />
      <Field label="Frais et autres coûts (€)" value={fees} onChangeText={setFees} placeholder="0,00" />
      <View style={{ borderTopWidth:1, borderColor:"#34363A", marginTop:14, paddingTop:13 }}>
        <Text style={{ color:MUTED, fontSize:11 }}>Bénéfice estimé avant impôts et frais non renseignés</Text>
        <Text style={{ color:profit>=0?"#79C99A":"#F08A83", fontSize:28, fontWeight:"900", marginTop:4 }}>{money(profit)}</Text>
      </View>
    </View>
    <View style={{ backgroundColor:"#211D14", borderWidth:1, borderColor:"#6D5930", borderRadius:14, padding:13, marginTop:12 }}>
      <Text style={{ color:GOLD, fontWeight:"900", fontSize:12 }}>CONSEIL D'ACHAT</Text>
      <Text style={{ color:"#D6D1C7", fontSize:12, lineHeight:18, marginTop:6 }}>{selected.note}</Text>
      <Text style={{ color:"#B8B1A3", fontSize:10, lineHeight:15, marginTop:7 }}>Aucun score de demande, prix de marché ou délai de vente n'est affiché sans source vérifiée.</Text>
    </View>
    <Button title="PRÉPARER CET ARTICLE POUR LE STOCK" onPress={()=>onPrepareStock?.({ ...selected, brand, size, condition, buyPrice:Number(buy.replace(",","."))||0, targetPrice:Number(sell.replace(",","."))||0, fees:Number(fees.replace(",","."))||0, url })} />
    <Button title="OUVRIR L'ANNONCE ORIGINALE" secondary disabled={!url.trim()} onPress={()=>url.trim() && Linking.openURL(url.trim()).catch(()=>Alert.alert("Lien invalide","Vérifie l'adresse de l'annonce."))} />
  </ScrollView>;
  return <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom:35 }}>
    <Text style={{ color:"#F4F1E9", fontSize:22, fontWeight:"900" }}>Radar des niches</Text>
    <Text style={{ color:MUTED, fontSize:12, lineHeight:19, marginTop:6, marginBottom:15 }}>Ouvre une fiche vêtement pour renseigner ses détails et calculer sa marge avant achat.</Text>
    {sampleProducts.map(item=><TouchableOpacity key={item.id} onPress={()=>openProduct(item)} style={{ backgroundColor:"#17191C", borderColor:"#292B2F", borderWidth:1, borderRadius:15, padding:15, marginBottom:11 }}>
      <View style={{ flexDirection:"row", justifyContent:"space-between", alignItems:"center" }}>
        <View style={{ flex:1 }}>
          <Text style={{ color:"#F4F1E9", fontSize:16, fontWeight:"800" }}>{item.title}</Text>
          <Text style={{ color:MUTED, fontSize:11, marginTop:5 }}>{item.category} · Fiche à compléter</Text>
        </View>
        <Text style={{ color:GOLD, fontSize:22, fontWeight:"900" }}>›</Text>
      </View>
      <Text style={{ color:"#B9B2A5", fontSize:11, marginTop:9 }}>Appuie pour ouvrir la fiche produit détaillée.</Text>
    </TouchableOpacity>)}
    <Text style={{ color:"#777B80", fontSize:10, lineHeight:15, marginTop:5 }}>Les cartes ci-dessus sont des modèles de fiches, pas des annonces Vinted réelles ni des données de marché mesurées.</Text>
  </ScrollView>;
}
