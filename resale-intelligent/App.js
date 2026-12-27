import React, { useEffect, useState } from "react";
import { Alert, SafeAreaView, ScrollView, StatusBar, Text, TouchableOpacity, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NicheCatalog from "./src/NicheCatalog";
import { cloud, cloudConfigured } from "./src/resaleData";

const KEY = "ri-niche-analyses-v1";
const GREEN = "#35E879";
const MUTED = "#9A9DA5";

export default function App() {
  const [tab, setTab] = useState("explorer");
  const [analyses, setAnalyses] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then(raw => {
      if (raw) setAnalyses(JSON.parse(raw));
    }).catch(() => {}).finally(() => setLoaded(true));
  }, []);

  const saveAnalysis = async item => {
    const record = { ...item, analysisId: String(Date.now()), analyzedAt: new Date().toISOString() };
    const next = [record, ...analyses].slice(0, 100);
    try {
      await AsyncStorage.setItem(KEY, JSON.stringify(next));
      if (cloud) {
        const { data: auth } = await cloud.auth.getUser();
        if (auth?.user?.id) {
          const { error } = await cloud.from("ri_opportunity_analyses").insert({
            user_id: auth.user.id,
            item_label: String(item.title || "Article à analyser"),
            brand: item.brand || null,
            category: item.category || null,
            purchase_price: Number(item.buyPrice) || 0,
            target_sale_price: Number(item.targetPrice) || 0,
            estimated_fees: Number(item.fees) || 0,
            other_costs: 0,
            notes: JSON.stringify({ ...item, analysisId: record.analysisId })
          });
          if (error) throw error;
        }
      }
      setAnalyses(next);
      Alert.alert("Analyse enregistrée", "La fiche est conservée dans Resale Intelligent. Aucun article n’a été ajouté au stock.");
    } catch (error) {
      Alert.alert("Enregistrement impossible", error?.message || "Réessaie.");
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#090B0E" }}>
      <StatusBar barStyle="light-content" backgroundColor="#090B0E" />
      <View style={{ paddingHorizontal: 19, paddingTop: 12, paddingBottom: 15, borderBottomWidth: 1, borderBottomColor: "#252A32" }}>
        <Text style={{ color: "#F5F6F8", fontSize: 21, fontWeight: "900", letterSpacing: 1 }}>RESALE <Text style={{ color: GREEN }}>INTELLIGENT</Text></Text>
        <Text style={{ color: MUTED, fontSize: 10, letterSpacing: 1.5, marginTop: 4 }}>RECHERCHE ET ANALYSE DE NICHES</Text>
      </View>
      <View style={{ flexDirection: "row", padding: 12, gap: 8 }}>
        {[["explorer", "Explorer"], ["saved", "Mes analyses (" + analyses.length + ")"]].map(([id, label]) => (
          <TouchableOpacity key={id} onPress={() => setTab(id)} style={{ flex: 1, paddingVertical: 12, borderRadius: 11, backgroundColor: tab === id ? GREEN : "#171B21", alignItems: "center", borderWidth: 1, borderColor: tab === id ? GREEN : "#303640" }}>
            <Text style={{ color: tab === id ? "#07140B" : "#E8EAF0", fontSize: 11, fontWeight: "900" }}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <View style={{ flex: 1, paddingHorizontal: 16 }}>
        {tab === "explorer" ? (
          <>
            <Text style={{ color: "#F5F6F8", fontSize: 22, fontWeight: "900", marginBottom: 5 }}>Recherche de niches</Text>
            <Text style={{ color: MUTED, fontSize: 12, lineHeight: 18, marginBottom: 10 }}>Explore les catégories, analyse les caractéristiques des articles et estime leur rentabilité avant achat.</Text>
            <NicheCatalog onSaveAnalysis={saveAnalysis} />
          </>
        ) : (
          <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
            <Text style={{ color: "#F5F6F8", fontSize: 22, fontWeight: "900", marginBottom: 5 }}>Mes analyses enregistrées</Text>
            <Text style={{ color: MUTED, fontSize: 12, lineHeight: 18, marginBottom: 14 }}>Historique des articles étudiés. Ces fiches restent séparées du stock de Resale Studio.</Text>
            {!analyses.length ? (
              <View style={{ backgroundColor: "#15191F", borderWidth: 1, borderColor: "#2C333D", borderRadius: 14, padding: 16 }}>
                <Text style={{ color: "#F5F6F8", fontWeight: "800" }}>Aucune analyse enregistrée</Text>
                <Text style={{ color: MUTED, fontSize: 12, marginTop: 7 }}>Ouvre une niche et enregistre ta première fiche d’analyse.</Text>
              </View>
            ) : analyses.map(item => (
              <View key={item.analysisId} style={{ backgroundColor: "#15191F", borderWidth: 1, borderColor: "#2C333D", borderRadius: 14, padding: 14, marginBottom: 10 }}>
                <Text style={{ color: "#F5F6F8", fontSize: 15, fontWeight: "900" }}>{item.title || item.category}</Text>
                <Text style={{ color: MUTED, fontSize: 11, marginTop: 5 }}>{[item.brand, item.size, item.category].filter(Boolean).join(" · ")}</Text>
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 12 }}>
                  <Text style={{ color: MUTED, fontSize: 11 }}>Achat : {Number(item.buyPrice || 0).toFixed(2)} €</Text>
                  <Text style={{ color: GREEN, fontSize: 11, fontWeight: "800" }}>Marge estimée : {(Number(item.targetPrice || 0) - Number(item.buyPrice || 0) - Number(item.fees || 0)).toFixed(2)} €</Text>
                </View>
                <Text style={{ color: MUTED, fontSize: 10, marginTop: 8 }}>{item.analyzedAt ? new Date(item.analyzedAt).toLocaleDateString("fr-FR") : "Date non renseignée"}</Text>
              </View>
            ))}
          </ScrollView>
        )}
      </View>
      <View style={{ borderTopWidth: 1, borderTopColor: "#252A32", padding: 10 }}>
        <Text style={{ color: MUTED, textAlign: "center", fontSize: 10 }}>{loaded ? (cloudConfigured ? "Analyses locales · synchronisation Supabase après connexion" : "Analyses conservées sur cet appareil") : "Chargement…"}</Text>
      </View>
    </SafeAreaView>
  );
}
