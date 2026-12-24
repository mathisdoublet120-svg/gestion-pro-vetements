import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Image, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';

const STORE_KEY = 'niche-finder-history-v1';
const GOLD = '#D6B36A';
const PANEL = '#15130F';
const MUTED = '#B9AD96';

function Field({ label, value, onChangeText, keyboardType = 'default', placeholder }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={{ color: '#D8C69F', fontSize: 11, fontWeight: '700', marginBottom: 6 }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        placeholder={placeholder || label}
        placeholderTextColor="#777"
        style={{ color: '#FFF', backgroundColor: '#090909', borderWidth: 1, borderColor: '#69532F', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12 }}
      />
    </View>
  );
}

function Action({ title, onPress, secondary = false }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.82} style={{ backgroundColor: secondary ? '#211B11' : GOLD, borderColor: '#A17B3C', borderWidth: 1, borderRadius: 24, paddingVertical: 13, paddingHorizontal: 15, alignItems: 'center', marginTop: 7 }}>
      <Text style={{ color: secondary ? '#F0D69E' : '#17120A', fontSize: 12, fontWeight: '900' }}>{title}</Text>
    </TouchableOpacity>
  );
}

export default function NicheFinder() {
  const [mode, setMode] = useState('Photo / marque');
  const [brand, setBrand] = useState('');
  const [product, setProduct] = useState('');
  const [category, setCategory] = useState('Vêtement');
  const [buyPrice, setBuyPrice] = useState('');
  const [averageSale, setAverageSale] = useState('');
  const [listingCount, setListingCount] = useState('');
  const [soldCount, setSoldCount] = useState('');
  const [fees, setFees] = useState('0');
  const [photo, setPhoto] = useState(null);
  const [history, setHistory] = useState([]);
  const [result, setResult] = useState(null);

  useEffect(() => {
    AsyncStorage.getItem(STORE_KEY).then(raw => {
      if (raw) setHistory(JSON.parse(raw));
    }).catch(() => {});
  }, []);

  const economics = useMemo(() => {
    const buy = Number(buyPrice.replace(',', '.')) || 0;
    const sale = Number(averageSale.replace(',', '.')) || 0;
    const costFees = Number(fees.replace(',', '.')) || 0;
    const profit = sale - buy - costFees;
    const margin = sale > 0 ? profit / sale * 100 : 0;
    const listings = Math.max(0, Number(listingCount) || 0);
    const sold = Math.max(0, Number(soldCount) || 0);
    const velocity = listings > 0 ? Math.min(100, sold / listings * 100) : 0;
    const marginScore = Math.max(0, Math.min(100, margin * 2.5));
    const score = Math.round(velocity * 0.45 + marginScore * 0.55);
    return { buy, sale, costFees, profit, margin, velocity, score, listings, sold };
  }, [buyPrice, averageSale, fees, listingCount, soldCount]);

  const pickPhoto = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({ type: ['image/*'], copyToCacheDirectory: true });
      if (!picked.canceled && picked.assets?.[0]) setPhoto(picked.assets[0]);
    } catch (error) {
      Alert.alert('Photo indisponible', error?.message || 'Impossible de sélectionner cette image.');
    }
  };

  const saveAnalysis = async () => {
    if (!brand.trim() && !product.trim() && !photo) {
      Alert.alert('Informations manquantes', 'Ajoute une marque, un produit ou une photo pour enregistrer une analyse.');
      return;
    }
    if (!buyPrice || !averageSale || !listingCount || !soldCount) {
      Alert.alert('Données marché nécessaires', 'Renseigne le prix d’achat, le prix de vente moyen, les annonces actives et les ventes observées pour calculer un score indicatif.');
      return;
    }
    const verdict = economics.score >= 70 ? 'Potentiel intéressant' : economics.score >= 45 ? 'À approfondir' : 'Potentiel faible avec ces données';
    const item = {
      id: Date.now().toString(),
      brand: brand.trim() || 'Marque à identifier',
      product: product.trim() || category,
      category,
      score: economics.score,
      verdict,
      profit: economics.profit,
      margin: economics.margin,
      date: new Date().toLocaleDateString('fr-FR')
    };
    const next = [item, ...history].slice(0, 30);
    setHistory(next);
    setResult(item);
    try { await AsyncStorage.setItem(STORE_KEY, JSON.stringify(next)); }
    catch { Alert.alert('Sauvegarde', 'Analyse affichée, mais historique local non sauvegardé.'); }
  };

  const clearForm = () => {
    setBrand(''); setProduct(''); setCategory('Vêtement');
    setBuyPrice(''); setAverageSale(''); setListingCount(''); setSoldCount('');
    setFees('0'); setPhoto(null); setResult(null);
  };

  const card = { backgroundColor: PANEL, borderRadius: 18, borderWidth: 1, borderColor: '#806334', padding: 15, marginBottom: 12 };
  const title = { color: '#EBC779', fontSize: 12, fontWeight: '900', letterSpacing: 1, marginBottom: 12 };
  const body = { color: '#F5F0E7', fontSize: 12, lineHeight: 18 };
  const small = { color: MUTED, fontSize: 10, lineHeight: 16 };

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 18, paddingBottom: 40 }}>
      <View style={{ alignItems: 'center', marginBottom: 16 }}>
        <Text style={{ color: GOLD, fontSize: 10, letterSpacing: 3, fontWeight: '800' }}>RESALE INTELLIGENCE</Text>
        <Text style={{ color: '#FFF', fontSize: 25, fontWeight: '900', marginTop: 5 }}>NICHE FINDER AI</Text>
        <Text style={[small, { textAlign: 'center', marginTop: 5 }]}>Évalue une niche, explore une marque et prépare tes prochaines recherches.</Text>
      </View>

      <View style={card}>
        <Text style={title}>CHOISIS TON MODE</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
          {['Photo / marque', 'Explorer une marque', 'Découverte'].map(item => (
            <TouchableOpacity key={item} onPress={() => setMode(item)} style={{ borderRadius: 20, borderWidth: 1, borderColor: mode === item ? GOLD : '#55452B', backgroundColor: mode === item ? '#493719' : '#0A0A0A', paddingVertical: 9, paddingHorizontal: 11 }}>
              <Text style={{ color: mode === item ? '#FFE4A1' : '#C7BDAA', fontSize: 10, fontWeight: '800' }}>{item}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={[small, { marginTop: 12 }]}>
          {mode === 'Découverte'
            ? 'Mode prévu pour faire émerger des marques et catégories nouvelles. La recherche automatique de marché sera activée après connexion à une source de données autorisée.'
            : mode === 'Explorer une marque'
              ? 'Saisis une marque pour préparer l’étude de ses différentes catégories, gammes et modèles.'
              : 'Ajoute une photo et/ou une marque pour constituer la fiche de la niche à étudier.'}
        </Text>
      </View>

      <View style={card}>
        <Text style={title}>IDENTIFICATION DU PRODUIT</Text>
        <Action title={photo ? 'Changer la photo sélectionnée' : '＋ Ajouter une photo'} onPress={pickPhoto} secondary />
        {photo && <Image source={{ uri: photo.uri }} resizeMode="contain" style={{ width: '100%', height: 190, marginTop: 10, borderRadius: 12, backgroundColor: '#080808' }} />}
        <Field label="Marque" value={brand} onChangeText={setBrand} placeholder="Ex. Patagonia, Nike, Sony…" />
        <Field label="Produit / modèle (facultatif)" value={product} onChangeText={setProduct} placeholder="Ex. polaire vintage, console…" />
        <Field label="Catégorie" value={category} onChangeText={setCategory} placeholder="Mode, high-tech, maison…" />
      </View>

      <View style={card}>
        <Text style={title}>DONNÉES DE MARCHÉ ET RENTABILITÉ</Text>
        <Text style={[small, { marginBottom: 12 }]}>Pour éviter les faux résultats, saisis les chiffres observés sur la plateforme étudiée. Le score est indicatif et calculé uniquement à partir de ces données.</Text>
        <Field label="Prix d’achat envisagé (€)" value={buyPrice} onChangeText={setBuyPrice} keyboardType="decimal-pad" />
        <Field label="Prix de vente moyen observé (€)" value={averageSale} onChangeText={setAverageSale} keyboardType="decimal-pad" />
        <Field label="Frais estimés (€)" value={fees} onChangeText={setFees} keyboardType="decimal-pad" />
        <Field label="Annonces concurrentes actives" value={listingCount} onChangeText={setListingCount} keyboardType="number-pad" />
        <Field label="Ventes observées sur 30 jours" value={soldCount} onChangeText={setSoldCount} keyboardType="number-pad" />
        <Action title="CALCULER LE POTENTIEL INDICATIF" onPress={saveAnalysis} />
      </View>

      {result && (
        <View style={[card, { borderColor: GOLD }]}>
          <Text style={title}>RÉSULTAT DE L’ÉVALUATION</Text>
          <Text style={{ color: '#FFF', fontSize: 32, fontWeight: '900' }}>{result.score}/100</Text>
          <Text style={{ color: GOLD, fontWeight: '900', fontSize: 14, marginTop: 4 }}>{result.verdict}</Text>
          <View style={{ height: 1, backgroundColor: '#49391F', marginVertical: 12 }} />
          <Text style={body}>Bénéfice estimé par article : {economics.profit.toFixed(2)} €</Text>
          <Text style={body}>Marge estimée : {economics.margin.toFixed(1)} %</Text>
          <Text style={body}>Rapport ventes / annonces : {economics.velocity.toFixed(1)} %</Text>
          <Text style={[small, { marginTop: 10 }]}>Ce score n’est pas une analyse IA ni une mesure exhaustive du marché. Il dépend des chiffres que tu as saisis et ne garantit ni la demande ni la vitesse de vente.</Text>
        </View>
      )}

      <View style={card}>
        <Text style={title}>HISTORIQUE DES NICHES</Text>
        {history.length ? history.map(item => (
          <View key={item.id} style={{ borderTopWidth: 1, borderColor: '#302719', paddingVertical: 10 }}>
            <Text style={body}>{item.brand} · {item.product}</Text>
            <Text style={[small, { marginTop: 3 }]}>{item.category} · {item.date} · {item.verdict}</Text>
            <Text style={{ color: GOLD, fontSize: 12, fontWeight: '900', marginTop: 4 }}>{item.score}/100 · Bénéfice estimé {Number(item.profit).toFixed(2)} €</Text>
          </View>
        )) : <Text style={small}>Tes analyses enregistrées apparaîtront ici.</Text>}
        {!!history.length && <Action title="Effacer l’historique" secondary onPress={() => Alert.alert('Effacer l’historique ?', 'Cette action est irréversible.', [{ text: 'Annuler', style: 'cancel' }, { text: 'Effacer', style: 'destructive', onPress: async () => { setHistory([]); setResult(null); await AsyncStorage.removeItem(STORE_KEY); } }])} />}
      </View>

      <View style={[card, { borderColor: '#55452B' }]}>
        <Text style={title}>CONNECTEURS À ACTIVER POUR L’AUTOMATISATION</Text>
        <Text style={small}>• Reconnaissance automatique de la marque et du modèle depuis la photo : nécessite un service de vision IA.</Text>
        <Text style={[small, { marginTop: 6 }]}>• Recherche des autres produits d’une marque et découverte de nouvelles niches : nécessite des sources de marché autorisées donnant accès aux annonces et, idéalement, aux ventes conclues.</Text>
        <Text style={[small, { marginTop: 6 }]}>• Le module ne prétend pas scanner Vinted ni d’autres plateformes tant qu’une connexion réelle et autorisée n’est pas configurée.</Text>
      </View>
      <Action title="Réinitialiser le formulaire" secondary onPress={clearForm} />
    </ScrollView>
  );
}
