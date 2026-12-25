import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { supabase, isSupabaseConfigured } from './supabase';

const STORE_KEY = 'niche-finder-history-v2';
const GOLD = '#D6B36A';
const PANEL = '#15130F';
const MUTED = '#B9AD96';

function Field({ label, value, onChangeText, placeholder, keyboardType = 'default' }) {
  return <View style={{ marginBottom: 12 }}>
    <Text style={{ color: '#D8C69F', fontSize: 11, fontWeight: '700', marginBottom: 6 }}>{label}</Text>
    <TextInput value={value} onChangeText={onChangeText} keyboardType={keyboardType}
      placeholder={placeholder || label} placeholderTextColor="#777"
      style={{ color: '#FFF', backgroundColor: '#090909', borderWidth: 1, borderColor: '#69532F', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 12 }} />
  </View>;
}

function Action({ title, onPress, secondary = false, disabled = false }) {
  return <TouchableOpacity disabled={disabled} onPress={onPress} activeOpacity={0.82}
    style={{ backgroundColor: secondary ? '#211B11' : GOLD, borderColor: '#A17B3C', borderWidth: 1, borderRadius: 24, paddingVertical: 13, paddingHorizontal: 15, alignItems: 'center', marginTop: 7, opacity: disabled ? 0.55 : 1 }}>
    <Text style={{ color: secondary ? '#F0D69E' : '#17120A', fontSize: 12, fontWeight: '900' }}>{title}</Text>
  </TouchableOpacity>;
}

function Section({ title, children, style }) {
  return <View style={[{ backgroundColor: PANEL, borderRadius: 18, borderWidth: 1, borderColor: '#806334', padding: 15, marginBottom: 12 }, style]}>
    <Text style={{ color: '#EBC779', fontSize: 12, fontWeight: '900', letterSpacing: 1, marginBottom: 12 }}>{title}</Text>
    {children}
  </View>;
}

const money = value => value == null || !Number.isFinite(Number(value)) ? 'Non disponible' : Number(value).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
const labelStyle = { color: '#F5F0E7', fontSize: 12, lineHeight: 18 };
const smallStyle = { color: MUTED, fontSize: 10, lineHeight: 16 };

export default function NicheFinder({ onCreateStockDraft }) {
  const [mode, setMode] = useState('photo');
  const [brand, setBrand] = useState('');
  const [product, setProduct] = useState('');
  const [category, setCategory] = useState('Toutes catégories');
  const [targetMargin, setTargetMargin] = useState('30');
  const [buyBudget, setBuyBudget] = useState('');
  const [photo, setPhoto] = useState(null);
  const [history, setHistory] = useState([]);
  const [analysis, setAnalysis] = useState(null);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    AsyncStorage.getItem(STORE_KEY).then(raw => { if (raw) setHistory(JSON.parse(raw)); }).catch(() => {});
  }, []);

  const pickPhoto = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({ type: ['image/jpeg', 'image/png', 'image/webp'], copyToCacheDirectory: true });
      if (!picked.canceled && picked.assets?.[0]) {
        const asset = picked.assets[0];
        if (asset.size && asset.size > 5 * 1024 * 1024) {
          Alert.alert('Image trop volumineuse', 'Choisis une image de 5 Mo maximum.');
          return;
        }
        setPhoto(asset);
        setError('');
      }
    } catch (e) {
      Alert.alert('Photo indisponible', e?.message || 'Impossible de sélectionner cette image.');
    }
  };

  const runAnalysis = async () => {
    if (!isSupabaseConfigured || !supabase) {
      setError('Supabase n’est pas configuré dans cette version de l’application. Configure les variables EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_ANON_KEY puis reconstruis l’APK.');
      return;
    }
    if (mode !== 'discovery' && !brand.trim() && !product.trim() && !photo) {
      setError('Ajoute une marque, un produit ou une photo pour lancer l’analyse.');
      return;
    }
    setLoading(true);
    setError('');
    setAnalysis(null);
    try {
      let imageDataUrl = null;
      if (photo?.uri && mode === 'photo') {
        const base64 = await FileSystem.readAsStringAsync(photo.uri, { encoding: FileSystem.EncodingType.Base64 });
        const mime = photo.mimeType || (photo.name?.toLowerCase().endsWith('.png') ? 'image/png' : photo.name?.toLowerCase().endsWith('.webp') ? 'image/webp' : 'image/jpeg');
        imageDataUrl = 'data:' + mime + ';base64,' + base64;
      }
      const { data, error: invokeError } = await supabase.functions.invoke('niche-finder', {
        body: {
          mode,
          brand: brand.trim(),
          product: product.trim(),
          category,
          targetMargin: Number(String(targetMargin).replace(',', '.')) || 30,
          buyBudget: Number(String(buyBudget).replace(',', '.')) || 0,
          imageDataUrl
        }
      });
      if (invokeError) throw new Error(invokeError.message || 'Impossible de contacter le service IA.');
      if (data?.error) throw new Error(data.error);
      if (!data?.analysis) throw new Error('La réponse du service IA est incomplète.');
      setAnalysis(data.analysis);
      setMeta(data.meta || null);
      const entry = {
        id: Date.now().toString(),
        mode,
        title: data.analysis.title || data.analysis.identified?.brand || brand || 'Découverte de niches',
        verdict: data.analysis.verdict || 'Analyse terminée',
        score: data.analysis.score,
        date: new Date().toLocaleDateString('fr-FR'),
        analysis: data.analysis,
        meta: data.meta || null
      };
      const next = [entry, ...history].slice(0, 40);
      setHistory(next);
      await AsyncStorage.setItem(STORE_KEY, JSON.stringify(next));
    } catch (e) {
      setError(String(e?.message || 'Erreur pendant l’analyse.'));
    } finally {
      setLoading(false);
    }
  };

  const restoreHistory = item => {
    setAnalysis(item.analysis);
    setMeta(item.meta);
    setError('');
    setMode(item.mode || 'photo');
  };

  const clearForm = () => {
    setBrand(''); setProduct(''); setCategory('Toutes catégories'); setTargetMargin('30'); setBuyBudget('');
    setPhoto(null); setAnalysis(null); setMeta(null); setError('');
  };

  const modes = [
    { id: 'photo', label: 'Photo / marque', hint: 'Reconnaît l’article sur la photo, puis explore les autres produits de la marque.' },
    { id: 'brand', label: 'Explorer une marque', hint: 'Étudie les différentes gammes, modèles et catégories de la marque.' },
    { id: 'discovery', label: 'Découverte', hint: 'Recherche des marques et niches prometteuses dans toutes les catégories.' }
  ];

  return <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 18, paddingBottom: 40 }}>
    <View style={{ alignItems: 'center', marginBottom: 16 }}>
      <Text style={{ color: GOLD, fontSize: 10, letterSpacing: 3, fontWeight: '800' }}>RESALE INTELLIGENCE</Text>
      <Text style={{ color: '#FFF', fontSize: 25, fontWeight: '900', marginTop: 5 }}>NICHE FINDER AI</Text>
      <Text style={[smallStyle, { textAlign: 'center', marginTop: 5 }]}>Reconnaissance photo · Signaux publics · Opportunités multi-catégories</Text>
    </View>

    <Section title="CHOISIS TON MODE">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        {modes.map(item => <TouchableOpacity key={item.id} onPress={() => { setMode(item.id); setError(''); }}
          style={{ borderRadius: 20, borderWidth: 1, borderColor: mode === item.id ? GOLD : '#55452B', backgroundColor: mode === item.id ? '#493719' : '#0A0A0A', paddingVertical: 9, paddingHorizontal: 11 }}>
          <Text style={{ color: mode === item.id ? '#FFE4A1' : '#C7BDAA', fontSize: 10, fontWeight: '800' }}>{item.label}</Text>
        </TouchableOpacity>)}
      </View>
      <Text style={[smallStyle, { marginTop: 12 }]}>{modes.find(item => item.id === mode)?.hint}</Text>
    </Section>

    <Section title="IDENTIFICATION">
      {mode === 'photo' && <>
        <Action title={photo ? 'Changer la photo' : '＋ Ajouter une photo'} onPress={pickPhoto} secondary />
        {photo && <Image source={{ uri: photo.uri }} resizeMode="contain" style={{ width: '100%', height: 190, marginTop: 10, marginBottom: 12, borderRadius: 12, backgroundColor: '#080808' }} />}
      </>}
      {mode !== 'discovery' && <>
        <Field label="Marque (facultatif si photo)" value={brand} onChangeText={setBrand} placeholder="Ex. Patagonia, Nike, Sony…" />
        <Field label="Produit / modèle (facultatif)" value={product} onChangeText={setProduct} placeholder="Ex. polaire vintage, console…" />
      </>}
      <Field label="Catégorie à étudier" value={category} onChangeText={setCategory} placeholder="Toutes catégories, mode, high-tech…" />
      <Field label="Marge nette cible (%)" value={targetMargin} onChangeText={setTargetMargin} keyboardType="decimal-pad" />
      <Field label="Budget d'achat par article (€) — facultatif" value={buyBudget} onChangeText={setBuyBudget} keyboardType="decimal-pad" />
      <Text style={smallStyle}>L’IA recherchera des signaux publics. Le budget et la marge servent de paramètres de simulation, pas de preuve de rentabilité.</Text>
    </Section>

    <Action title={loading ? 'ANALYSE EN COURS…' : 'LANCER L’ANALYSE IA'} onPress={runAnalysis} disabled={loading} />
    {loading && <View style={{ alignItems: 'center', padding: 22 }}>
      <ActivityIndicator size="large" color={GOLD} />
      <Text style={[smallStyle, { marginTop: 10 }]}>Reconnaissance et recherche de sources publiques…</Text>
    </View>}
    {!!error && <Section title="ANALYSE NON DISPONIBLE" style={{ borderColor: '#9B4B43', marginTop: 12 }}>
      <Text style={{ color: '#FFB7A9', fontSize: 12, lineHeight: 18 }}>{error}</Text>
      <Text style={[smallStyle, { marginTop: 8 }]}>Vérifie que la fonction Supabase « niche-finder » est déployée et que le secret gemini_api_key est configuré côté serveur.</Text>
    </Section>}

    {analysis && <>
      <Section title="RÉSULTAT DE L’ANALYSE" style={{ borderColor: GOLD, marginTop: 14 }}>
        <Text style={{ color: '#FFF', fontSize: 17, fontWeight: '900' }}>{analysis.title || 'Analyse terminée'}</Text>
        <Text style={{ color: GOLD, fontSize: 14, fontWeight: '900', marginTop: 8 }}>{analysis.verdict || 'Verdict non disponible'}</Text>
        <Text style={{ color: '#FFF', fontSize: 34, fontWeight: '900', marginTop: 5 }}>{analysis.score == null ? '—' : analysis.score + '/100'}</Text>
        <Text style={smallStyle}>Score indicatif d’opportunité, pas une probabilité de vente.</Text>
        {!!analysis.score_explanation && <Text style={[labelStyle, { marginTop: 10 }]}>{analysis.score_explanation}</Text>}
        {analysis.identified && <View style={{ marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderColor: '#49391F' }}>
          <Text style={labelStyle}>Marque : {analysis.identified.brand || 'À confirmer'}</Text>
          <Text style={labelStyle}>Produit : {analysis.identified.product || 'À confirmer'}</Text>
          <Text style={labelStyle}>Catégorie : {analysis.identified.category || 'À confirmer'}</Text>
          <Text style={labelStyle}>Confiance : {analysis.identified.confidence || 'Non précisée'}</Text>
          {(analysis.identified.visible_details || []).map((detail, i) => <Text key={i} style={smallStyle}>• {detail}</Text>)}
        </View>}
      </Section>

      {!!analysis.opportunities?.length && <Section title="OPPORTUNITÉS DÉTECTÉES">
        {analysis.opportunities.map((item, i) => <View key={i} style={{ borderTopWidth: i ? 1 : 0, borderColor: '#49391F', paddingTop: i ? 12 : 0, marginTop: i ? 12 : 0 }}>
          <Text style={{ color: '#F2D28D', fontSize: 13, fontWeight: '900' }}>{item.brand} · {item.product}</Text>
          <Text style={smallStyle}>{item.category} · Concurrence : {item.competition || 'inconnue'} · Confiance : {item.confidence || 'non précisée'}</Text>
          <Text style={[labelStyle, { marginTop: 6 }]}>{item.why}</Text>
          {!!item.demand_evidence && <Text style={[smallStyle, { marginTop: 5 }]}>Signal de demande : {item.demand_evidence}</Text>}
          <View style={{ marginTop: 8, backgroundColor: '#0A0907', borderRadius: 10, padding: 10 }}>
            <Text style={labelStyle}>Revente observée / estimée : {money(item.resale_price_low)} – {money(item.resale_price_high)}</Text>
            <Text style={labelStyle}>Achat maximum conseillé : {money(item.buy_price_max)}</Text>
            <Text style={{ color: GOLD, fontSize: 12, fontWeight: '900', marginTop: 4 }}>Bénéfice potentiel : {money(item.estimated_profit)}</Text>
          </View>
          {!!item.risk && <Text style={[smallStyle, { marginTop: 6 }]}>Risque : {item.risk}</Text>}
          {!!onCreateStockDraft && <Action title="Préparer une fiche d’achat dans le stock" secondary onPress={() => onCreateStockDraft(item)} />}
        </View>)}
      </Section>}

      {!!analysis.market_signals?.length && <Section title="SIGNAUX DE MARCHÉ">
        {analysis.market_signals.map((signal, i) => <View key={i} style={{ paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderColor: '#302719' }}>
          <Text style={{ color: signal.kind === 'fact' ? '#9CE0B4' : signal.kind === 'missing' ? '#F0A99D' : GOLD, fontSize: 11, fontWeight: '900' }}>{signal.label} · {signal.kind === 'fact' ? 'FAIT SOURCÉ' : signal.kind === 'missing' ? 'DONNÉE MANQUANTE' : 'ESTIMATION'}</Text>
          <Text style={labelStyle}>{signal.value}</Text>
          {!!signal.explanation && <Text style={smallStyle}>{signal.explanation}</Text>}
        </View>)}
      </Section>}

      {!!analysis.next_searches?.length && <Section title="PROCHAINES RECHERCHES À LANCER">
        {analysis.next_searches.map((item, i) => <Text key={i} style={[labelStyle, { marginBottom: 5 }]}>• {item}</Text>)}
      </Section>}

      {!!analysis.sources?.length && <Section title="SOURCES CONSULTÉES">
        {analysis.sources.map((source, i) => <TouchableOpacity key={i} onPress={() => source.url && Linking.openURL(source.url)} style={{ paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderColor: '#302719' }}>
          <Text style={{ color: '#F0D69E', fontSize: 11, fontWeight: '800' }}>{source.title || source.url}</Text>
          <Text style={smallStyle}>{source.date || 'Date non précisée'} · {source.supports || ''}</Text>
          <Text style={{ color: '#B9AD96', fontSize: 10, textDecorationLine: 'underline' }}>{source.url}</Text>
        </TouchableOpacity>)}
      </Section>}

      {!!analysis.limitations?.length && <Section title="LIMITES ET POINTS À VÉRIFIER" style={{ borderColor: '#665332' }}>
        {analysis.limitations.map((item, i) => <Text key={i} style={[smallStyle, { marginBottom: 5 }]}>• {item}</Text>)}
      </Section>}
      <Text style={[smallStyle, { marginHorizontal: 5, marginBottom: 12 }]}>Généré le {meta?.generatedAt ? new Date(meta.generatedAt).toLocaleString('fr-FR') : 'date non disponible'}. Les sources web sont des signaux publics non exhaustifs. Les prix non sourcés restent indisponibles.</Text>
    </>}

    <Section title="HISTORIQUE DES ANALYSES">
      {history.length ? history.map(item => <TouchableOpacity key={item.id} onPress={() => restoreHistory(item)} style={{ borderTopWidth: 1, borderColor: '#302719', paddingVertical: 10 }}>
        <Text style={labelStyle}>{item.title}</Text>
        <Text style={smallStyle}>{item.date} · {item.verdict}</Text>
        <Text style={{ color: GOLD, fontSize: 12, fontWeight: '900', marginTop: 4 }}>{item.score == null ? 'Score indisponible' : item.score + '/100'} · Appuie pour rouvrir</Text>
      </TouchableOpacity>) : <Text style={smallStyle}>Tes analyses enregistrées apparaîtront ici.</Text>}
      {!!history.length && <Action title="Effacer l’historique" secondary onPress={() => Alert.alert('Effacer l’historique ?', 'Cette action est irréversible.', [{ text: 'Annuler', style: 'cancel' }, { text: 'Effacer', style: 'destructive', onPress: async () => { setHistory([]); setAnalysis(null); await AsyncStorage.removeItem(STORE_KEY); } }])} />}
    </Section>

    <Action title="Réinitialiser le formulaire" secondary onPress={clearForm} />
  </ScrollView>;
}
