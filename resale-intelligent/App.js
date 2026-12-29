import React, { useEffect, useRef, useState } from "react";
import { Alert, Animated, Easing, ScrollView, StatusBar, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NicheCatalog from "./src/NicheCatalog";
import MarketIntelligence from "./src/MarketIntelligence";
import { cloud } from "./src/resaleData";

const KEY = "ri-niche-analyses-v1";
const GREEN = "#35E879";
const MUTED = "#9A9DA5";
const NAV = [["home","Accueil"],["explorer","Explorer"],["categories","Catégories"],["radar","Radar"],["niche-sheets","Fiches niches"],["compare","Comparateur niches"],["product-compare","Comparateur articles"],["trends","Tendances"],["budget","Budget"],["saved","Mes analyses"]];

export default function App() {
  const [tab, setTab] = useState("home");
  const [analyses, setAnalyses] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [focusNiche, setFocusNiche] = useState("fleece");
  const pageOpacity = useRef(new Animated.Value(1)).current;
  const pageOffset = useRef(new Animated.Value(0)).current;
  const pageScale = useRef(new Animated.Value(1)).current;
  const headerOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    pageOpacity.setValue(0);
    pageOffset.setValue(24);
    pageScale.setValue(0.975);
    headerOpacity.setValue(0.65);
    Animated.parallel([
      Animated.timing(pageOpacity, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.spring(pageOffset, { toValue: 0, damping: 18, stiffness: 150, mass: 0.8, useNativeDriver: true }),
      Animated.spring(pageScale, { toValue: 1, damping: 16, stiffness: 140, mass: 0.8, useNativeDriver: true }),
      Animated.timing(headerOpacity, { toValue: 1, duration: 500, easing: Easing.out(Easing.quad), useNativeDriver: true })
    ]).start();
  }, [tab, pageOpacity, pageOffset, pageScale, headerOpacity]);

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
      setAnalyses(next);
      setTab("saved");
      Alert.alert("Analyse enregistrée", "La fiche est conservée dans Resale Intelligent. Aucun article n’a été ajouté au stock.");
    } catch (error) {
      Alert.alert("Enregistrement impossible", error?.message || "Vérifie l’espace disponible sur ton appareil.");
      return;
    }

    // La sauvegarde locale est la source de vérité pour l'écran.
    // Une indisponibilité réseau ne doit jamais annoncer à tort que la fiche n'a pas été enregistrée.
    if (cloud) {
      try {
        const { data: auth, error: authError } = await cloud.auth.getUser();
        if (authError) throw authError;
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
      } catch (syncError) {
        console.warn("La fiche est enregistrée localement, mais sa synchronisation cloud a échoué :", syncError?.message || syncError);
      }
    }
  };

  const deleteAnalysis = async id => {
    const next = analyses.filter(x => x.analysisId !== id);
    try {
      await AsyncStorage.setItem(KEY, JSON.stringify(next));
      setAnalyses(next);
    } catch (error) {
      Alert.alert("Suppression impossible", error?.message || "Réessaie.");
    }
  };

  return (
    <SafeAreaProvider>
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: "#090B0E" }}>
      <StatusBar barStyle="light-content" backgroundColor="#090B0E" />
      <Animated.View style={{ paddingHorizontal: 18, paddingTop: 10, paddingBottom: 13, borderBottomWidth: 1, borderBottomColor: "#252A32", opacity: headerOpacity }}>
        <Text style={{ color: "#F5F6F8", fontSize: 21, fontWeight: "900", letterSpacing: 0.6 }}>RESALE <Text style={{ color: GREEN }}>INTELLIGENT</Text></Text>
        <Text style={{ color: MUTED, fontSize: 10, letterSpacing: 1.5, marginTop: 4 }}>RECHERCHE · COMPARAISON · ANALYSE DE NICHES</Text>
      </Animated.View>
      <Animated.View style={{ flex: 1, minHeight: 0, opacity: pageOpacity, transform: [{ translateY: pageOffset }, { scale: pageScale }] }}>
        {["radar","niche-sheets","compare","trends","budget"].includes(tab) ? <MarketIntelligence section={tab} onNavigate={setTab} focusNiche={focusNiche} onFocusNiche={setFocusNiche} /> : <NicheCatalog section={tab === "product-compare" ? "compare" : tab} analyses={analyses} onSaveAnalysis={saveAnalysis} onDeleteAnalysis={deleteAnalysis} onNavigate={setTab} />}
      </Animated.View>
      <View style={{ flexShrink: 0, borderTopWidth: 1, borderTopColor: "#252A32", backgroundColor: "#0D1015", paddingTop: 8, paddingBottom: 4 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ alignItems: "center", paddingHorizontal: 10, gap: 8 }}>
          {NAV.map(([id,label]) => (
            <TouchableOpacity key={id} accessibilityRole="button" accessibilityState={{ selected: tab === id }} onPress={() => setTab(id)} style={{ minWidth: 76, height: 48, paddingHorizontal: 12, justifyContent: "center", alignItems: "center", borderRadius: 12, backgroundColor: tab === id ? "#173B29" : "#171B21", borderWidth: 1, borderColor: tab === id ? GREEN : "#303640", transform: [{ scale: tab === id ? 1.04 : 1 }] }}>
              <Text numberOfLines={1} style={{ color: tab === id ? GREEN : "#C7CBD2", fontSize: 10, fontWeight: "900" }}>{id === "saved" ? label + " (" + analyses.length + ")" : label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <Text style={{ color: MUTED, textAlign: "center", fontSize: 9, paddingTop: 5 }}>{loaded ? "Analyses conservées sur cet appareil" : "Chargement des analyses…"}</Text>
      </View>
    </SafeAreaView>
    </SafeAreaProvider>
  );
}
