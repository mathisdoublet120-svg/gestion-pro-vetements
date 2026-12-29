import React,{useEffect,useMemo,useState} from "react";
import {Alert,Image,ScrollView,Text,TextInput,TouchableOpacity,View} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";

const KEY="ri-reference-niches-v1",G="#D4AF37",T="#F5F1E6",M="#B8B0A0",P="#1A1A1A",B="#5A4A1C";
const money=v=>Number(v||0).toLocaleString("fr-FR",{style:"currency",currency:"EUR",maximumFractionDigits:0});
const score=n=>{const c=v=>Math.max(0,Math.min(1,v));const fav=Number(n.favorites)||0,days=Number(n.days)||0,buy=Number(n.buy)||0,sell=Number(n.sell)||0;return Math.round(40*c(fav/25)+30*c(1-days/45)+30*c(buy>0?(sell-buy)/buy:0));};
const initial=[{name:"Vestes polaires",buy:15,sell:45,favorites:0,days:0},{name:"Vestes workwear",buy:20,sell:50,favorites:0,days:0},{name:"Pulls demi-zip",buy:12,sell:38,favorites:0,days:0}];
const field={backgroundColor:"#0D0D0D",borderWidth:1,borderColor:B,borderRadius:11,color:T,paddingHorizontal:12,height:44,fontSize:13};
export default function ReferenceNicheHome(){
 const [items,setItems]=useState([]),[loaded,setLoaded]=useState(false),[open,setOpen]=useState(false),[budget,setBudget]=useState("300"),[form,setForm]=useState({name:"",buy:"",sell:"",favorites:"",days:"",photo:""});
 useEffect(()=>{AsyncStorage.getItem(KEY).then(raw=>{if(raw)setItems(JSON.parse(raw)||[]);}).catch(()=>{}).finally(()=>setLoaded(true));},[]);
 const persist=async next=>{setItems(next);try{await AsyncStorage.setItem(KEY,JSON.stringify(next));}catch{Alert.alert("Enregistrement impossible","Vérifie l’espace disponible.");}};
 const ranked=useMemo(()=>items.map(n=>({...n,score:score(n)})).sort((a,b)=>b.score-a.score),[items]);
 const add=()=>{if(!form.name.trim()||Number(form.buy)<=0||Number(form.sell)<=0){Alert.alert("Informations manquantes","Indique le nom de la niche et des prix d’achat et de revente valides.");return;}persist([{...form,id:String(Date.now()),buy:Number(form.buy),sell:Number(form.sell),favorites:Number(form.favorites)||0,days:Number(form.days)||0},...items]);setForm({name:"",buy:"",sell:"",favorites:"",days:"",photo:""});setOpen(false);};
 const pick=async()=>{try{const p=await ImagePicker.requestMediaLibraryPermissionsAsync();if(!p.granted)return;const r=await ImagePicker.launchImageLibraryAsync({mediaTypes:["images"],quality:.8});if(r.canceled)return;const uri=r.assets[0].uri,dest=(FileSystem.documentDirectory||FileSystem.cacheDirectory)+"ri-niche-"+Date.now()+".jpg";await FileSystem.copyAsync({from:uri,to:dest});setForm({...form,photo:dest});}catch{Alert.alert("Photo indisponible","Impossible d’importer cette image.");}};
 if(!loaded)return <View style={{flex:1,backgroundColor:"#0A0A0A",justifyContent:"center",alignItems:"center"}}><Text style={{color:M}}>Chargement…</Text></View>;
 return <ScrollView style={{flex:1,backgroundColor:"#0A0A0A"}} contentContainerStyle={{paddingHorizontal:20,paddingTop:14,paddingBottom:28}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
  <TouchableOpacity onPress={()=>setOpen(v=>!v)} activeOpacity={.8} style={{height:48,borderRadius:14,backgroundColor:G,alignItems:"center",justifyContent:"center",marginBottom:10}}><Text style={{color:"#0D0D0D",fontSize:14,fontWeight:"800"}}>{open?"Fermer":"＋ Ajouter une niche"}</Text></TouchableOpacity>
  {open?<View style={{backgroundColor:P,borderWidth:1,borderColor:B,borderRadius:16,padding:12,marginBottom:10}}>
   <Text style={{color:M,fontSize:12,marginBottom:5}}>Nom de la niche</Text><TextInput value={form.name} onChangeText={v=>setForm({...form,name:v})} placeholder="Ex. Polaires vintage" placeholderTextColor="#756F62" style={[field,{marginBottom:9}]}/>
   <Text style={{color:M,fontSize:12,marginBottom:5}}>Photo (facultatif)</Text><TouchableOpacity onPress={pick} style={{height:40,justifyContent:"center",marginBottom:6}}><Text style={{color:G,fontSize:12,fontWeight:"700"}}>{form.photo?"Photo ajoutée · Modifier":"＋ Ajouter une photo"}</Text></TouchableOpacity>
   <View style={{flexDirection:"row",gap:8}}>{[["Prix d’achat €","buy"],["Prix de revente €","sell"]].map(([label,key])=><View key={key} style={{flex:1}}><Text style={{color:M,fontSize:11,marginBottom:5}}>{label}</Text><TextInput value={form[key]} onChangeText={v=>setForm({...form,[key]:v})} keyboardType="decimal-pad" placeholder="0" placeholderTextColor="#756F62" style={field}/></View>)}</View>
   <View style={{flexDirection:"row",gap:8,marginTop:9}}>{[["Favoris moyens","favorites"],["Jours en ligne","days"]].map(([label,key])=><View key={key} style={{flex:1}}><Text style={{color:M,fontSize:11,marginBottom:5}}>{label}</Text><TextInput value={form[key]} onChangeText={v=>setForm({...form,[key]:v})} keyboardType="number-pad" placeholder="0" placeholderTextColor="#756F62" style={field}/></View>)}</View>
   <TouchableOpacity onPress={add} style={{height:46,backgroundColor:G,borderRadius:13,alignItems:"center",justifyContent:"center",marginTop:11}}><Text style={{color:"#0D0D0D",fontWeight:"900"}}>Enregistrer la niche</Text></TouchableOpacity>
  </View>:null}
  {ranked.length?ranked.map(n=>{const label=n.score>=75?"★ Excellente niche":n.score>=50?"▲ Bonne niche":n.score>=25?"● Niche faible":"✕ Niche à écarter";const color=n.score>=50?G:n.score>=25?M:"#E5735F";return <View key={n.id} style={{backgroundColor:P,borderWidth:1,borderColor:B,borderRadius:16,padding:12,marginBottom:10,flexDirection:"row",alignItems:"center",gap:10}}>
   {n.photo?<Image source={{uri:n.photo}} style={{width:56,height:56,borderRadius:12,borderWidth:1,borderColor:G}}/>:<View style={{width:56,height:56,borderRadius:12,borderWidth:1,borderColor:G,alignItems:"center",justifyContent:"center"}}><Text style={{color:G,fontSize:22,fontWeight:"700"}}>{n.name.slice(0,1).toUpperCase()}</Text></View>}
   <View style={{flex:1}}><Text style={{color:T,fontSize:14,fontWeight:"800"}}>{n.name}</Text><Text style={{color,fontSize:11,marginTop:2}}>{label}</Text><View style={{height:6,backgroundColor:"#3A3220",borderRadius:3,marginTop:7,overflow:"hidden"}}><View style={{height:6,width:n.score+"%",backgroundColor:color,borderRadius:3}}/></View></View><Text style={{color,fontSize:23,fontWeight:"800"}}>{n.score}</Text>
   </View>}) : <View style={{backgroundColor:P,borderWidth:1,borderColor:B,borderRadius:16,padding:17}}><Text style={{color:T,fontSize:14,fontWeight:"800"}}>Aucune niche enregistrée</Text><Text style={{color:M,fontSize:11,lineHeight:17,marginTop:6}}>Ajoute ta première niche pour commencer à comparer son potentiel avec tes observations réelles.</Text></View>}
  <Text style={{color:M,fontSize:10,lineHeight:16,marginTop:5}}>Les scores sont calculés à partir des favoris, du temps en ligne et de la marge que tu renseignes. Ils ne garantissent pas une vente.</Text>
 </ScrollView>;
}
