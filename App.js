
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, Image, Animated,
  TextInput, TouchableOpacity, View, Platform, Linking
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Notifications from 'expo-notifications';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path, Defs, LinearGradient as SvgGradient, Stop, G, Circle } from 'react-native-svg';
import { supabase, supabaseUrl, supabaseAnonKey, isSupabaseConfigured } from './src/supabase';

// Build variant: studio (management), intelligence (niche research), bot (Discord/AI control).
const APP_VARIANT = process.env.EXPO_PUBLIC_APP_VARIANT || 'studio';
const APP_TITLE = APP_VARIANT === 'bot' ? 'RESALE BOT PRO' : 'RESALE STUDIO';
const STORE = 'gestion-pro-vetements-v4';
const GOLD = '#D6B36A';
const GOLD_LIGHT = '#F0D9A2';
const BG = '#101010';
const PANEL = '#1A1A1A';
const GREEN = '#42C98A';
const PURPLE = '#B88AE8';
const RED = '#E47777';

const EMPTY = {
  products: [],
  sales: [],
  purchases: [],
  expenses: [],
  customers: [],
  suppliers: [],
  tasks: [],
  goals: { monthlyRevenue: 3000 },
  coachActive: [],
  coachHistory: [],
  coachWeekKey: ''
};

const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const val = x =>
  Number(String(x ?? '0').replace(',', '.')) || 0;

const euro = x =>
  new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR'
  }).format(Number(x || 0));

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};


const NOVEMBER_2026_HISTORICAL_SALES = [
  { product: 'Carhartt blanche', brand: 'Carhartt', cost: 33.38, price: 35, date: '2026-11-01' },
  { product: 'Manteau noir Tommy', brand: 'Tommy Hilfiger', cost: 25, price: 32, date: '2026-11-01' },
  { product: 'Manteau beige Columbia', brand: 'Columbia', cost: 35.98, price: 50, date: '2026-11-01' },
  { product: 'Pull col roulé orange Maje', brand: 'Maje', cost: 24.89, price: 60, date: '2026-11-01' },
  { product: 'Polaire blanche Tommy', brand: 'Tommy Hilfiger', cost: 34.65, price: 56, date: '2026-11-01' },
  { product: 'Polaire bleu Tommy', brand: 'Tommy Hilfiger', cost: 17.65, price: 33, date: '2026-11-01' },
  { product: 'Polaire blanche Tommy', brand: 'Tommy Hilfiger', cost: 32.55, price: 50, date: '2026-11-01' },
  { product: 'Pull blanc Maje', brand: 'Maje', cost: 24.58, price: 62, date: '2026-11-01' },
  { product: 'Manteau fausse fourrure The Kooples', brand: 'The Kooples', cost: 44.38, price: 49, date: '2026-11-01' },
  { product: 'Manteau fausse fourrure Maje rouge', brand: 'Maje', cost: 35.98, price: 48, date: '2026-11-01' },
  { product: 'Pull col roulé orange Maje', brand: 'Maje', cost: 40.28, price: 70, date: '2026-11-01' },
  { product: 'Pull col roulé orange Maje', brand: 'Maje', cost: 30.23, price: 80, date: '2026-11-01' },
  { product: 'Pull blanc col roulé Maje', brand: 'Maje', cost: 22.88, price: 50, date: '2026-11-01' }
];

const applyNovember2026SalesImport = data => {
  const batch = 'historical-sales-november-2026-v1';
  const imported = data.importedSalesBatches || [];
  if (imported.includes(batch)) return data;
  const sales = NOVEMBER_2026_HISTORICAL_SALES.map((item, index) => ({
    id: 'nov2026-historical-' + String(index + 1).padStart(2, '0'),
    date: item.date,
    listedAt: item.date,
    productId: 'historical-nov2026-' + (index + 1),
    product: item.product,
    brand: item.brand,
    size: '',
    color: '',
    qty: 1,
    price: item.price,
    cost: item.cost,
    fees: 0,
    historical: true,
    platform: 'Vinted',
    customer: '',
    shippingStatus: 'Terminé',
    trackingNumber: ''
  }));
  return {
    ...data,
    sales: [...sales, ...(data.sales || [])],
    importedSalesBatches: [...imported, batch]
  };
};

// Relie les 13 ventes historiques de novembre à leurs achats et fiches stock.
const linkNovember2026SalesToPurchasesAndStock = data => {
  const batch = 'historical-sales-november-2026-linkage-v1';
  const imported = data.importedSalesBatches || [];
  if (imported.includes(batch)) return data;

  const products = [...(data.products || [])];
  const purchases = [...(data.purchases || [])];
  const sales = [...(data.sales || [])];

  NOVEMBER_2026_HISTORICAL_SALES.forEach((item, index) => {
    const suffix = String(index + 1).padStart(2, '0');
    const productId = 'historical-nov2026-' + (index + 1);
    const saleId = 'nov2026-historical-' + suffix;
    const purchaseId = 'nov2026-purchase-' + suffix;

    if (!products.some(product => product.id === productId)) {
      products.push({
        id: productId,
        name: item.product,
        brand: item.brand,
        category: 'Vêtement',
        size: '',
        color: '',
        qty: 0,
        buy: item.cost,
        sell: item.price,
        minSell: 0,
        supplier: '',
        created: item.date,
        purchasedAt: item.date,
        condition: 'Bon état',
        location: '',
        platform: 'Vinted',
        listingUrl: '',
        listingDescription: '',
        status: 'Vendu',
        photos: []
      });
    }

    if (!purchases.some(purchase => purchase.id === purchaseId)) {
      purchases.push({
        id: purchaseId,
        date: item.date,
        productId,
        product: item.product,
        brand: item.brand,
        size: '',
        color: '',
        qty: 1,
        cost: item.cost,
        unitCost: item.cost,
        supplier: '',
        total: item.cost
      });
    }

    const saleIndex = sales.findIndex(sale => sale.id === saleId);
    if (saleIndex >= 0) {
      sales[saleIndex] = {
        ...sales[saleIndex],
        productId,
        product: item.product,
        brand: item.brand,
        cost: item.cost,
        historical: true
      };
    }
  });

  return {
    ...data,
    products,
    purchases,
    sales,
    importedSalesBatches: [...imported, batch]
  };
};

const BUSINESS_COACH_TIPS = [
  { category: 'ACHAT', title: 'Calcule ta marge avant d’acheter', body: 'Additionne prix d’achat, frais, nettoyage et éventuels frais de plateforme. N’achète que si le bénéfice net reste intéressant.' },
  { category: 'ACHAT', title: 'Négocie avec un prix plafond', body: 'Définis ton prix maximum avant de contacter le vendeur. Argumente avec l’état, les défauts et les prix réellement observés.' },
  { category: 'ACHAT', title: 'Achète une demande prouvée', body: 'Repère les marques, modèles et tailles qui se vendent régulièrement. Les vues ou les annonces en ligne seules ne prouvent pas une vente.' },
  { category: 'ACHAT', title: 'Évite le stock coup de cœur', body: 'Un vêtement intéressant n’est pas forcément rentable. Vérifie la demande, la saison, l’état, la taille et la marge avant de payer.' },
  { category: 'NICHE', title: 'Valide une niche avec plusieurs ventes', body: 'Compare plusieurs articles similaires et, si possible, des ventes conclues. Vérifie que la marge reste bonne après négociation et frais.' },
  { category: 'NICHE', title: 'Cherche les modèles précis', body: 'Dans une marque, certains modèles, coupes ou collaborations sont plus recherchés que d’autres. Identifie la référence exacte avant d’estimer le prix.' },
  { category: 'VINTED', title: 'Construis un titre facile à trouver', body: 'Place marque, type de vêtement, modèle, taille et caractéristique utile. Garde un titre naturel et évite les mots-clés trompeurs.' },
  { category: 'VINTED', title: 'Soigne les 2 premières photos', body: 'La couverture doit montrer clairement l’article entier. Ajoute ensuite étiquette, logo, matière, détails et défauts en lumière naturelle.' },
  { category: 'VINTED', title: 'Rédige une description rassurante', body: 'Indique taille, mesures, état réel, matière et défauts éventuels. Une annonce précise réduit les hésitations et les questions répétitives.' },
  { category: 'VINTED', title: 'Utilise des hashtags pertinents', body: 'Choisis des hashtags directement liés au vêtement, à sa coupe, sa matière et son style. Évite les tags populaires sans rapport.' },
  { category: 'VENTE', title: 'Fixe un prix avec une marge de négociation', body: 'Détermine ton minimum net avant publication. Affiche un prix cohérent avec le marché et garde une marge raisonnable pour les offres.' },
  { category: 'VENTE', title: 'Teste une baisse de prix contrôlée', body: 'Si une annonce stagne, améliore d’abord photo et titre. Ensuite, teste une petite baisse sans passer sous ton prix plancher.' },
  { category: 'VENTE', title: 'Réponds vite et précisément', body: 'Réponds aux questions avec les mesures et les informations utiles. Un échange clair et rapide peut aider à convertir un acheteur hésitant.' },
  { category: 'VENTE', title: 'Prépare les lots intelligemment', body: 'Propose un lot lorsque plusieurs articles peuvent intéresser le même acheteur. Vérifie que la remise ne détruit pas ta marge globale.' },
  { category: 'STOCK', title: 'Publie avant de racheter', body: 'Avant une nouvelle session d’achat, traite les articles encore non publiés. Le capital immobilisé ne génère aucun chiffre d’affaires tant que le stock dort.' },
  { category: 'STOCK', title: 'Fais tourner le stock dormant', body: 'Identifie les articles qui restent depuis longtemps. Reprends les photos, vérifie le prix et décide de relancer ou de sortir le stock.' },
  { category: 'FINANCE', title: 'Sépare chiffre d’affaires et bénéfice', body: 'Le chiffre d’affaires n’est pas ton gain. Déduis coût d’achat, frais, expédition à ta charge et autres dépenses pour suivre le résultat réel.' },
  { category: 'FINANCE', title: 'Protège ta trésorerie', body: 'Garde une réserve pour les frais et les imprévus. Ne réinvestis pas tout ton argent dans des articles dont la rotation est incertaine.' },
  { category: 'CROISSANCE', title: 'Analyse tes meilleures ventes', body: 'Repère les catégories, marques et gammes de prix qui fonctionnent réellement chez toi. Réinvestis progressivement dans ce qui a déjà fait ses preuves.' },
  { category: 'CROISSANCE', title: 'Travaille avec un objectif hebdomadaire', body: 'Fixe des objectifs mesurables : articles sourcés, achats rentables, annonces publiées, relances et ventes. Ajuste selon les résultats.' },
  { category: 'QUALITÉ', title: 'Contrôle chaque article à réception', body: 'Vérifie authenticité, état, taille, coutures, fermetures et défauts. Photographier les défauts évite les litiges et protège ta réputation.' },
  { category: 'STRATÉGIE', title: 'Compare les prix réellement pertinents', body: 'Ne copie pas seulement le prix le plus élevé affiché. Compare état, taille, modèle, qualité des photos et ancienneté des annonces.' }
];

const csv = x =>
  '"' + String(x ?? '').replace(/"/g, '""') + '"';

function Button({ title, onPress, secondary = false, danger = false }) {
  const pressScale = useRef(new Animated.Value(1)).current;
  const animateScale = toValue => Animated.spring(pressScale, {
    toValue,
    stiffness: 280,
    damping: 20,
    mass: 0.7,
    useNativeDriver: true
  }).start();

  return (
    <TouchableOpacity
      accessibilityRole="button"
      activeOpacity={1}
      delayPressIn={0}
      onPressIn={() => animateScale(0.975)}
      onPressOut={() => animateScale(1)}
      onPress={onPress}
      style={[
        styles.button,
        secondary && styles.buttonSecondary,
        danger && styles.buttonDanger
      ]}
    >
      <Animated.View style={{ transform: [{ scale: pressScale }] }}>
        <Text style={[
          styles.buttonText,
          secondary && styles.buttonSecondaryText
        ]}>
          {title}
        </Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

function Field({ label, value, onChange, keyboardType = 'default', placeholder, secureTextEntry = false }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={String(value ?? '')}
        onChangeText={onChange}
        keyboardType={keyboardType}
        secureTextEntry={secureTextEntry}
        placeholder={placeholder || label}
        placeholderTextColor="#777"
        style={styles.input}
      />
    </View>
  );
}

function Panel({ title, children, compact = false, tight = false }) {
  return (
    <View style={[styles.panel, compact && styles.dashboardPanel, tight && styles.expensesPanel]}>
      <Text style={[styles.panelTitle, compact && styles.dashboardPanelTitle]}>{title}</Text>
      {children}
    </View>
  );
}

function Stat({ label, value, color = GOLD, hint, compact = false }) {
  const isSales = label === 'Ventes';
  const mainColor = isSales ? '#43D58A' : '#E8BD68';

  return (
    <LinearGradient
      colors={isSales
        ? ['#10271D', '#1B5236', '#10271D']
        : ['#21190F', '#59401D', '#21190F']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.stat, compact && styles.dashboardStat, {
        borderColor: mainColor,
        borderWidth: 1.5,
        shadowColor: mainColor,
        shadowOpacity: 0.22,
        shadowRadius: 5,
        elevation: 2,
      }]}
    >
      <Svg width={compact ? 28 : 34} height={compact ? 28 : 34} viewBox="0 0 32 32" style={{ marginBottom: compact ? 3 : 7 }}>
        {isSales ? <>
          <Path d="M3 5h4l3.2 15.2h14.2l3.2-11H8" stroke="#F6C943" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Path d="M11 13h15M13 9v9M19 9v9" stroke="#F6C943" strokeWidth="1.5" fill="none" />
          <Circle cx="13" cy="25" r="2" fill="#F6C943" />
          <Circle cx="23" cy="25" r="2" fill="#F6C943" />
        </> : label === 'Bénéfices' ? <>
          <Path d="M10 4h12v5c0 6-2.7 9-6 9s-6-3-6-9V4Z" stroke="#F6C943" strokeWidth="2.5" fill="none" strokeLinejoin="round" />
          <Path d="M10 7H5v2c0 4 2.5 6 6 6M22 7h5v2c0 4-2.5 6-6 6M16 18v6M11 27h10M13 24h6" stroke="#F6C943" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </> : <>
          <Path d="M8 11h16l1.5 16h-19L8 11Z" stroke="#F6C943" strokeWidth="2.3" fill="none" strokeLinejoin="round" />
          <Path d="M11 12V9a5 5 0 0 1 10 0v3" stroke="#F6C943" strokeWidth="2.3" fill="none" strokeLinecap="round" />
        </>}
      </Svg>

      <Text style={[styles.statLabel, compact && styles.dashboardStatLabel, {
        color: '#FFFFFF',
        textAlign: 'center',
      }]}>
        {label}
      </Text>

      <Text
        adjustsFontSizeToFit
        numberOfLines={1}
        style={[styles.statValue, compact && styles.dashboardStatValue, {
          color: '#FFFFFF',
          textAlign: 'center',
        }]}
      >
        {value}
      </Text>

      {!!hint && <Text style={styles.hint}>{hint}</Text>}
    </LinearGradient>
  );
}

function Row({ title, detail, amount, onPress, color = GOLD, compact = false }) {
  return (
    <TouchableOpacity
      activeOpacity={onPress ? 0.7 : 1}
      onPress={onPress}
      style={[styles.row, compact && styles.compactRow]}
    >
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        {!!detail && <Text style={styles.rowDetail}>{detail}</Text>}
      </View>
      {amount !== undefined && (
        <Text style={[styles.rowAmount, { color }]}>
          {typeof amount === 'number' ? euro(amount) : amount}
        </Text>
      )}
      {!!onPress && <Text style={styles.arrow}>›</Text>}
    </TouchableOpacity>
  );
}

function Segments({ value, options, onChange }) {
  return (
    <View style={styles.segments}>
      {options.map(option => (
        <TouchableOpacity
          key={option}
          onPress={() => onChange(option)}
          style={[
            styles.segment,
            value === option && styles.segmentActive
          ]}
        >
          <Text style={[
            styles.segmentText,
            value === option && styles.segmentTextActive
          ]}>
            {option}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function Chart({
  items,
  keys = ['ca', 'benef'],
  labels = ['CA', 'Bénéfice'],
  colors = [GOLD, GREEN, PURPLE]
}) {
  const max = Math.max(
    1,
    ...items.flatMap(item => keys.map(k => Math.max(0, item[k] || 0)))
  );

  if (!items.length) {
    return <Text style={styles.empty}>Aucune donnée à afficher.</Text>;
  }

  return (
    <View style={styles.chart}>
      <ScrollView horizontal showsHorizontalScrollIndicator={items.length > 6} contentContainerStyle={{ minWidth: '100%' }}>
      <View style={[styles.chartBars, { width: Math.max(items.length * 48, 280) }]}>
        {items.map((item, index) => (
          <View key={item.key || index} style={styles.chartColumn}>
            <View style={styles.chartBarArea}>
              {keys.map((key, j) => (
                <View
                  key={key}
                  style={{
                    flex: 1,
                    height: `${Math.max(2, Math.max(0, item[key] || 0) / max * 100)}%`,
                    backgroundColor: colors[j],
                    marginHorizontal: 2,
                    borderTopLeftRadius: 4,
                    borderTopRightRadius: 4
                  }}
                />
              ))}
            </View>
            <Text style={styles.chartLabel}>{item.label}</Text>
          </View>
        ))}
      </View>
      </ScrollView>
      <View style={styles.legend}>
        {labels.map((label, i) => (
          <Text key={label} style={styles.legendText}>
            <Text style={{ color: colors[i] }}>● </Text>
            {label}
          </Text>
        ))}
      </View>
    </View>
  );
}

function DashboardLineChart({ items }) {
  const values = items.map(item => Math.max(0, val(item.ca)));
  const max = Math.max(1, ...values);
  const points = values.map((value, index) => ({
    x: 18 + index * (284 / Math.max(1, values.length - 1)),
    y: 165 - (value / max) * 130
  }));
  const linePath = points.map((point, index) =>
    `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`
  ).join(' ');
  const areaPath = points.length
    ? `${linePath} L ${points[points.length - 1].x} 174 L ${points[0].x} 174 Z`
    : '';
  return (
    <View style={styles.dashboardChart}>
      <Svg width="100%" height="220" viewBox="0 0 320 220">
        {[24, 60, 96, 132, 174].map(y => (
          <Path key={y} d={`M 12 ${y} L 308 ${y}`} stroke="#393329" strokeWidth="1" />
        ))}
        {!!areaPath && <Path d={areaPath} fill="#D6B36A" opacity="0.13" />}
        {!!linePath && <Path d={linePath} stroke="#F0CF83" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
        {points.map((point, index) => (
          <Circle key={index} cx={point.x} cy={point.y} r="4" fill="#FFE7A0" stroke="#8B6427" strokeWidth="2" />
        ))}
      </Svg>
      <View style={styles.dashboardChartLabels}>
        {items.map(item => <Text key={item.key || item.label} style={styles.chartLabel}>{item.label}</Text>)}
      </View>
    </View>
  );
}

function PageHeader({ type, title }) {
  const subtitles = {
    Stock: 'Tous tes articles, leur état et leur disponibilité.',
    Achats: 'Enregistre tes achats et suis tes dépenses.',
    Ventes: 'Enregistre tes ventes et consulte tes résultats.',
    Analyse: 'Comprends tes chiffres et la rentabilité de ton activité.',
    Contacts: 'Centralise tes clients et tes fournisseurs.',
    Plus: 'Retrouve les outils complémentaires de ton activité.',
    Bot: 'Détecte et sélectionne les meilleures annonces à acheter.'
  };
  return (
    <View style={styles.simplePageHeader}>
      <View style={styles.simplePageHeaderMark} />
      <View style={{ flex: 1 }}>
        <Text style={styles.simplePageHeaderTitle}>{title}</Text>
        {!!subtitles[type] && <Text style={styles.simplePageHeaderSubtitle}>{subtitles[type]}</Text>}
      </View>
    </View>
  );
}
export default function App() {
  const [db, setDb] = useState(EMPTY);
  const persistenceQueue = useRef(Promise.resolve());
  const [loaded, setLoaded] = useState(false);
  const [syncUserId, setSyncUserId] = useState(null);
  const [syncStatus, setSyncStatus] = useState('Configuration Supabase requise');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [opportunities, setOpportunities] = useState([]);
  const [opportunitiesStatus, setOpportunitiesStatus] = useState('Ouvre cet onglet pour charger les opportunités.');
  const [opportunitiesReload, setOpportunitiesReload] = useState(0);
  const [opportunitySearch, setOpportunitySearch] = useState('');
  const [opportunityFilter, setOpportunityFilter] = useState('Toutes');
  const [coachStatus, setCoachStatus] = useState('Préparation du coach IA…');
  const [tab, setTab] = useState(APP_VARIANT === 'bot' ? 'Bot' : 'Accueil');
  const [navVisible, setNavVisible] = useState(true);
  const pageOpacity = useRef(new Animated.Value(1)).current;
  const pageOffset = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    pageOpacity.stopAnimation();
    pageOffset.stopAnimation();
    pageOpacity.setValue(0.72);
    pageOffset.setValue(12);
    Animated.parallel([
      Animated.timing(pageOpacity, {
        toValue: 1,
        duration: 170,
        useNativeDriver: true
      }),
      Animated.spring(pageOffset, {
        toValue: 0,
        stiffness: 260,
        damping: 24,
        mass: 0.75,
        useNativeDriver: true
      })
    ]).start();
  }, [tab, pageOpacity, pageOffset]);

const [selectedPeriod, setSelectedPeriod] = useState('Ce mois');
const [showPeriodMenu, setShowPeriodMenu] = useState(false);

  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('Tous');
  const [period, setPeriod] = useState('Mensuel');
  const [selectedAnalysisMonth, setSelectedAnalysisMonth] = useState(today().slice(0, 7));
  const [showAnalysisMonthList, setShowAnalysisMonthList] = useState(false);
  const [salesPlatform, setSalesPlatform] = useState('Toutes');
const [salesPeriod, setSalesPeriod] = useState('Par mois');
  const [productForm, setProductForm] = useState({
    name: '',
    brand: '',
    category: 'Haut',
    size: 'M',
    color: 'Noir',
    ref: '',
    season: 'Automne-hiver',
    qty: '1',
    buy: '0',
    sell: '0',
    supplier: '',
    created: today(),
    purchasedAt: today(),
    condition: 'Bon état',
    minSell: '0',
    location: '',
    platform: 'Vinted',
    listingUrl: '',
    listingDescription: '',
    status: 'Acheté',
    photos: []
  });

  const [saleForm, setSaleForm] = useState({
    productId: '',
    qty: '1',
    price: '',
    fees: '0',
    date: today(),
    listedAt: today(),
    platform: 'Vinted',
    customer: '',
    shippingStatus: 'À préparer',
    trackingNumber: ''
  });

  const [purchaseForm, setPurchaseForm] = useState({
    productId: '',
    qty: '1',
    cost: '',
    supplier: '',
    date: today()
  });
  const [purchaseMode, setPurchaseMode] = useState('choice');
  const emptyBulkLine = () => ({ id: uid(), name: '', brand: '', category: 'Vêtement', size: 'M', qty: '1', cost: '', sell: '', supplier: '' });
  const [bulkPurchaseLines, setBulkPurchaseLines] = useState([emptyBulkLine()]);

  const [taskForm, setTaskForm] = useState({ title: '', dueDate: today(), priority: 'Normale', productId: '' });
  const [expenseForm, setExpenseForm] = useState({
    label: '',
    amount: '0',
    date: today()
  });

  const [editingProductId, setEditingProductId] = useState(null);
  const [editingSaleId, setEditingSaleId] = useState(null);
  const [editingPurchaseId, setEditingPurchaseId] = useState(null);
  const [editingExpenseId, setEditingExpenseId] = useState(null);
  const [editingDirectoryId, setEditingDirectoryId] = useState(null);
  const [editingDirectoryKey, setEditingDirectoryKey] = useState(null);

  const [directoryForm, setDirectoryForm] = useState({
    name: '',
    type: 'Fournisseur',
    phone: '',
    email: '',
    notes: ''
  });

  useEffect(() => {
    const load = async () => {
      let localData = EMPTY;
      try {
        const raw = await AsyncStorage.getItem(STORE);
        if (raw) {
          const parsed = JSON.parse(raw);
          localData = {
            ...EMPTY,
            ...parsed,
            products: parsed.products || [],
            sales: parsed.sales || [],
            purchases: parsed.purchases || [],
            expenses: parsed.expenses || [],
            customers: parsed.customers || [],
            suppliers: parsed.suppliers || [],
            tasks: parsed.tasks || [],
            goals: { monthlyRevenue: 3000, ...(parsed.goals || {}) },
            coachActive: parsed.coachActive || [],
            coachHistory: parsed.coachHistory || [],
            coachWeekKey: parsed.coachWeekKey || ''
          };
        }
        localData = linkNovember2026SalesToPurchasesAndStock(applyNovember2026SalesImport(localData));
        setDb(localData);
      } catch (e) {
        Alert.alert('Erreur', 'Impossible de lire les données enregistrées.');
      }

      if (!isSupabaseConfigured || !supabase) {
        setSyncStatus('Mode local — clés Supabase à configurer');
        setLoaded(true);
        return;
      }

      let syncStage = 'initialisation';
      try {
        syncStage = 'lecture de session';
        let { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        let user = sessionData.session?.user;
        if (!user) {
          // Ne pas bloquer l'authentification sur /auth/v1/health : cette route
          // peut répondre 401 sans clé et ce n'est pas un test fiable ici.
          syncStage = 'test API inscription anonyme';
          let signupResponse;
          try {
            signupResponse = await fetch(supabaseUrl.replace(/\/$/, '') + '/auth/v1/signup', {
              method: 'POST',
              headers: {
                apikey: supabaseAnonKey,
                Authorization: 'Bearer ' + supabaseAnonKey,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({ data: {} })
            });
          } catch (networkError) {
            throw new Error('Requête /auth/v1/signup impossible : ' + String(networkError?.message || networkError));
          }
          const signupText = await signupResponse.text();
          let signupData = {};
          try { signupData = signupText ? JSON.parse(signupText) : {}; } catch (_) {}
          if (!signupResponse.ok) {
            throw new Error('HTTP ' + signupResponse.status + ' — ' + String(signupData.msg || signupData.message || signupData.error_description || signupText || 'réponse vide').slice(0, 130));
          }
          if (!signupData.access_token || !signupData.refresh_token) {
            throw new Error('Réponse inscription sans jetons de session.');
          }
          syncStage = 'enregistrement session anonyme';
          const { data, error } = await supabase.auth.setSession({
            access_token: signupData.access_token,
            refresh_token: signupData.refresh_token
          });
          if (error) throw error;
          user = data.user || signupData.user;
        }
        if (!user?.id) throw new Error('Identifiant utilisateur Supabase indisponible.');

        syncStage = 'lecture de la base workspaces';
        const { data: cloudRow, error: readError } = await supabase
          .from('workspaces')
          .select('payload')
          .eq('id', user.id)
          .maybeSingle();
        if (readError) throw readError;

        if (cloudRow?.payload) {
          // Le cloud reste la source de vérité, mais on applique aussi les imports
          // historiques manquants au payload cloud (et pas seulement au stockage local).
          const cloudData = linkNovember2026SalesToPurchasesAndStock(applyNovember2026SalesImport({ ...EMPTY, ...cloudRow.payload }));
          setDb(cloudData);
          await AsyncStorage.setItem(STORE, JSON.stringify(cloudData));
          if ((cloudData.importedSalesBatches || []).includes('historical-sales-november-2026-linkage-v1') &&
              !(cloudRow.payload.importedSalesBatches || []).includes('historical-sales-november-2026-linkage-v1')) {
            syncStage = 'sauvegarde des achats, du stock et des ventes liés de novembre 2026';
            const { error: importWriteError } = await supabase
              .from('workspaces')
              .upsert({ id: user.id, payload: cloudData, updated_at: new Date().toISOString() });
            if (importWriteError) throw importWriteError;
          }
        } else {
          syncStage = 'écriture initiale dans workspaces';
          const { error: writeError } = await supabase
            .from('workspaces')
            .upsert({ id: user.id, payload: localData, updated_at: new Date().toISOString() });
          if (writeError) throw writeError;
        }
        setSyncUserId(user.id);
        setSyncStatus('Synchronisation cloud active');
      } catch (error) {
        const diagnostic = (syncStage + ' — ' + String(error?.message || error || 'Erreur inconnue')).slice(0, 180);
        console.warn('Synchronisation Supabase indisponible :', diagnostic);
        setSyncStatus('Erreur Supabase : ' + diagnostic);
      } finally {
        setLoaded(true);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (!loaded) return;

    // Serialise les sauvegardes pour empêcher qu'une ancienne requête réseau
    // termine après une plus récente et remplace des données plus récentes.
    const snapshot = JSON.stringify(db);
    persistenceQueue.current = persistenceQueue.current
      .catch(() => {})
      .then(async () => {
        try {
          await AsyncStorage.setItem(STORE, snapshot);
        } catch (error) {
          console.warn('Échec de sauvegarde locale :', error?.message || error);
          Alert.alert('Erreur', 'La sauvegarde locale a échoué.');
        }

        if (syncUserId && supabase) {
          try {
            const { error } = await supabase.from('workspaces').upsert({
              id: syncUserId,
              payload: JSON.parse(snapshot),
              updated_at: new Date().toISOString()
            });
            if (error) throw error;
            setSyncStatus('Synchronisation cloud active');
          } catch (error) {
            console.warn('Échec de synchronisation cloud :', error?.message || error);
            setSyncStatus('Erreur cloud — sauvegarde locale active');
          }
        }
      });
  }, [db, loaded, syncUserId]);


  useEffect(() => {
    if (!loaded || Platform.OS === 'web') return;
    let cancelled = false;
    const scheduleBusinessCoach = async () => {
      try {
        const permission = await Notifications.getPermissionsAsync();
        let granted = permission.granted || permission.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
        if (!granted) {
          const requested = await Notifications.requestPermissionsAsync();
          granted = requested.granted || requested.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
        }
        if (!granted || cancelled) return;
        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('business-coach', {
            name: 'Conseils business',
            importance: Notifications.AndroidImportance.HIGH,
            vibrationPattern: [0, 250, 150, 250],
            lightColor: '#D6B36A'
          });
        }
        const storageKey = 'resale_coach_notification_ids_v1';
        const previousIds = JSON.parse((await AsyncStorage.getItem(storageKey)) || '[]');
        await Promise.all(previousIds.map(id => Notifications.cancelScheduledNotificationAsync(id).catch(() => null)));
        const scheduledIds = [];
        const now = new Date();
        for (let day = 0; day < 14; day++) {
          for (let slot = 0; slot < 2; slot++) {
            const hour = slot === 0 ? 10 : 16;
            const fireAt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + day, hour, 0, 0, 0);
            if (fireAt.getTime() <= Date.now() + 30000) continue;
            const tipIndex = (Math.floor(new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 86400000) + day * 2 + slot) % BUSINESS_COACH_TIPS.length;
            const tip = BUSINESS_COACH_TIPS[tipIndex];
            const id = await Notifications.scheduleNotificationAsync({
              content: {
                title: 'Resale Studio · ' + tip.category + ' · ' + tip.title,
                body: tip.body,
                sound: true,
                data: { coach: true, category: tip.category, tipIndex }
              },
              trigger: {
                type: Notifications.SchedulableTriggerInputTypes.DATE,
                date: fireAt,
                channelId: 'business-coach'
              }
            });
            scheduledIds.push(id);
          }
        }
        if (!cancelled) await AsyncStorage.setItem(storageKey, JSON.stringify(scheduledIds));
      } catch (error) {
        console.warn('Programmation des conseils business impossible :', error?.message || error);
      }
    };
    scheduleBusinessCoach();
    return () => { cancelled = true; };
  }, [loaded]);


  const currentCoachWeekKey = (() => {
    const d = new Date();
    const day = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - day);
    const jan4 = new Date(d.getFullYear(), 0, 4);
    const week = Math.ceil((((d - jan4) / 86400000) + ((jan4.getDay() + 6) % 7) + 1) / 7);
    return d.getFullYear() + '-W' + String(week).padStart(2, '0');
  })();

  useEffect(() => {
    if (!loaded) return;
    let cancelled = false;
    const prepareWeeklyCoach = async () => {
      if (db.coachWeekKey === currentCoachWeekKey) {
        setCoachStatus('Conseils IA de la semaine');
        return;
      }
      setCoachStatus('Génération des conseils business par l’IA…');
      const fallback = BUSINESS_COACH_TIPS.map((tip, index) => ({
        id: 'fallback-' + currentCoachWeekKey + '-' + index,
        dayOffset: Math.floor(index / 2),
        category: tip.category, title: tip.title, detail: tip.body,
        action: tip.category === 'ACHAT' || tip.category === 'NICHE' ? 'Voir les achats' :
          tip.category === 'FINANCE' || tip.category === 'CROISSANCE' ? 'Voir les analyses' :
          tip.category === 'VENTE' ? 'Voir les ventes' : 'Ouvrir le stock',
        createdAt: new Date().toISOString(), source: 'conseil de secours'
      }));
      try {
        if (!supabase) throw new Error('Supabase indisponible');
        const context = {
          business: 'Achat-revente multi-catégories avec priorité vêtements et Vinted',
          country: 'France',
          monthlyRevenueGoal: val(db.goals?.monthlyRevenue ?? 3000),
          monthlyBuyingBudget: 300,
          products: (db.products || []).slice(0, 80).map(p => ({
            name: p.name, brand: p.brand, category: p.category, size: p.size,
            buy: val(p.buy), sell: val(p.sell), minSell: val(p.minSell),
            qty: val(p.qty), status: p.status, purchasedAt: p.purchasedAt, listedAt: p.listedAt
          })),
          sales: (db.sales || []).slice(0, 80).map(s => ({
            product: s.product, qty: val(s.qty), price: val(s.price), cost: val(s.cost), fees: val(s.fees), date: s.date, platform: s.platform
          })),
          purchases: (db.purchases || []).slice(0, 50).map(p => ({ qty: val(p.qty), cost: val(p.cost), total: val(p.total), supplier: p.supplier, date: p.date })),
          expenses: (db.expenses || []).slice(0, 30).map(e => ({ label: e.label, amount: val(e.amount), date: e.date }))
        };
        const { data, error } = await supabase.functions.invoke('business-coach', { body: { context, count: 14, weekKey: currentCoachWeekKey } });
        if (error) throw new Error(error.message || 'Service IA indisponible');
        if (data?.error) throw new Error(data.error);
        const tips = Array.isArray(data?.tips) ? data.tips : [];
        if (tips.length < 7) throw new Error('Réponse IA incomplète');
        const normalized = tips.slice(0, 14).map((tip, index) => ({
          id: uid(), dayOffset: Math.floor(index / 2), category: String(tip.category || 'BUSINESS').slice(0, 32),
          title: String(tip.title || 'Conseil business').slice(0, 120),
          detail: String(tip.detail || '').slice(0, 1000),
          action: ['Voir les achats','Voir les analyses','Voir les ventes','Ouvrir le stock'].includes(tip.action) ? tip.action : 'Ouvrir le stock',
          priority: Number(tip.priority) || index + 1,
          createdAt: new Date().toISOString(), source: 'IA'
        }));
        if (cancelled) return;
        setDb(old => ({ ...old, coachActive: normalized, coachWeekKey: currentCoachWeekKey }));
        setCoachStatus('14 conseils générés par l’IA · semaine en cours');
      } catch (error) {
        if (cancelled) return;
        setDb(old => ({ ...old, coachActive: fallback, coachWeekKey: currentCoachWeekKey }));
        setCoachStatus('Conseils de secours affichés · IA non disponible : ' + String(error?.message || error).slice(0, 90));
      }
    };
    prepareWeeklyCoach();
    return () => { cancelled = true; };
  }, [loaded, currentCoachWeekKey]);

  const completeCoachAdvice = adviceId => {
    setDb(old => {
      const advice = (old.coachActive || []).find(item => item.id === adviceId);
      if (!advice) return old;
      return {
        ...old,
        coachActive: (old.coachActive || []).filter(item => item.id !== adviceId),
        coachHistory: [{
          ...advice, completedAt: new Date().toISOString(),
          weekKey: old.coachWeekKey || currentCoachWeekKey
        }, ...(old.coachHistory || [])].slice(0, 500)
      };
    });
  };

  useEffect(() => {
    if (tab !== 'Bot') return;
    if (!syncUserId || !supabase) {
      setOpportunitiesStatus('Synchronisation cloud requise pour afficher les opportunités.');
      setOpportunities([]);
      return;
    }
    let cancelled = false;
    const loadOpportunities = async () => {
      setOpportunitiesStatus('Chargement des opportunités…');
      const { data, error } = await supabase
        .from('resale_opportunities')
        .select('id,title,platform,purchase_price,resale_estimate,fees,profit,margin,score,recommendation,listing_url,image_url,created_at')
        .eq('user_id', syncUserId)
        .order('score', { ascending: false })
        .limit(30);
      if (cancelled) return;
      if (error) {
        console.warn('Chargement des opportunités impossible :', error.message);
        setOpportunitiesStatus('Table des opportunités à configurer dans Supabase.');
        return;
      }
      setOpportunities(data || []);
      setOpportunitiesStatus((data || []).length
        ? (data.length + ' opportunité(s) enregistrée(s).')
        : 'En attente des annonces envoyées par Resale Bot Pro sur Discord. Les nouvelles opportunités apparaîtront automatiquement ici.');
    };
    loadOpportunities();
    // L'application reçoit les nouvelles opportunités envoyées par le bot Discord.
    // Rafraîchissement périodique tant que l'onglet Bot est ouvert.
    const refreshTimer = setInterval(loadOpportunities, 20000);
    return () => {
      cancelled = true;
      clearInterval(refreshTimer);
    };
  }, [tab, syncUserId, opportunitiesReload]);

  const products = db.products || [];
  const sales = db.sales || [];
  const purchases = db.purchases || [];
  const expenses = db.expenses || [];
  const tasks = db.tasks || [];
  const monthlyRevenueGoal = Math.max(0, val(db.goals?.monthlyRevenue ?? 3000));
  const currentMonthRevenue = sales.filter(item => String(item.date || '').slice(0, 7) === today().slice(0, 7)).reduce((sum, item) => sum + val(item.qty) * val(item.price), 0);
  const monthlyGoalProgress = monthlyRevenueGoal > 0 ? Math.min(100, currentMonthRevenue / monthlyRevenueGoal * 100) : 0;

  const topProducts = useMemo(() => {
    const grouped = {};
    sales.forEach(sale => {
      const product = products.find(p => p.id === sale.productId);
      if (!product) return;
      const item = grouped[sale.productId] || {
        id: sale.productId, name: sale.product || product.name || 'Article',
        units: 0, revenue: 0, margin: 0, weightedDays: 0, datedUnits: 0
      };
      const qty = val(sale.qty);
      item.units += qty;
      item.revenue += qty * val(sale.price);
      item.margin += qty * (val(sale.price) - val(sale.cost)) - val(sale.fees);
      const start = new Date((sale.listedAt || product.created || '').slice(0, 10) + 'T00:00:00');
      const end = new Date((sale.date || '').slice(0, 10) + 'T00:00:00');
      if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
        const days = Math.max(0, Math.round((end - start) / 86400000));
        item.weightedDays += days * qty;
        item.datedUnits += qty;
      }
      grouped[sale.productId] = item;
    });
    const items = Object.values(grouped).map(item => ({
      ...item,
      averagePrice: item.units ? item.revenue / item.units : 0,
      averageDays: item.datedUnits ? Math.round(item.weightedDays / item.datedUnits) : null
    }));
    const ranges = ['units', 'margin', 'averagePrice'].map(key => ({
      key, min: Math.min(...items.map(x => x[key])), max: Math.max(...items.map(x => x[key]))
    }));
    const dayValues = items.filter(x => x.averageDays !== null).map(x => x.averageDays);
    const minDays = dayValues.length ? Math.min(...dayValues) : 0;
    const maxDays = dayValues.length ? Math.max(...dayValues) : 0;
    return items.map(item => {
      const scores = ranges.map(({ key, min, max }) => max === min ? 1 : (item[key] - min) / (max - min));
      const timeScore = item.averageDays === null ? 0.5 : maxDays === minDays ? 1 : (maxDays - item.averageDays) / (maxDays - minDays);
      return { ...item, score: (scores.reduce((sum, value) => sum + value, 0) + timeScore) / 4 };
    }).sort((a, b) => b.score - a.score).slice(0, 3);
  }, [sales, products]);

const isInDashboardPeriod = (dateValue) => {
  if (selectedPeriod === 'Tout') return true;

  const date = new Date(dateValue || today());
  if (isNaN(date.getTime())) return false;

  const now = new Date();

  if (selectedPeriod === 'Ce mois') {
    return date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth();
  }

  if (selectedPeriod === 'Mois dernier') {
    const lastMonth = new Date(
      now.getFullYear(),
      now.getMonth() - 1,
      1
    );

    return date.getFullYear() === lastMonth.getFullYear() &&
      date.getMonth() === lastMonth.getMonth();
  }

  if (selectedPeriod === 'Cette année') {
    return date.getFullYear() === now.getFullYear();
  }

  return true;
};

const dashboardSales = sales.filter(s =>
  isInDashboardPeriod(s.date)
);

const dashboardExpenses = expenses.filter(e =>
  isInDashboardPeriod(e.date)
);

const revenue = dashboardSales.reduce(
  (s, x) => s + val(x.qty) * val(x.price), 0
);

const cogs = dashboardSales.reduce(
  (s, x) => s + val(x.qty) * val(x.cost), 0
);

const saleFees = dashboardSales.reduce(
  (s, x) => s + val(x.fees), 0
);

const otherExpenses = dashboardExpenses.reduce(
  (s, x) => s + val(x.amount), 0
);

const purchasesTotal = purchases
  .filter(p => isInDashboardPeriod(p.date))
  .reduce((s, x) => s + val(x.total), 0);

const netProfit = revenue - cogs - saleFees - otherExpenses;

  const stockQty = products.reduce((s, p) => s + val(p.qty), 0);
  const stockValue = products.reduce((s, p) => s + val(p.qty) * val(p.buy), 0);
  const soldQty = sales.reduce((s, x) => s + val(x.qty), 0);

  const averageSalePrice = soldQty > 0
    ? sales.reduce((sum, sale) => sum + val(sale.qty) * val(sale.price), 0) / soldQty
    : 0;
  const totalSoldRevenue = sales.reduce((sum, sale) => sum + val(sale.qty) * val(sale.price), 0);
  const totalSoldCost = sales.reduce((sum, sale) => sum + val(sale.qty) * val(sale.cost), 0);
  const averageMarginRate = totalSoldRevenue > 0
    ? ((totalSoldRevenue - totalSoldCost - sales.reduce((sum, sale) => sum + val(sale.fees), 0)) / totalSoldRevenue) * 100
    : 0;
  const dormantProducts = products.filter(product => {
    if (val(product.qty) <= 0 || product.status === 'Vendu' || product.status === 'Expédié / Terminé') return false;
    const since = new Date((product.purchasedAt || product.created || today()) + 'T00:00:00');
    return !isNaN(since.getTime()) && (Date.now() - since.getTime()) >= 30 * 86400000;
  });
  const toPublishProducts = products.filter(product =>
    val(product.qty) > 0 && ['Acheté', 'À préparer', 'À photographier', 'À publier'].includes(product.status || 'Acheté')
  );
  const belowMinimumPriceProducts = products.filter(product =>
    val(product.qty) > 0 && val(product.minSell) > 0 && val(product.sell) > 0 && val(product.sell) < val(product.minSell)
  );

  // Conseiller commercial quotidien : recommandations fondées sur le stock réel.
  // Sans vues/favoris ni données de marché, on ne prétend pas prédire une vente certaine.
  const activeListings = products.filter(product =>
    val(product.qty) > 0 && ['En vente', 'Publié'].includes(product.status)
  );
  const listingAge = product => {
    const start = new Date((product.listedAt || product.created || product.purchasedAt || today()).slice(0, 10) + 'T00:00:00');
    return isNaN(start.getTime()) ? 0 : Math.max(0, Math.floor((Date.now() - start.getTime()) / 86400000));
  };
  const adviceCandidates = [];
  toPublishProducts.slice().sort((a,b) => listingAge(b)-listingAge(a)).forEach(product => adviceCandidates.push({
    priority: 1, title: 'Publie cet article en priorité',
    detail: product.name + (product.brand ? ' · ' + product.brand : '') + ' : prépare une photo de couverture nette, un titre précis avec marque/taille et une description complète. Un article non publié ne peut pas se vendre.',
    productId: product.id, action: 'Ouvrir le stock'
  }));
  dormantProducts.slice().sort((a,b) => listingAge(b)-listingAge(a)).forEach(product => {
    const floor = val(product.minSell);
    const canReduce = val(product.sell) > 0 && floor > 0 && val(product.sell) > floor;
    adviceCandidates.push({
      priority: 2, title: 'Relance une annonce qui stagne',
      detail: product.name + ' : article immobilisé depuis environ ' + listingAge(product) + ' jours. Change la première photo, enrichis le titre et compare les annonces similaires vendues. ' + (canReduce ? 'Tu peux tester une baisse progressive sans passer sous ' + euro(floor) + '.' : 'Définis un prix plancher avant toute baisse.'),
      productId: product.id, action: 'Examiner l’article'
    });
  });
  activeListings.filter(product => val(product.minSell) > 0 && val(product.sell) > 0 && val(product.sell) < val(product.minSell)).forEach(product => adviceCandidates.push({
    priority: 3, title: 'Protège ta marge',
    detail: product.name + ' est affiché sous ton prix minimum (' + euro(product.minSell) + '). Évite une baisse supplémentaire : retravaille la photo, les mots-clés et la présentation.',
    productId: product.id, action: 'Vérifier le prix'
  }));
  activeListings.filter(product => product.listedAt && listingAge(product) >= 14 && !(val(product.minSell) > 0 && val(product.sell) < val(product.minSell))).forEach(product => adviceCandidates.push({
    priority: 4, title: 'Optimise une annonce ancienne',
    detail: product.name + ' est en ligne depuis environ ' + listingAge(product) + ' jours. Renouvelle la photo principale et vérifie que le prix reste cohérent avec des articles comparables réellement vendus.',
    productId: product.id, action: 'Voir le stock'
  }));
  if (topProducts.length) {
    const best = topProducts[0];
    adviceCandidates.push({
      priority: 5, title: 'Réinvestis dans ce qui fonctionne',
      detail: best.name + ' fait partie de tes meilleures ventes (' + best.units + ' unité(s) vendue(s)). Cherche un réassort seulement si le prix d’achat laisse une marge nette suffisante.',
      productId: best.id, action: 'Voir les performances'
    });
  }
  const currentCoachDayIndex = (new Date().getDay() + 6) % 7;
  const dailySalesAdvice = (db.coachActive || []).filter((advice, index) =>
    Number.isInteger(advice.dayOffset)
      ? advice.dayOffset === currentCoachDayIndex
      : index >= currentCoachDayIndex * 2 && index < currentCoachDayIndex * 2 + 2
  ).slice(0, 2);
  const stockRotation = (soldQty + stockQty) > 0 ? soldQty / (soldQty + stockQty) * 100 : 0;

  const supplierPerformance = (db.suppliers || []).map(supplier => {
    const supplierPurchases = purchases.filter(item => String(item.supplier || '').trim().toLowerCase() === String(supplier.name || '').trim().toLowerCase());
    const units = supplierPurchases.reduce((sum, item) => sum + val(item.qty), 0);
    const total = supplierPurchases.reduce((sum, item) => sum + val(item.total ?? (val(item.qty) * val(item.cost))), 0);
    return { ...supplier, transactions: supplierPurchases.length, units, total, average: units ? total / units : 0, lastPurchase: supplierPurchases.map(item => item.date).sort().slice(-1)[0] || '' };
  });
  const addTask = () => {
    if (!taskForm.title.trim()) return Alert.alert('Tâche incomplète', 'Indique le nom de la tâche.');
    setDb(d => ({ ...d, tasks: [{ id: uid(), title: taskForm.title.trim(), dueDate: taskForm.dueDate || today(), priority: taskForm.priority, status: 'À faire', productId: taskForm.productId || '', done: false, createdAt: today() }, ...(d.tasks || [])] }));
    setTaskForm({ title: '', dueDate: today(), priority: 'Normale', productId: '' });
  };
  const toggleTask = taskId => setDb(d => ({ ...d, tasks: (d.tasks || []).map(task => task.id === taskId ? { ...task, status: (task.status || (task.done ? 'Fait' : 'À faire')) === 'Fait' ? 'À faire' : 'Fait', done: (task.status || (task.done ? 'Fait' : 'À faire')) !== 'Fait', completedAt: (task.status || (task.done ? 'Fait' : 'À faire')) !== 'Fait' ? today() : '' } : task) }));
  const updateTaskStatus = (taskId, status) => setDb(d => ({ ...d, tasks: (d.tasks || []).map(task => task.id === taskId ? { ...task, status, done: status === 'Fait', completedAt: status === 'Fait' ? today() : '' } : task) }));
  const deleteTask = taskId => setDb(d => ({ ...d, tasks: (d.tasks || []).filter(task => task.id !== taskId) }));

  const linkCloudAccount = async () => {
    if (!supabase || !syncUserId) return Alert.alert('Synchronisation indisponible', 'Attends que la synchronisation Supabase soit active.');
    if (!authEmail.trim() || authPassword.length < 8) return Alert.alert('Informations manquantes', 'Saisis un e-mail valide et un mot de passe de 8 caractères minimum.');
    setAuthBusy(true);
    try {
      const { data, error } = await supabase.auth.updateUser({ email: authEmail.trim(), password: authPassword });
      if (error) throw error;
      setSyncUserId(data.user?.id || syncUserId);
      setSyncStatus('Compte associé — vérifie ton e-mail si Supabase le demande');
      Alert.alert('Compte associé', 'Ton espace actuel est lié à cet e-mail. Confirme l’adresse si tu reçois un message de Supabase, puis utilise le même e-mail et mot de passe sur tes autres appareils.');
    } catch (error) {
      Alert.alert('Association impossible', error?.message || 'Réessaie plus tard.');
    } finally { setAuthBusy(false); }
  };

  const signInCloudAccount = async () => {
    if (!supabase) return Alert.alert('Synchronisation indisponible', 'Supabase n’est pas configuré.');
    if (!authEmail.trim() || !authPassword) return Alert.alert('Informations manquantes', 'Saisis ton e-mail et ton mot de passe.');
    setAuthBusy(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email: authEmail.trim(), password: authPassword });
      if (error) throw error;
      if (!data.user?.id) throw new Error('Identifiant du compte introuvable.');
      const { data: cloudRow, error: readError } = await supabase.from('workspaces').select('payload').eq('id', data.user.id).maybeSingle();
      if (readError) throw readError;
      if (!cloudRow?.payload) throw new Error('Aucune sauvegarde cloud trouvée pour ce compte.');
      const cloudData = { ...EMPTY, ...cloudRow.payload };
      setDb(cloudData);
      await AsyncStorage.setItem(STORE, JSON.stringify(cloudData));
      setSyncUserId(data.user.id);
      setSyncStatus('Compte connecté — synchronisation cloud active');
      Alert.alert('Connexion réussie', 'La sauvegarde cloud de ce compte a été chargée sur cet appareil.');
    } catch (error) {
      Alert.alert('Connexion impossible', error?.message || 'Vérifie tes identifiants.');
    } finally { setAuthBusy(false); }
  };

  const setPF = (key, value) =>
    setProductForm(old => ({ ...old, [key]: value }));

  const setSF = (key, value) =>
    setSaleForm(old => ({ ...old, [key]: value }));

  const setBF = (key, value) =>
    setPurchaseForm(old => ({ ...old, [key]: value }));

 
  const monthlyData = useMemo(() => {
    const map = {};

    sales.forEach(s => {
      const key = (s.date || today()).slice(0, 7);
      if (!map[key]) map[key] = { ca: 0, benef: 0, achats: 0 };
      map[key].ca += val(s.qty) * val(s.price);
      map[key].benef += val(s.qty) * (val(s.price) - val(s.cost)) - val(s.fees);
    });

    purchases.forEach(p => {
      const key = (p.date || today()).slice(0, 7);
      if (!map[key]) map[key] = { ca: 0, benef: 0, achats: 0 };
      map[key].achats += val(p.total);
    });

    const now = new Date();
    const recordedMonths = [...sales, ...purchases]
      .map(item => String(item.date || today()).slice(0, 7))
      .filter(key => /^\d{4}-\d{2}$/.test(key))
      .sort();
    const firstMonth = recordedMonths[0] || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const [firstYear, firstMonthNumber] = firstMonth.split('-').map(Number);
    const start = new Date(firstYear, firstMonthNumber - 1, 1);
    const count = Math.max(1, (now.getFullYear() - start.getFullYear()) * 12 + now.getMonth() - start.getMonth() + 1);

    return Array.from({ length: count }, (_, i) => {
      const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

      return {
        key,
        label: d.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }),
        ca: map[key]?.ca || 0,
        benef: map[key]?.benef || 0,
        achats: map[key]?.achats || 0
      };
    });
  }, [sales, purchases]);

  const yearlyData = useMemo(() => {
    const map = {};

    sales.forEach(s => {
      const year = (s.date || today()).slice(0, 4);
      if (!map[year]) map[year] = { ca: 0, benef: 0, achats: 0 };
      map[year].ca += val(s.qty) * val(s.price);
      map[year].benef += val(s.qty) * (val(s.price) - val(s.cost)) - val(s.fees);
    });

    purchases.forEach(p => {
      const year = (p.date || today()).slice(0, 4);
      if (!map[year]) map[year] = { ca: 0, benef: 0, achats: 0 };
      map[year].achats += val(p.total);
    });

    const currentYear = new Date().getFullYear();
    const recordedYears = [...sales, ...purchases]
      .map(item => Number(String(item.date || today()).slice(0, 4)))
      .filter(year => Number.isFinite(year) && year > 1900)
      .sort((a, b) => a - b);
    const firstYear = recordedYears[0] || currentYear;

    return Array.from({ length: Math.max(1, currentYear - firstYear + 1) }, (_, i) => {
      const year = String(firstYear + i);

      return {
        key: year,
        label: year,
        ca: map[year]?.ca || 0,
        benef: map[year]?.benef || 0,
        achats: map[year]?.achats || 0
      };
    });
  }, [sales, purchases]);


  const chartData = period === 'Mensuel' ? monthlyData : yearlyData;

  // En mode Mensuel, les indicateurs détaillent le mois choisi.
  // Le graphique conserve tout l'historique mensuel ; en Annuel, les indicateurs couvrent toutes les années.
  const analysisNow = new Date();
  const analysisCurrentYear = String(analysisNow.getFullYear());
  const inAnalysisPeriod = date => {
    const value = String(date || '');
    if (period === 'Mensuel') {
      return /^\d{4}-\d{2}/.test(selectedAnalysisMonth) && value.slice(0, 7) === selectedAnalysisMonth;
    }
    const yearKey = value.slice(0, 4);
    return /^\d{4}$/.test(yearKey) && yearKey <= analysisCurrentYear;
  };
  const analysisSales = sales.filter(s => inAnalysisPeriod(s.date));
  const analysisPurchases = purchases.filter(p => inAnalysisPeriod(p.date));
  const analysisExpenses = expenses.filter(e => inAnalysisPeriod(e.date));
  const analysisRevenue = analysisSales.reduce((sum, item) => sum + val(item.qty) * val(item.price), 0);
  const analysisCogs = analysisSales.reduce((sum, item) => sum + val(item.qty) * val(item.cost), 0);
  const analysisSaleFees = analysisSales.reduce((sum, item) => sum + val(item.fees), 0);
  const analysisOtherExpenses = analysisExpenses.reduce((sum, item) => sum + val(item.amount), 0);
  const analysisPurchasesTotal = analysisPurchases.reduce((sum, item) => sum + val(item.total), 0);
  const analysisNetProfit = analysisRevenue - analysisCogs - analysisSaleFees - analysisOtherExpenses;
  const analysisPlatformStats = (() => {
    const grouped = {};
    analysisSales.forEach(item => {
      const name = item.platform || 'Vinted';
      if (!grouped[name]) grouped[name] = { name, revenue: 0, transactions: 0, units: 0, fees: 0, profit: 0 };
      grouped[name].revenue += val(item.qty) * val(item.price);
      grouped[name].transactions += 1;
      grouped[name].units += val(item.qty);
      grouped[name].fees += val(item.fees);
      grouped[name].profit += val(item.qty) * (val(item.price) - val(item.cost)) - val(item.fees);
    });
    return Object.values(grouped).sort((a, b) => b.revenue - a.revenue);
  })();

  const platformStats = useMemo(() => {
    const map = {};
    sales.forEach(s => {
      const name = s.platform || 'Vinted';
      if (!map[name]) {
        map[name] = {
          name,
          revenue: 0,
          transactions: 0,
          units: 0,
          fees: 0,
          profit: 0
        };
      }
      map[name].revenue += val(s.qty) * val(s.price);
      map[name].transactions += 1;
      map[name].units += val(s.qty);
      map[name].fees += val(s.fees);
      map[name].profit +=
        val(s.qty) * (val(s.price) - val(s.cost)) - val(s.fees);
    });
    return Object.values(map).sort((a, b) => b.revenue - a.revenue);
  }, [sales]);

  const filteredSales = sales.filter(s =>
    (salesPlatform === 'Toutes' || (s.platform || 'Vinted') === salesPlatform) &&
    (salesPeriod !== 'Par mois' || String(s.date || '').slice(0, 7) === selectedAnalysisMonth)
  );

const salesGroups = useMemo(() => {
  const groups = {};

  filteredSales.forEach(s => {
    const date = s.date || today();
    const month = Number(date.slice(5, 7));
    const year = date.slice(0, 4);

    const key = salesPeriod === 'Par mois'
      ? date.slice(0, 7)
      : year + '-' + (
          month >= 3 && month <= 8
            ? 'Printemps-été'
            : 'Automne-hiver'
        );

    if (!groups[key]) {
      groups[key] = {
        key,
        label: salesPeriod === 'Par mois'
          ? new Date(Number(year), month - 1, 1)
              .toLocaleDateString('fr-FR', {
                month: 'long',
                year: 'numeric'
              })
          : key.replace(year + '-', '') + ' ' + year,
        count: 0,
        revenue: 0,
        items: []
      };
    }

    groups[key].count += 1;
    groups[key].revenue += val(s.qty) * val(s.price);
    groups[key].items.push(s);
  });

  return Object.values(groups).sort((a, b) =>
    b.key.localeCompare(a.key)
  );
}, [filteredSales, salesPeriod]);

  const resetProductForm = () => {
    setEditingProductId(null);
    setProductForm({
      name: '',
      brand: '',
      category: 'Haut',
      size: 'M',
      color: 'Noir',
      ref: '',
      season: 'Automne-hiver',
      qty: '1',
      buy: '0',
      sell: '0',
      supplier: '',
      created: today(),
      purchasedAt: today(),
      condition: 'Bon état',
      minSell: '0',
      location: '',
      platform: 'Vinted',
      listingUrl: '',
    listingDescription: '',
      status: 'Acheté',
      photos: []
    });
  };

  const addProductPhoto = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({ type: ['image/jpeg', 'image/png', 'image/webp'], copyToCacheDirectory: true });
      if (picked.canceled || !picked.assets?.[0]?.uri) return;
      const asset = picked.assets[0];
      if (asset.size && asset.size > 8 * 1024 * 1024) return Alert.alert('Photo trop volumineuse', 'Choisis une image de 8 Mo maximum.');
      let photoUri = asset.uri;
      if (FileSystem.documentDirectory && FileSystem.copyAsync) {
        const extension = (asset.name || 'photo.jpg').split('.').pop().replace(/[^a-z0-9]/gi, '') || 'jpg';
        const destination = FileSystem.documentDirectory + 'resale-' + uid() + '.' + extension;
        await FileSystem.copyAsync({ from: asset.uri, to: destination });
        photoUri = destination;
      }
      setProductForm(old => ({ ...old, photos: [...(Array.isArray(old.photos) ? old.photos : []), photoUri] }));
    } catch (error) {
      Alert.alert('Photo indisponible', error?.message || 'Impossible d’ajouter cette photo.');
    }
  };

  const generateListingDraft = () => {
    const p = productForm;
    const title = [p.brand, p.name, p.size && 'Taille ' + p.size].filter(Boolean).join(' ');
    const details = [p.category, p.condition, p.color && 'Couleur ' + p.color, p.season].filter(Boolean);
    const draft = [title || 'Article à vendre', '', 'Article en ' + (p.condition || 'bon état') + '.', details.join(' · ') + '.', '', 'Envoi soigné et rapide. N’hésite pas à me contacter pour toute question.', '', '#secondevie #mode #secondevemain'].join('\n');
    setPF('listingDescription', draft);
  };

  const addProduct = () => {
    if (!productForm.name.trim() || val(productForm.qty) <= 0 ||
        val(productForm.buy) < 0 || val(productForm.sell) < 0) {
      return Alert.alert('Informations incorrectes',
        'Indique un nom, une quantité positive et des prix valides.');
    }

    const initialSellPrice = val(productForm.sell);
    const item = {
      id: uid(),
      ...productForm,
      qty: val(productForm.qty),
      buy: val(productForm.buy),
      sell: initialSellPrice,
      minSell: val(productForm.minSell),
      created: productForm.created || today(),
      purchasedAt: productForm.purchasedAt || today(),
      condition: productForm.condition || 'Bon état',
      location: productForm.location || '',
      platform: productForm.platform || 'Vinted',
      listingUrl: productForm.listingUrl || '',
      status: productForm.status || 'Acheté',
      photos: Array.isArray(productForm.photos) ? productForm.photos : [],
      priceHistory: initialSellPrice > 0 ? [{ price: initialSellPrice, date: today(), source: 'Prix initial' }] : []
    };

    setDb(d => ({ ...d, products: [item, ...d.products] }));
    resetProductForm();
    setTab('Stock');
    Alert.alert('Article ajouté', 'Le vêtement est enregistré.');
  };

  const startEditProduct = p => {
    setEditingProductId(p.id);
    setProductForm({
      name: p.name || '',
      brand: p.brand || '',
      category: p.category || 'Haut',
      size: p.size || 'M',
      color: p.color || 'Noir',
      ref: p.ref || '',
      season: p.season || 'Automne-hiver',
      qty: String(p.qty ?? 1),
      buy: String(p.buy ?? 0),
      sell: String(p.sell ?? 0),
      supplier: p.supplier || '',
      created: p.created || today(),
      purchasedAt: p.purchasedAt || p.created || today(),
      condition: p.condition || 'Bon état',
      minSell: String(p.minSell ?? 0),
      location: p.location || '',
      platform: p.platform || 'Vinted',
      listingUrl: p.listingUrl || '',
      listingDescription: p.listingDescription || '',
      status: p.status || (val(p.qty) > 0 ? 'Acheté' : 'Vendu'),
      photos: Array.isArray(p.photos) ? p.photos : []
    });
    setTab('Nouvel article');
  };

  const updateProduct = () => {
    if (!productForm.name.trim() || val(productForm.qty) < 0 ||
        val(productForm.buy) < 0 || val(productForm.sell) < 0) {
      return Alert.alert('Erreur', 'Vérifie les informations de l’article.');
    }

    setDb(d => ({
      ...d,
      products: d.products.map(p => p.id === editingProductId
        ? {
            ...p,
            ...productForm,
            qty: val(productForm.qty),
            buy: val(productForm.buy),
            sell: val(productForm.sell),
            minSell: val(productForm.minSell),
            priceHistory: val(productForm.sell) !== val(p.sell)
              ? [...(Array.isArray(p.priceHistory) ? p.priceHistory : []), { price: val(productForm.sell), date: today(), source: 'Modification manuelle' }].slice(-30)
              : (Array.isArray(p.priceHistory) ? p.priceHistory : [])
          }
        : p)
    }));

    resetProductForm();
    setTab('Stock');
    Alert.alert('Article modifié', 'Les changements ont été enregistrés.');
  };

  const deleteProduct = p => {
    if (purchases.some(item => item.productId === p.id)) {
      return Alert.alert('Suppression impossible',
        'Cet article est lié à un ou plusieurs achats. Conserve sa fiche et ajuste plutôt sa quantité à zéro.');
    }
    if (sales.some(s => s.productId === p.id)) {
      return Alert.alert('Suppression impossible',
        'Cet article est lié à une vente. Tu peux modifier sa quantité à zéro.');
    }
    Alert.alert('Supprimer cet article ?', p.name, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => setDb(d => ({
          ...d,
          products: d.products.filter(x => x.id !== p.id)
        }))
      }
    ]);
  };

  const addSale = () => {
    const p = products.find(x => x.id === saleForm.productId);
    const qty = val(saleForm.qty);
    const price = val(saleForm.price || p?.sell);
    const fees = val(saleForm.fees);
    const historical = !!saleForm.historical;

    if (!p || qty <= 0 || (!historical && qty > p.qty)) {
      return Alert.alert('Stock insuffisant',
        'Pour une vente actuelle, choisis un article disponible et une quantité valide.');
    }
    if (price <= 0 || fees < 0) {
      return Alert.alert('Erreur', 'Vérifie le prix et les frais.');
    }

    const sale = {
      id: uid(),
      date: saleForm.date || today(),
      listedAt: saleForm.listedAt || p.created || today(),
      productId: p.id,
      product: p.name,
      brand: p.brand,
      size: p.size,
      color: p.color,
      qty,
      price,
      cost: val(p.buy),
      fees,
      historical,
      platform: saleForm.platform || 'Vinted',
      customer: saleForm.customer || '',
      shippingStatus: saleForm.shippingStatus || 'À préparer',
      trackingNumber: saleForm.trackingNumber || ''
    };

    setDb(d => ({
      ...d,
      sales: [sale, ...d.sales],
      products: historical ? d.products : d.products.map(x =>
        x.id === p.id ? { ...x, qty: x.qty - qty, status: val(x.qty) - qty <= 0 ? 'Vendu' : x.status } : x
      )
    }));

    setSaleForm({
      productId: '',
      qty: '1',
      price: '',
      fees: '0',
      date: today(),
      listedAt: today(),
      platform: 'Vinted',
      customer: '',
      shippingStatus: 'À préparer',
      trackingNumber: '',
      historical: false
    });
    setTab('Ventes');
    Alert.alert('Vente enregistrée', historical ? 'Vente passée ajoutée à l’historique. Le stock n’a pas été modifié.' : 'Le stock a été actualisé.');
  };

  const startEditSale = sale => {
    setEditingSaleId(sale.id);
    setSaleForm({
      productId: sale.productId,
      qty: String(sale.qty),
      price: String(sale.price),
      fees: String(sale.fees || 0),
      date: sale.date || today(),
      listedAt: sale.listedAt || products.find(p => p.id === sale.productId)?.created || today(),
      platform: sale.platform || 'Vinted',
      customer: sale.customer || '',
      shippingStatus: sale.shippingStatus || 'À préparer',
      trackingNumber: sale.trackingNumber || '',
      historical: !!sale.historical
    });
    setTab('Nouvelle vente');
  };

  const cancelEditSale = () => {
    setEditingSaleId(null);
    setSaleForm({
      productId: '',
      qty: '1',
      price: '',
      fees: '0',
      date: today(),
      listedAt: today(),
      platform: 'Vinted',
      customer: '',
      historical: false
    });
    setTab('Ventes');
  };

  const updateSale = () => {
    const old = sales.find(s => s.id === editingSaleId);
    const p = products.find(x => x.id === saleForm.productId);
    const qty = val(saleForm.qty);
    const price = val(saleForm.price);
    const fees = val(saleForm.fees);
    const historical = !!saleForm.historical;

    if (!old || !p || qty <= 0 || (!historical && qty > val(p.qty) + (p.id === old.productId && !old.historical ? val(old.qty) : 0)) || price <= 0 || fees < 0) {
      return Alert.alert('Erreur', 'Vérifie les informations de la vente.');
    }

    const available = val(p.qty) +
      (p.id === old.productId ? val(old.qty) : 0);

    if (qty > available) {
      return Alert.alert('Stock insuffisant', 'Quantité trop élevée.');
    }

    const updated = {
      ...old,
      productId: p.id,
      product: p.name,
      brand: p.brand,
      size: p.size,
      color: p.color,
      qty,
      price,
      cost: val(p.buy),
      fees,
      historical,
      date: saleForm.date || today(),
      listedAt: saleForm.listedAt || old.listedAt || p.created || today(),
      platform: saleForm.platform,
      customer: saleForm.customer,
      shippingStatus: saleForm.shippingStatus || 'À préparer',
      trackingNumber: saleForm.trackingNumber || ''
    };

    setDb(d => ({
      ...d,
      sales: d.sales.map(s => s.id === old.id ? updated : s),
      products: d.products.map(item => {
        const restored = item.id === old.productId && !old.historical ? val(old.qty) : 0;
        const deducted = item.id === p.id && !historical ? qty : 0;
        if (!restored && !deducted) return item;
        const nextQty = Math.max(0, val(item.qty) + restored - deducted);
        return { ...item, qty: nextQty, status: nextQty <= 0 ? 'Vendu' : (item.status === 'Vendu' ? 'En stock' : item.status) };
      })
    }));

    setEditingSaleId(null);
    cancelEditSale();
    Alert.alert('Vente modifiée', 'Les données ont été actualisées.');
  };

  const deleteSale = sale => {
    Alert.alert('Supprimer cette vente ?', 'Le stock sera restauré.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => setDb(d => ({
          ...d,
          sales: d.sales.filter(s => s.id !== sale.id),
          products: d.products.map(p => {
            if (p.id !== sale.productId || sale.historical) return p;
            const nextQty = val(p.qty) + val(sale.qty);
            return { ...p, qty: nextQty, status: nextQty > 0 && p.status === 'Vendu' ? 'En stock' : p.status };
          })
        }))
      }
    ]);
  };

  const addPurchaseNewProduct = () => {
    if (!productForm.name.trim() || val(productForm.qty) <= 0 || val(productForm.buy) <= 0) {
      return Alert.alert('Informations incorrectes', 'Indique un nom, une quantité positive et un coût d’achat valide.');
    }
    const qty = val(productForm.qty);
    const cost = val(productForm.buy);
    const product = {
      id: uid(), ...productForm, qty, buy: cost,
      sell: val(productForm.sell), created: productForm.created || today()
    };
    const purchase = {
      id: uid(), date: purchaseForm.date || today(), productId: product.id,
      product: product.name, brand: product.brand, size: product.size,
      color: product.color, qty, cost,
      supplier: product.supplier || '', total: qty * cost, unitCost: cost
    };
    setDb(d => ({ ...d, products: [product, ...d.products], purchases: [purchase, ...d.purchases] }));
    resetProductForm();
    setPurchaseForm({ productId: '', qty: '1', cost: '', supplier: '', date: today() });
    setPurchaseMode('choice');
    setTab('Achats');
    Alert.alert('Achat enregistré', 'Le nouvel article a été créé et ajouté au stock.');
  };

  const addBulkPurchase = () => {
    const validLines = bulkPurchaseLines.filter(line => line.name.trim() && val(line.qty) > 0 && val(line.cost) > 0);
    if (!validLines.length) {
      return Alert.alert('Achat groupé incomplet', 'Ajoute au moins un article avec un nom, une quantité et un coût unitaire valides.');
    }
    const transactionId = uid();
    const newProducts = validLines.map(line => ({
      id: uid(),
      name: line.name.trim(),
      brand: line.brand.trim(),
      category: line.category || 'Vêtement',
      size: line.size || '',
      color: '',
      ref: '',
      season: '',
      qty: val(line.qty),
      buy: val(line.cost),
      sell: val(line.sell),
      minSell: 0,
      supplier: line.supplier.trim(),
      created: purchaseForm.date || today(),
      purchasedAt: purchaseForm.date || today(),
      condition: 'À vérifier',
      location: '',
      platform: 'Vinted',
      listingUrl: '',
    listingDescription: '',
      status: 'Acheté',
      photos: []
    }));
    const newPurchases = newProducts.map((product, index) => ({
      id: uid(),
      transactionId,
      date: purchaseForm.date || today(),
      productId: product.id,
      product: product.name,
      brand: product.brand,
      size: product.size,
      color: '',
      qty: product.qty,
      cost: product.buy,
      unitCost: product.buy,
      supplier: product.supplier,
      total: product.qty * product.buy
    }));
    setDb(d => ({
      ...d,
      products: [...newProducts, ...d.products],
      purchases: [...newPurchases, ...d.purchases]
    }));
    setBulkPurchaseLines([emptyBulkLine()]);
    setPurchaseForm({ productId: '', qty: '1', cost: '', supplier: '', date: today() });
    setPurchaseMode('choice');
    setTab('Achats');
    Alert.alert('Achat groupé enregistré', newProducts.length + ' article(s) créé(s) automatiquement dans le stock.');
  };

  const addPurchase = () => {
    const p = products.find(x => x.id === purchaseForm.productId);
    const qty = val(purchaseForm.qty);
    const cost = val(purchaseForm.cost || p?.buy);

    if (!p || qty <= 0 || cost <= 0) {
      return Alert.alert('Erreur', 'Vérifie l’article, la quantité et le coût.');
    }

    const item = {
      id: uid(),
      date: purchaseForm.date || today(),
      productId: p.id,
      product: p.name,
      brand: p.brand,
      size: p.size,
      color: p.color,
      qty,
      cost,
      supplier: purchaseForm.supplier || p.supplier || '',
      total: qty * cost
    };

    setDb(d => ({
      ...d,
      purchases: [item, ...d.purchases],
      products: d.products.map(x =>
        x.id === p.id
          ? { ...x, qty: val(x.qty) + qty, buy: ((val(x.qty) * val(x.buy)) + (qty * cost)) / Math.max(1, val(x.qty) + qty), status: x.status === 'Vendu' ? 'Acheté' : x.status }
          : x
      )
    }));

    setPurchaseForm({ productId: '', qty: '1', cost: '', supplier: '', date: today() });
    setTab('Achats');
    Alert.alert('Achat enregistré', 'Le stock a été augmenté.');
  };

  const addExpense = () => {
    if (!expenseForm.label.trim() || val(expenseForm.amount) <= 0) {
      return Alert.alert('Erreur', 'Renseigne un libellé et un montant.');
    }
    setDb(d => ({
      ...d,
      expenses: [{
        id: uid(),
        date: expenseForm.date || today(),
        label: expenseForm.label,
        amount: val(expenseForm.amount)
      }, ...d.expenses]
    }));
    setExpenseForm({ label: '', amount: '0', date: today() });
  };

  const addDirectoryEntry = () => {
    if (!directoryForm.name.trim()) {
      return Alert.alert('Erreur', 'Indique un nom.');
    }
    const key = directoryForm.type === 'Fournisseur' ? 'suppliers' : 'customers';
    if (editingDirectoryId) {
      setDb(d => {
        const previousKey = editingDirectoryKey || key;
        const previous = (d[previousKey] || []).find(x => x.id === editingDirectoryId);
        const updated = { ...previous, ...directoryForm };
        if (previousKey === key) return { ...d, [key]: (d[key] || []).map(x => x.id === editingDirectoryId ? updated : x) };
        return { ...d, [previousKey]: (d[previousKey] || []).filter(x => x.id !== editingDirectoryId), [key]: [updated, ...(d[key] || [])] };
      });
      setEditingDirectoryId(null);
      setEditingDirectoryKey(null);
    } else {
      const item = { id: uid(), ...directoryForm };
      setDb(d => ({ ...d, [key]: [item, ...(d[key] || [])] }));
    }
    setDirectoryForm({
      name: '',
      type: directoryForm.type,
      phone: '',
      email: '',
      notes: ''
    });
    setEditingDirectoryId(null);
    setEditingDirectoryKey(null);
    Alert.alert('Contact enregistré', 'Les informations ont été sauvegardées.');
  };

  const startEditPurchase = item => {
    setEditingPurchaseId(item.id);
    setPurchaseForm({ productId: item.productId, qty: String(item.qty), cost: String(item.cost), supplier: item.supplier || '', date: item.date || today() });
    setPurchaseMode('restock'); setTab('Nouvel achat');
  };
  const updatePurchase = () => {
    const old = purchases.find(x => x.id === editingPurchaseId);
    const product = products.find(x => x.id === purchaseForm.productId);
    const qty = val(purchaseForm.qty), cost = val(purchaseForm.cost);
    if (!old || !product || qty <= 0 || cost < 0 || !purchaseForm.date) return Alert.alert('Erreur', 'Vérifie les informations de l’achat.');
    const delta = qty - val(old.qty);
    if (product.id === old.productId && val(product.qty) + delta < 0) return Alert.alert('Stock insuffisant', 'Cette correction ferait passer le stock en négatif.');
    if (product.id !== old.productId) {
      const previousProduct = products.find(x => x.id === old.productId);
      if (previousProduct && val(previousProduct.qty) < val(old.qty)) return Alert.alert('Modification impossible', 'Une partie de cet achat a déjà été vendue. Le changement d’article pourrait fausser le stock.');
    }
    const updated = { ...old, productId: product.id, product: product.name, brand: product.brand, size: product.size, color: product.color, qty, cost, date: purchaseForm.date, supplier: purchaseForm.supplier, total: qty * cost };
    setDb(d => ({ ...d, purchases: d.purchases.map(x => x.id === old.id ? updated : x), products: d.products.map(x => x.id === old.productId && x.id === product.id ? { ...x, qty: val(x.qty) + delta, buy: cost } : x.id === old.productId ? { ...x, qty: val(x.qty) - val(old.qty) } : x.id === product.id ? { ...x, qty: val(x.qty) + qty, buy: cost } : x) }));
    setEditingPurchaseId(null); setPurchaseForm({ productId: '', qty: '1', cost: '', supplier: '', date: today() }); setPurchaseMode('choice'); setTab('Achats');
  };
  const deletePurchase = item => Alert.alert('Supprimer cet achat ?', 'Le stock sera ajusté si la quantité est encore disponible.', [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Supprimer', style: 'destructive', onPress: () => {
      const product = products.find(x => x.id === item.productId);
      if (product && val(product.qty) < val(item.qty)) return Alert.alert('Suppression impossible', 'Une partie du stock a déjà été vendue. Modifie plutôt cet achat.');
      setDb(d => ({ ...d, purchases: d.purchases.filter(x => x.id !== item.id), products: d.products.map(x => x.id === item.productId ? { ...x, qty: val(x.qty) - val(item.qty) } : x) }));
    }}
  ]);
  const startEditExpense = item => { setEditingExpenseId(item.id); setExpenseForm({ label: item.label || '', amount: String(item.amount ?? 0), date: item.date || today() }); };
  const saveExpense = () => {
    if (!expenseForm.label.trim() || val(expenseForm.amount) <= 0 || !expenseForm.date) return Alert.alert('Erreur', 'Vérifie le libellé, le montant et la date.');
    if (editingExpenseId) { setDb(d => ({ ...d, expenses: d.expenses.map(x => x.id === editingExpenseId ? { ...x, label: expenseForm.label, amount: val(expenseForm.amount), date: expenseForm.date } : x) })); setEditingExpenseId(null); }
    else addExpense();
    setExpenseForm({ label: '', amount: '0', date: today() });
  };
  const deleteExpense = item => Alert.alert('Supprimer cette dépense ?', item.label, [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Supprimer', style: 'destructive', onPress: () => setDb(d => ({ ...d, expenses: d.expenses.filter(x => x.id !== item.id) })) }
  ]);
  const startEditDirectoryEntry = (item, type) => { setEditingDirectoryId(item.id); setEditingDirectoryKey(type === 'Fournisseur' ? 'suppliers' : 'customers'); setDirectoryForm({ name: item.name || '', type, phone: item.phone || '', email: item.email || '', notes: item.notes || '' }); };

  const deleteDirectoryEntry = (item, key) => {
    Alert.alert('Supprimer ce contact ?', item.name, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => setDb(d => ({
          ...d,
          [key]: d[key].filter(x => x.id !== item.id)
        }))
      }
    ]);
  };

  const exportFile = async (name, content) => {
    try {
      const uri = FileSystem.cacheDirectory + name;
      await FileSystem.writeAsStringAsync(uri, content, {
        encoding: FileSystem.EncodingType.UTF8
      });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri);
      } else {
        Alert.alert('Export', 'Fichier créé dans le cache de l’application.');
      }
    } catch (e) {
      Alert.alert('Export impossible', String(e));
    }
  };

  const exportJSON = () =>
    exportFile('gestion-pro-sauvegarde.json', JSON.stringify(db, null, 2));

  const exportCSV = type => {
    const rows = type === 'ventes' ? sales : purchases;
    const keys = type === 'ventes'
      ? ['date', 'product', 'brand', 'size', 'color', 'qty', 'price', 'cost', 'fees', 'platform', 'customer']
      : ['date', 'product', 'brand', 'size', 'color', 'qty', 'cost', 'supplier'];

    const headers = keys.map(csv).join(';');
    const body = rows.map(r => keys.map(k => csv(r[k])).join(';'));
    exportFile(`${type}.csv`, [headers, ...body].join('\n'));
  };

  const importJSON = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json'],
        copyToCacheDirectory: true
      });
      if (result.canceled) return;

      const parsed = JSON.parse(
        await FileSystem.readAsStringAsync(result.assets[0].uri)
      );

      if (!Array.isArray(parsed.products) ||
          !Array.isArray(parsed.sales) ||
          !Array.isArray(parsed.purchases)) {
        throw new Error('Fichier de sauvegarde non reconnu.');
      }

      Alert.alert('Restaurer la sauvegarde ?', 
        'Les données actuelles seront remplacées.', [
          { text: 'Annuler', style: 'cancel' },
          {
            text: 'Restaurer',
            onPress: () => setDb({ ...EMPTY, ...parsed })
          }
        ]);
    } catch (e) {
      Alert.alert('Import impossible', e.message || String(e));
    }
  };

  // Chaque APK expose uniquement son espace métier principal.
  const nav = APP_VARIANT === 'bot'
    ? [['Bot', '◉']]
    : [['Accueil', '⌂'], ['Stock', '📦'], ['Achats', '🧺'], ['Ventes', '🛒'], ['Plus', '•••']];

  if (!loaded) {
    return (
      <SafeAreaView style={styles.root}>
        <Text style={styles.loading}>{APP_TITLE}</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={BG} />

      

      <Animated.View style={{ flex: 1, opacity: pageOpacity, transform: [{ translateY: pageOffset }] }}>
      <ScrollView
        contentContainerStyle={[styles.content, ['Ventes', 'Achats', 'Contacts', 'Analyse', 'Stock'].includes(tab) && styles.spacedTabContent]}
        showsVerticalScrollIndicator={false}
      >
        
{tab === 'Plus' && <>
  <PageHeader type="Analyse" title="Plus" />
  <Text style={styles.rowDetail}>Retrouve ici les outils complémentaires de Resale Studio, rangés par usage.</Text>

  <Panel title="PILOTAGE DE L’ACTIVITÉ">
    <Row title="Historique des conseils" detail={(db.coachHistory || []).length + ' conseil(s) terminés et archivés'} onPress={() => setTab('Historique conseils')} />
    <Row title="Analyse & statistiques" detail="Chiffre d’affaires, bénéfices, marges et évolution" onPress={() => setTab('Analyse')} />
    <Row title="Notifications & tâches" detail="Alertes de stock, articles à publier et rappels" onPress={() => setTab('Notifications')} />
  </Panel>

  <Panel title="GESTION & OUTILS">
    <Row title="Contacts" detail="Fournisseurs, clients et historique" onPress={() => setTab('Contacts')} />
    <Row title="Paramètres" detail="Synchronisation cloud, sauvegarde et rappels" onPress={() => setTab('Paramètres')} />
  </Panel>
  <Panel title="RESALE BOT PRO">
    <Row title="Annonces Discord" detail="Consulter les opportunités reçues par Resale Bot Pro depuis Supabase." onPress={() => setTab('Bot')} />
  </Panel>
</>}


{tab === 'Historique conseils' && <>
  <PageHeader type="Analyse" title="Historique des conseils" />
  <Text style={styles.rowDetail}>Tous les conseils cochés comme réalisés sont conservés ici. Les conseils actifs non terminés sont renouvelés chaque semaine.</Text>
  <Panel title={"CONSEILS TERMINÉS · " + (db.coachHistory || []).length}>
    {(db.coachHistory || []).length ? (db.coachHistory || []).map((item, index) => (
      <View key={item.id || index} style={{ paddingVertical: 10, borderBottomWidth: index === db.coachHistory.length - 1 ? 0 : 1, borderColor: '#49391F' }}>
        <Text style={{ color: GREEN, fontSize: 9, fontWeight: '900' }}>✓ {item.category || 'BUSINESS'} · {item.completedAt ? new Date(item.completedAt).toLocaleDateString('fr-FR') : 'Terminé'}</Text>
        <Text style={{ color: '#F5F0E7', fontSize: 12, fontWeight: '900', marginTop: 4 }}>{item.title}</Text>
        <Text style={{ color: '#B9AD98', fontSize: 10, lineHeight: 16, marginTop: 4 }}>{item.detail}</Text>
      </View>
    )) : <Text style={styles.empty}>Aucun conseil terminé pour le moment. Coche un conseil sur l’accueil pour le retrouver ici.</Text>}
  </Panel>
  {(db.coachHistory || []).length > 0 && <Button title="Supprimer tout l’historique" secondary onPress={() => Alert.alert('Supprimer l’historique ?', 'Tous les conseils terminés seront définitivement supprimés.', [
    { text: 'Annuler', style: 'cancel' },
    { text: 'Tout supprimer', style: 'destructive', onPress: () => setDb(d => ({ ...d, coachHistory: [] })) }
  ])} />}
  <Button title="Retour à l’accueil" secondary onPress={() => setTab('Accueil')} />
</>}

{tab === 'Notifications' && <>
  <PageHeader type="Analyse" title="Notifications" />
  <Panel title="ALERTES DE STOCK">
    {(db.products || []).filter(p => val(p.qty) <= 1).length
      ? (db.products || []).filter(p => val(p.qty) <= 1).map(p => (
        <View key={p.id} style={styles.itemCard}>
          <Row title={p.name || 'Article sans nom'} detail={val(p.qty) === 0 ? 'Rupture de stock' : 'Dernier article en stock'} amount={val(p.qty) + ' en stock'} color={val(p.qty) === 0 ? RED : GOLD} />
          <TouchableOpacity onPress={() => setTab('Stock')}><Text style={styles.actionText}>Voir le stock ›</Text></TouchableOpacity>
        </View>
      ))
      : <Text style={styles.empty}>Aucune alerte de stock pour le moment.</Text>}
  </Panel>
  <Panel title="RAPPELS DE PRÉPARATION ET DE PUBLICATION">
    {toPublishProducts.length ? toPublishProducts.map(p => <View key={p.id} style={styles.itemCard}><Row title={p.name || 'Article sans nom'} detail={`${p.status || 'Acheté'} · acheté le ${p.purchasedAt || p.created || 'date inconnue'}`} amount={val(p.qty) + ' en stock'} /><TouchableOpacity onPress={() => startEditProduct(p)}><Text style={styles.actionText}>Mettre à jour la fiche ›</Text></TouchableOpacity></View>) : <Text style={styles.empty}>Aucun article en attente de publication.</Text>}
    {dormantProducts.length ? dormantProducts.map(p => <View key={'dormant-'+p.id} style={styles.itemCard}><Row title={p.name || 'Article sans nom'} detail="Stock dormant · 30 jours ou plus" amount={euro(val(p.qty) * val(p.buy))} color={RED} /><TouchableOpacity onPress={() => startEditProduct(p)}><Text style={styles.actionText}>Réviser le prix / statut ›</Text></TouchableOpacity></View>) : <Text style={styles.empty}>Aucun stock dormant détecté.</Text>}
  </Panel>
  <Panel title="MES TÂCHES">
    <Field label="Nouvelle tâche" value={taskForm.title} onChange={v => setTaskForm(x => ({ ...x, title: v }))} placeholder="Ex. Photographier les polaires" />
    <Field label="Échéance (AAAA-MM-JJ)" value={taskForm.dueDate} onChange={v => setTaskForm(x => ({ ...x, dueDate: v }))} placeholder="AAAA-MM-JJ" />
    <Segments value={taskForm.priority} options={['Basse', 'Normale', 'Haute', 'Urgente']} onChange={v => setTaskForm(x => ({ ...x, priority: v }))} />
    <Button title="＋ Ajouter la tâche" onPress={addTask} />
    {tasks.length ? tasks.slice().sort((a,b) => { const st = x => ({ 'À faire': 0, 'En cours': 1, 'Fait': 2 }[x.status || (x.done ? 'Fait' : 'À faire')] ?? 0); const pr = x => ({ Urgente: 0, Haute: 1, Normale: 2, Basse: 3 }[x.priority || 'Normale'] ?? 2); return st(a)-st(b) || pr(a)-pr(b) || String(a.dueDate || '').localeCompare(String(b.dueDate || '')); }).map(task => <View key={task.id} style={styles.itemCard}><Row title={task.title} detail={`${task.status || (task.done ? 'Fait' : (task.dueDate < today() ? 'En retard' : 'À faire'))} · ${task.dueDate || 'Sans échéance'} · priorité ${task.priority || 'Normale'}`} color={task.done ? GREEN : task.dueDate < today() ? RED : GOLD} /><View style={styles.inlineButtons}>{['À faire', 'En cours', 'Fait'].map(value => <TouchableOpacity key={value} onPress={() => updateTaskStatus(task.id, value)}><Text style={[styles.actionText, { color: (task.status || (task.done ? 'Fait' : 'À faire')) === value ? GREEN : GOLD }]}>{value === 'Fait' ? '✓ ' : ''}{value}</Text></TouchableOpacity>)}<TouchableOpacity onPress={() => deleteTask(task.id)}><Text style={styles.deleteText}>Supprimer</Text></TouchableOpacity></View></View>) : <Text style={styles.empty}>Ajoute tes tâches quotidiennes pour organiser ton activité.</Text>}
  </Panel>
  <Panel title="ACTIVITÉ RÉCENTE">
    {(db.sales || []).length
      ? (db.sales || []).slice(0, 5).map(s => {
        const product = (db.products || []).find(p => p.id === s.productId);
        return <Row key={s.id} title={product?.name || 'Vente enregistrée'} detail={'Vente du ' + (s.date || 'date inconnue')} amount={euro(s.price)} color={GREEN} />;
      })
      : <Text style={styles.empty}>Les nouvelles ventes apparaîtront ici automatiquement.</Text>}
  </Panel>
</>}

{tab === 'Paramètres' && <>
  <PageHeader type="Analyse" title="Paramètres" />
  <Panel title="SYNCHRONISATION ENTRE APPAREILS">
    <Text style={styles.rowDetail}>{syncStatus}</Text>
    <Field label="Adresse e-mail du compte" value={authEmail} onChange={setAuthEmail} placeholder="adresse@email.com" />
    <Field label="Mot de passe (8 caractères minimum)" value={authPassword} onChange={setAuthPassword} placeholder="Mot de passe" secureTextEntry />
    <Button title={authBusy ? 'Connexion…' : 'Lier cet espace à mon e-mail'} onPress={linkCloudAccount} />
    <Button title={authBusy ? 'Connexion…' : 'Connecter un autre appareil'} secondary onPress={signInCloudAccount} />
    <Text style={styles.hint}>Sur ton appareil principal, lie d’abord l’espace actuel à un e-mail et confirme-le si demandé. Sur un autre appareil, utilise ensuite le même e-mail et mot de passe pour charger la sauvegarde cloud.</Text>
  </Panel>
  <Panel title="GESTION DES DONNÉES">
    <Text style={styles.rowDetail}>Une copie locale reste enregistrée sur cet appareil.</Text>
    <Button title="Exporter la sauvegarde complète" onPress={exportJSON} />
    <Button title="Importer une sauvegarde JSON" secondary onPress={importJSON} />
  </Panel>
  <Panel title="INFORMATIONS DE L’APPLICATION">
    <Row title="Application" detail="Gestion Pro Vêtements" />
    <Row title="Version des données" detail="Stockage local v4" />
    <Row title="Synchronisation Vinted" detail="Non activée" />
  </Panel>
  <Panel title="RAPPELS">
    <Text style={styles.rowDetail}>Les alertes de stock sont calculées automatiquement à partir des quantités enregistrées. Une alerte apparaît lorsqu’un article arrive à 1 exemplaire ou moins.</Text>
    <Button title="Consulter les notifications" secondary onPress={() => setTab('Notifications')} />
  </Panel>
</>}

{tab === 'Bot' && <>
  <View style={styles.botScreen}>
    <View style={styles.botTopline}>
      <View>
        <Text style={styles.botEyebrow}>RESALE INTELLIGENCE ENGINE</Text>
        <Text style={styles.botMainTitle}>Bot Pro</Text>
        <Text style={styles.botSubline}>Détection · Analyse · Décision</Text>
      </View>
      <View style={styles.botLivePill}><View style={styles.botLiveDot}/><Text style={styles.botLiveText}>FLUX ACTIF</Text></View>
    </View>

    <View style={styles.botHeroCard}>
      <View style={styles.botHeroGlow}/>
      <Text style={styles.botHeroKicker}>CENTRE D’OPPORTUNITÉS</Text>
      <Text style={styles.botHeroTitle}>Les bonnes affaires,{"\n"}au bon moment.</Text>
      <Text style={styles.botHeroCopy}>Toutes marques · Toutes catégories · Décision d’achat manuelle</Text>
      <View style={styles.botHeroStats}>
        <View style={styles.botHeroStat}><Text style={styles.botHeroNumber}>{opportunities.length}</Text><Text style={styles.botHeroLabel}>DÉTECTÉES</Text></View>
        <View style={styles.botHeroDivider}/>
        <View style={styles.botHeroStat}><Text style={styles.botHeroNumber}>{opportunities.filter(x => Number(x.score || 0) >= 75).length}</Text><Text style={styles.botHeroLabel}>SCORE ÉLEVÉ</Text></View>
        <TouchableOpacity onPressIn={() => {}} onPress={() => setOpportunitiesReload(value => value + 1)} activeOpacity={0.72} style={styles.botRefresh}>
          <Text style={styles.botRefreshIcon}>↻</Text><Text style={styles.botRefreshText}>Actualiser</Text>
        </TouchableOpacity>
      </View>
    </View>

    <View style={styles.botSectionHeading}>
      <View><Text style={styles.botSectionTitle}>Opportunités</Text><Text style={styles.botSectionHint}>Classées par potentiel estimé</Text></View>
      <View style={styles.botCountPill}><Text style={styles.botCountText}>{opportunities.length} résultats</Text></View>
    </View>
    <TextInput value={opportunitySearch} onChangeText={setOpportunitySearch} placeholder="⌕  Rechercher un article ou une marque" placeholderTextColor="#777F8B" style={styles.botSearch}/>
    <View style={styles.botFilters}>
      {['Toutes', 'Score élevé', 'À vérifier'].map(option => <TouchableOpacity key={option} onPressIn={() => {}} onPress={() => setOpportunityFilter(option)} activeOpacity={0.7} style={[styles.botFilter, opportunityFilter === option && styles.botFilterActive]}><Text style={[styles.botFilterText, opportunityFilter === option && styles.botFilterTextActive]}>{option}</Text></TouchableOpacity>)}
    </View>
    <Text style={styles.botFeedStatus}>{opportunitiesStatus}</Text>

    {opportunities.filter(item => {
      const q = opportunitySearch.trim().toLowerCase();
      const matchesSearch = !q || String(item.title || '').toLowerCase().includes(q) || String(item.platform || '').toLowerCase().includes(q);
      const score = Number(item.score || 0);
      const matchesFilter = opportunityFilter === 'Toutes' || (opportunityFilter === 'Score élevé' ? score >= 75 : score < 75);
      return matchesSearch && matchesFilter;
    }).map((item, index) => (
      <View key={item.id} style={styles.botOpportunityCard}>
        <View style={styles.botCardTop}>
          <Text style={styles.botCardIndex}>OPPORTUNITÉ {String(index + 1).padStart(2,'0')}</Text>
          <View style={[styles.botScorePill, Number(item.score || 0) >= 75 ? styles.botScoreGood : styles.botScoreReview]}><Text style={styles.botScoreText}>{Number(item.score || 0)}/100</Text></View>
        </View>
        {!!item.image_url && <Image source={{ uri: item.image_url }} style={styles.botListingImage} resizeMode="cover" />}
        <Text style={styles.botListingTitle}>{item.title}</Text>
        <Text style={styles.botListingMeta}>{item.platform || 'Plateforme non précisée'}  ·  {item.created_at ? new Date(item.created_at).toLocaleDateString('fr-FR') : 'Date inconnue'}</Text>
        <View style={styles.botMetricsGrid}>
          <View style={styles.botMetric}><Text style={styles.botMetricLabel}>ACHAT</Text><Text style={styles.botMetricValue}>{euro(item.purchase_price)}</Text></View>
          <View style={styles.botMetric}><Text style={styles.botMetricLabel}>REVENTE ESTIMÉE</Text><Text style={styles.botMetricValue}>{euro(item.resale_estimate)}</Text></View>
          <View style={styles.botMetric}><Text style={styles.botMetricLabel}>BÉNÉFICE ESTIMÉ</Text><Text style={[styles.botMetricValue, {color:'#67D6A0'}]}>{euro(item.profit)}</Text></View>
          <View style={styles.botMetric}><Text style={styles.botMetricLabel}>MARGE</Text><Text style={styles.botMetricValue}>{Number(item.margin || 0).toFixed(1)} %</Text></View>
        </View>
        <View style={styles.botRecommendation}><Text style={styles.botRecommendationLabel}>ANALYSE DU MOTEUR</Text><Text style={styles.botRecommendationText}>{item.recommendation || 'À analyser'}</Text></View>
        {!!item.listing_url && <TouchableOpacity onPress={() => Linking.openURL(item.listing_url).catch(() => Alert.alert('Lien indisponible', 'Impossible d’ouvrir cette annonce.'))} onPressIn={() => {}} activeOpacity={0.76} style={styles.botPrimaryAction}><Text style={styles.botPrimaryActionText}>Voir l’annonce originale  ↗</Text></TouchableOpacity>}
      </View>
    ))}
    {!opportunities.length && <View style={styles.botEmpty}><Text style={styles.botEmptyIcon}>⌕</Text><Text style={styles.botEmptyTitle}>En attente de nouvelles annonces</Text><Text style={styles.botEmptyCopy}>Les annonces reçues par le moteur Discord apparaîtront ici. Aucune opportunité ne sera ajoutée automatiquement au stock.</Text></View>}

    <View style={styles.botSectionHeading}><View><Text style={styles.botSectionTitle}>Moteur Discord</Text><Text style={styles.botSectionHint}>Commandes de contrôle</Text></View></View>
    <View style={styles.botCommandsCard}>
      <View style={styles.botCommandRow}><Text style={styles.botCommandCode}>/scanner</Text><Text style={styles.botCommandDescription}>Lance la détection des opportunités.</Text></View>
      <View style={styles.botCommandRow}><Text style={styles.botCommandCode}>/ping</Text><Text style={styles.botCommandDescription}>Vérifie que le bot répond.</Text></View>
      <View style={styles.botCommandRow}><Text style={styles.botCommandCode}>/diagnostic</Text><Text style={styles.botCommandDescription}>Contrôle les connexions et la réception.</Text></View>
    </View>
    <Text style={styles.botSafetyNote}>ACHAT SOUS CONTRÔLE · La sélection reste manuelle. Le stock, les achats et les ventes sont gérés séparément dans Resale Studio.</Text>
  </View>
</>}

{tab === 'Accueil' && <>
  <View style={styles.referenceHero}>
    <Svg width="100%" height="170" viewBox="0 0 360 170" style={{position:'absolute',top:0,left:0}}>
      <Defs>
        <SvgGradient id="referenceGold" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor="#8B5B12" stopOpacity="0"/><Stop offset="0.35" stopColor="#D99A28" stopOpacity="0.72"/><Stop offset="0.58" stopColor="#FFF0B4" stopOpacity="1"/><Stop offset="0.82" stopColor="#D99A28" stopOpacity="0.75"/><Stop offset="1" stopColor="#8B5B12" stopOpacity="0"/></SvgGradient>
        <SvgGradient id="referenceGreen" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#1DCB75" stopOpacity="0"/><Stop offset="0.5" stopColor="#1DCB75" stopOpacity="0.42"/><Stop offset="1" stopColor="#1DCB75" stopOpacity="0"/></SvgGradient>
      </Defs>
      <Path d="M-25 88 C40 12 95 10 150 56 S255 150 385 55" stroke="url(#referenceGold)" strokeWidth="23" opacity="0.18" fill="none"/>
      <Path d="M-25 88 C40 12 95 10 150 56 S255 150 385 55" stroke="url(#referenceGold)" strokeWidth="5" fill="none"/>
      <Path d="M-15 105 C45 32 102 30 157 74 S270 158 380 78" stroke="url(#referenceGold)" strokeWidth="1.5" fill="none" opacity="0.85"/>
      <Path d="M250 0 C270 50 292 90 325 145" stroke="url(#referenceGreen)" strokeWidth="24" fill="none" opacity="0.65"/>
    </Svg>
    <View style={styles.referenceHeroTop}>
      <Svg width="82" height="70" viewBox="0 0 112 82"><Path d="M56 18 C45 3 55 -2 62 5 C69 12 60 18 56 24 L13 55 Q8 60 16 63 L96 63 Q104 60 98 55 Z" stroke="#F6C943" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round"/><Path d="M16 63 Q56 78 96 63" stroke="#D99D22" strokeWidth="2" fill="none" opacity="0.8"/></Svg>
      <View style={{flex:1,marginLeft:10}}><Text style={styles.referenceHeroTitle}>Gestion Pro</Text><Text style={styles.referenceHeroSubtitle}>Achat • Revente</Text></View>
      <TouchableOpacity onPress={()=>setTab('Paramètres')} activeOpacity={0.8} style={styles.referenceSettings}><Text style={{color:'#F6C943',fontSize:25,fontWeight:'700'}}>⚙</Text></TouchableOpacity>
    </View>
    <View style={styles.referenceTaglineRow}><View style={styles.referenceTaglineLine}/><Text style={styles.referenceTagline}>GÉREZ • VENDEZ • BOOSTEZ</Text><View style={styles.referenceTaglineLine}/></View>
  </View>

  <View style={styles.referenceStats}>
    <LinearGradient colors={['#0A321E','#104A2D','#061A11']} style={[styles.referenceStat,{borderColor:'#12B96B'}]}>
      <Svg width="48" height="48" viewBox="0 0 48 48"><Path d="M5 38V28h7v10M18 38V20h7v18M31 38V12h7v26M5 20l12-9 8 4L42 3" stroke="#F4CF61" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round"/><Path d="M34 3h8v8" stroke="#43D58A" strokeWidth="3" fill="none"/></Svg>
      <Text style={styles.referenceStatLabel}>CA</Text><Text numberOfLines={1} adjustsFontSizeToFit style={styles.referenceStatValue}>{euro(revenue)}</Text><Text style={styles.referenceStatBadge}>↗ Activité</Text>
    </LinearGradient>
    <LinearGradient colors={['#3A2A0D','#72501B','#211607']} style={styles.referenceStat}>
      <Svg width="48" height="48" viewBox="0 0 48 48"><Path d="M4 7h6l5 25h23l6-18H12" stroke="#F4CF61" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round"/><Circle cx="18" cy="39" r="3.5" fill="#F4CF61"/><Circle cx="36" cy="39" r="3.5" fill="#F4CF61"/></Svg>
      <Text style={styles.referenceStatLabel}>Ventes</Text><Text numberOfLines={1} adjustsFontSizeToFit style={styles.referenceStatValue}>{dashboardSales.reduce((sum,sale)=>sum+val(sale.qty),0)}</Text><Text style={styles.referenceStatBadge}>↗ Transactions</Text>
    </LinearGradient>
    <LinearGradient colors={['#3A2A0D','#72501B','#211607']} style={styles.referenceStat}>
      <Svg width="48" height="48" viewBox="0 0 48 48"><Path d="M15 7h18v8c0 10-4 15-9 15s-9-5-9-15V7Z" stroke="#F4CF61" strokeWidth="3.2" fill="none"/><Path d="M15 12H7v5c0 6 4 9 10 9M33 12h8v5c0 6-4 9-10 9M24 30v9M16 42h16" stroke="#F4CF61" strokeWidth="3" fill="none" strokeLinecap="round"/></Svg>
      <Text style={styles.referenceStatLabel}>Bénéfices</Text><Text numberOfLines={1} adjustsFontSizeToFit style={styles.referenceStatValue}>{euro(netProfit)}</Text><Text style={styles.referenceStatBadge}>↗ Résultat net</Text>
    </LinearGradient>
  </View>

  <TouchableOpacity onPress={()=>setTab('Stock')} activeOpacity={0.85} style={styles.referenceStockCard}>
    <View style={styles.referenceSectionHead}><View style={styles.referenceSectionHeadLeft}><Text style={styles.referenceSectionIcon}>⬡</Text><Text style={styles.referenceSectionTitle}>Stock</Text></View><Text style={styles.referenceSectionLink}>{stockQty} articles  ›</Text></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:9,paddingRight:2}}>
      {products.filter(p=>val(p.qty)>0).slice(0,5).map((product,index)=><TouchableOpacity key={product.id||index} onPress={()=>setTab('Stock')} activeOpacity={0.8} style={styles.referenceProductThumb}>{!!product.photos?.[0]?<Image source={{uri:product.photos[0]}} style={styles.referenceProductImage} resizeMode="cover"/>:<View style={styles.referenceProductPlaceholder}><Text style={{color:'#D6B36A',fontSize:28}}>♧</Text></View>}</TouchableOpacity>)}
      <TouchableOpacity onPress={()=>{resetProductForm();setTab('Nouvel article');}} style={styles.referenceAddThumb} activeOpacity={0.8}><Text style={{color:'#F4C95B',fontSize:34,lineHeight:38}}>＋</Text><Text style={styles.referenceAddText}>Ajouter</Text></TouchableOpacity>
    </ScrollView>
  </TouchableOpacity>

  <View style={styles.referenceRecentGrid}>
    <TouchableOpacity activeOpacity={0.85} onPress={()=>setTab('Ventes')} style={styles.referenceRecentCard}>
      <View style={styles.referenceRecentHeading}><Text style={styles.referenceRecentIcon}>◇</Text><Text style={styles.referenceRecentTitle}>Dernière vente</Text></View>
      {(()=>{const sale=dashboardSales[dashboardSales.length-1];const product=sale&&products.find(p=>p.id===sale.productId);return sale?<View style={styles.referenceRecentBody}>{!!product?.photos?.[0]?<Image source={{uri:product.photos[0]}} style={styles.referenceRecentImage} resizeMode="cover"/>:<View style={styles.referenceRecentImageFallback}><Text style={{color:GOLD,fontSize:26}}>♧</Text></View>}<View style={{flex:1,minWidth:0}}><Text numberOfLines={2} style={styles.referenceRecentName}>{sale.product||product?.name||'Article vendu'}</Text><Text style={styles.referenceRecentPrice}>{euro(val(sale.price)*val(sale.qty))}</Text><Text style={styles.referenceRecentDate}>▦ {sale.date||'Date inconnue'}</Text></View></View>:<Text style={styles.referenceEmpty}>Aucune vente sur cette période.</Text>})()}
      <View style={styles.referencePill}><Text style={styles.referencePillText}>✓ {(()=>{const sale=dashboardSales[dashboardSales.length-1];return sale?euro(val(sale.price)*val(sale.qty)-val(sale.cost)*val(sale.qty)-val(sale.fees))+' de bénéfice':'Voir les ventes';})()}</Text></View>
    </TouchableOpacity>
    <TouchableOpacity activeOpacity={0.85} onPress={()=>setTab('Achats')} style={styles.referenceRecentCard}>
      <View style={styles.referenceRecentHeading}><Text style={styles.referenceRecentIcon}>🛒</Text><Text style={styles.referenceRecentTitle}>Dernier achat</Text></View>
      {(()=>{const purchase=purchases[purchases.length-1];const product=purchase&&products.find(p=>p.id===purchase.productId);return purchase?<View style={styles.referenceRecentBody}>{!!product?.photos?.[0]?<Image source={{uri:product.photos[0]}} style={styles.referenceRecentImage} resizeMode="cover"/>:<View style={styles.referenceRecentImageFallback}><Text style={{color:GOLD,fontSize:26}}>♧</Text></View>}<View style={{flex:1,minWidth:0}}><Text numberOfLines={2} style={styles.referenceRecentName}>{purchase.product||product?.name||'Article acheté'}</Text><Text style={styles.referenceRecentPrice}>{euro(val(purchase.total||purchase.cost))}</Text><Text style={styles.referenceRecentDate}>▦ {purchase.date||'Date inconnue'}</Text></View></View>:<Text style={styles.referenceEmpty}>Aucun achat enregistré.</Text>})()}
      <View style={styles.referencePill}><Text style={styles.referencePillText}>− {(()=>{const purchase=purchases[purchases.length-1];return purchase?euro(val(purchase.total||purchase.cost)):'Voir les achats';})()}</Text></View>
    </TouchableOpacity>
  </View>

  <View style={styles.referenceAnalytics}>
    <View style={styles.referenceAnalyticsHeader}>
      <View style={styles.referenceSectionHeadLeft}><Text style={styles.referenceSectionIcon}>▥</Text><Text style={styles.referenceSectionTitle}>Analyse rapide</Text></View>
      <View style={{alignItems:'flex-end',position:'relative',zIndex:30}}>
        <TouchableOpacity style={styles.referencePeriodButton} onPress={()=>setShowPeriodMenu(!showPeriodMenu)} activeOpacity={0.8}><Text style={styles.referencePeriodText}>{selectedPeriod}</Text><Text style={styles.referencePeriodText}>⌄</Text></TouchableOpacity>
        {showPeriodMenu&&<View style={styles.referencePeriodMenu}>{['Ce mois','Mois dernier','Cette année','Tout'].filter(item=>item!==selectedPeriod).map(item=><TouchableOpacity key={item} onPress={()=>{setSelectedPeriod(item);setShowPeriodMenu(false);}} style={styles.referencePeriodOption}><Text style={styles.referencePeriodText}>{item}</Text></TouchableOpacity>)}</View>}
      </View>
    </View>
    <DashboardLineChart items={dashboardSales.slice(-7).map((sale,index)=>({key:sale.id||String(index),label:String(sale.date||'').slice(5),ca:val(sale.price)*val(sale.qty)}))}/>
  </View>
  <View style={styles.referenceDashboardHeading}><Text style={styles.referenceDashboardHeadingText}>Votre activité</Text><Text style={styles.referenceDashboardCaption}>Pilotage complet de votre achat-revente</Text></View>
  <View style={{ marginTop: 7 }}>
    <Panel title={"COACH BUSINESS · " + dailySalesAdvice.length + " CONSEIL(S) ACTIF(S)"} compact tight>
      <Text style={{ color: '#A99F8D', fontSize: 9, marginBottom: 7 }}>Conseils IA sur l’achat-revente, Vinted, la vente et la rentabilité. Coche chaque conseil une fois réalisé : il sera archivé.</Text>
      <Text style={{ color: GOLD, fontSize: 9, marginBottom: 7 }}>{coachStatus}</Text>
      {dailySalesAdvice.length ? dailySalesAdvice.slice(0, 14).map((advice, index) => (
        <View key={advice.id || String(index) + advice.title} style={{ paddingVertical: 5, paddingHorizontal: 8, marginBottom: 4, borderRadius: 10, backgroundColor: '#12110E', borderWidth: 1, borderColor: '#514127', borderLeftWidth: 3, borderLeftColor: index === 0 ? GOLD : GREEN }}>
          <Text style={{ color: GOLD_LIGHT, fontSize: 8, fontWeight: '900', letterSpacing: 1 }}>{advice.category || 'BUSINESS'} · CONSEIL {index + 1}</Text>
          <Text style={{ color: '#F5F0E7', fontSize: 10, fontWeight: '900', marginTop: 2 }}>{advice.title}</Text>
          <Text numberOfLines={2} style={{ color: '#B9AD98', fontSize: 8, lineHeight: 11, marginTop: 2 }}>{advice.detail}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 7 }}>
            <TouchableOpacity onPress={() => setTab(advice.action === 'Voir les analyses' ? 'Analyse' : advice.action === 'Voir les ventes' ? 'Ventes' : advice.action === 'Voir les achats' ? 'Achats' : 'Stock')} activeOpacity={0.8}>
              <Text style={styles.actionText}>{advice.action || 'Ouvrir'} ›</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => completeCoachAdvice(advice.id)} activeOpacity={0.8} style={{ backgroundColor: '#183A2B', borderColor: GREEN, borderWidth: 1, borderRadius: 18, paddingHorizontal: 11, paddingVertical: 7 }}>
              <Text style={{ color: '#A6F0C9', fontSize: 9, fontWeight: '900' }}>☐ CONSEIL RÉALISÉ</Text>
            </TouchableOpacity>
          </View>
        </View>
      )) : <Text style={styles.empty}>Tous les conseils de la semaine sont terminés. Le prochain lot sera préparé automatiquement.</Text>}
      <TouchableOpacity onPress={() => setTab('Historique conseils')} style={{ alignSelf: 'flex-end', paddingTop: 4 }}>
        <Text style={styles.actionText}>Voir l’historique ({(db.coachHistory || []).length}) ›</Text>
      </TouchableOpacity>
    </Panel>
  </View>

  <View style={{ marginTop: 7 }}>
    <Panel title={`TÂCHES PRIORITAIRES · ${tasks.filter(t => (t.status || (t.done ? 'Fait' : 'À faire')) !== 'Fait').length} À FAIRE`} compact tight>
      {tasks.length ? tasks.slice().sort((a,b) => {
        const statusRank = x => ({ 'À faire': 0, 'En cours': 1, 'Fait': 2 }[x.status || (x.done ? 'Fait' : 'À faire')] ?? 0);
        const priorityRank = x => ({ Urgente: 0, Haute: 1, Normale: 2, Basse: 3 }[x.priority || 'Normale'] ?? 2);
        return statusRank(a)-statusRank(b) || priorityRank(a)-priorityRank(b) || String(a.dueDate || '').localeCompare(String(b.dueDate || ''));
      }).slice(0,2).map(task => {
        const status = task.status || (task.done ? 'Fait' : 'À faire');
        const priorityColor = task.priority === 'Urgente' ? RED : task.priority === 'Haute' ? '#F0B35B' : task.priority === 'Basse' ? '#9A9A9A' : GOLD;
        return <View key={task.id} style={{ paddingVertical: 7, paddingHorizontal: 9, marginBottom: 5, borderRadius: 11, backgroundColor: '#12110E', borderWidth: 1, borderColor: '#514127', borderLeftWidth: 3, borderLeftColor: priorityColor }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 7 }}>
            <Text numberOfLines={1} style={{ flex: 1, color: status === 'Fait' ? '#8EAA98' : '#F5F0E7', fontSize: 11, fontWeight: '800', textDecorationLine: status === 'Fait' ? 'line-through' : 'none' }}>{task.title}</Text>
            <Text style={{ color: priorityColor, fontSize: 8, fontWeight: '900' }}>{(task.priority || 'Normale').toUpperCase()}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 5 }}>
            <Text style={{ color: task.dueDate && task.dueDate < today() && status !== 'Fait' ? RED : '#A99F8D', fontSize: 9 }}>{task.dueDate ? (task.dueDate < today() && status !== 'Fait' ? 'En retard · ' : 'Échéance · ') + task.dueDate : 'Sans échéance'}</Text>
            <View style={{ flexDirection: 'row', gap: 4 }}>
              {['À faire', 'En cours', 'Fait'].map(value => <TouchableOpacity key={value} onPress={() => updateTaskStatus(task.id, value)} style={{ paddingVertical: 4, paddingHorizontal: 6, borderRadius: 7, backgroundColor: status === value ? (value === 'Fait' ? '#153D2B' : '#3A2D13') : '#090909', borderWidth: 1, borderColor: status === value ? (value === 'Fait' ? GREEN : GOLD) : '#393329' }}>
                <Text style={{ color: status === value ? (value === 'Fait' ? GREEN : GOLD_LIGHT) : '#9A9285', fontSize: 8, fontWeight: '800' }}>{value === 'Fait' ? '✓' : value}</Text>
              </TouchableOpacity>)}
            </View>
          </View>
        </View>;
      }) : <Text style={styles.empty}>Aucune tâche à afficher.</Text>}
      <TouchableOpacity onPress={() => setTab('Notifications')} activeOpacity={0.8} style={{ alignSelf: 'flex-end', paddingVertical: 5, paddingHorizontal: 3 }}>
        <Text style={styles.actionText}>＋ Gérer toutes les tâches ›</Text>
      </TouchableOpacity>
    </Panel>
  </View>

  <View style={{ marginTop: 7 }}>
    <Panel title="ALERTES INTELLIGENTES DU STOCK" compact tight>
      <TouchableOpacity onPress={() => setTab('Stock')} activeOpacity={0.8}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: '#393329' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#F3E9D4', fontSize: 11, fontWeight: '800' }}>Articles à publier</Text>
            <Text style={{ color: '#A99F8D', fontSize: 9 }}>Encore non mis en vente</Text>
          </View>
          <Text style={{ color: toPublishProducts.length ? GOLD : GREEN, fontSize: 15, fontWeight: '900' }}>{toPublishProducts.length}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: '#393329' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#F3E9D4', fontSize: 11, fontWeight: '800' }}>Stock dormant · 30 jours et +</Text>
            <Text style={{ color: '#A99F8D', fontSize: 9 }}>Capital immobilisé à relancer</Text>
          </View>
          <Text style={{ color: dormantProducts.length ? RED : GREEN, fontSize: 15, fontWeight: '900' }}>{dormantProducts.length}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 7 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#F3E9D4', fontSize: 11, fontWeight: '800' }}>Prix sous ton minimum</Text>
            <Text style={{ color: '#A99F8D', fontSize: 9 }}>Prix affiché inférieur au seuil défini</Text>
          </View>
          <Text style={{ color: belowMinimumPriceProducts.length ? RED : GREEN, fontSize: 15, fontWeight: '900' }}>{belowMinimumPriceProducts.length}</Text>
        </View>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => setTab('Stock')} activeOpacity={0.8} style={{ alignSelf: 'flex-end', paddingVertical: 4 }}>
        <Text style={styles.actionText}>Examiner le stock ›</Text>
      </TouchableOpacity>
    </Panel>
  </View>

  <View style={{ marginTop: 7 }}>
    <Panel title="OBJECTIF DU MOIS" compact tight>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <Text style={{ color: '#F5F0E7', fontSize: 13, fontWeight: '900' }}>{euro(currentMonthRevenue)}</Text>
        <Text style={{ color: '#B9AD98', fontSize: 9 }}>sur {euro(monthlyRevenueGoal)}</Text>
      </View>
      <View style={{ height: 8, borderRadius: 8, overflow: 'hidden', backgroundColor: '#393329', marginTop: 7 }}>
        <View style={{ height: 8, width: monthlyGoalProgress + '%', backgroundColor: GREEN, borderRadius: 8 }} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 5 }}>
        <Text style={{ color: GREEN, fontSize: 9, fontWeight: '800' }}>{monthlyRevenueGoal > 0 ? Math.round(currentMonthRevenue / monthlyRevenueGoal * 100) + ' % atteint' : 'Objectif non défini'}</Text>
        <Text style={{ color: '#B9AD98', fontSize: 9 }}>{monthlyRevenueGoal > 0 ? (currentMonthRevenue >= monthlyRevenueGoal ? 'Objectif atteint 🎉' : euro(monthlyRevenueGoal - currentMonthRevenue) + ' restant') : 'À définir dans Analyse'}</Text>
      </View>
      <TouchableOpacity onPress={() => setTab('Analyse')} activeOpacity={0.8} style={{ alignSelf: 'flex-end', paddingTop: 6 }}>
        <Text style={styles.actionText}>Voir les objectifs ›</Text>
      </TouchableOpacity>
    </Panel>
  </View>

  <View style={{ marginTop: 8 }}>
    <Panel title="ACCÈS RAPIDES" compact tight>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 7 }}>
        {[
          ['Stock', '📦'],
          ['Achats', '＋'],
          ['Ventes', '↗'],
          ['Analyse', '▥']
        ].map(([label, symbol]) => (
          <TouchableOpacity key={label} onPress={() => setTab(label)} activeOpacity={0.8}
            style={{ flex: 1, minHeight: 62, borderRadius: 11, borderWidth: 1, borderColor: '#594727', backgroundColor: '#100F0D', alignItems: 'center', justifyContent: 'center', paddingVertical: 8 }}>
            <Text style={{ color: GOLD, fontSize: 18, fontWeight: '900' }}>{symbol}</Text>
            <Text style={{ color: '#E8DDC7', fontSize: 10, fontWeight: '800', marginTop: 4 }}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </Panel>
  </View>
</>}

        {tab === 'Stock' && <>
          <PageHeader type="Stock" title="Stock" />
          <View style={styles.statGrid}>
            <Stat label="Quantité disponible" value={stockQty} />
            <Stat label="Valeur du stock" value={euro(stockValue)} color={GREEN} />
          </View>

          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Rechercher un vêtement, une marque, une taille..."
            placeholderTextColor="#777"
            style={styles.input}
          />
          <Segments value={stockFilter} options={['Tous', 'À publier', 'En vente', 'Dormant', 'Rupture']} onChange={setStockFilter} />

          <Panel title="INVENTAIRE">
            {products.filter(p => {
              const matchesSearch = `${p.name} ${p.brand} ${p.size} ${p.color} ${p.ref}`.toLowerCase().includes(search.toLowerCase());
              const age = new Date((p.purchasedAt || p.created || today()) + 'T00:00:00');
              const dormant = val(p.qty) > 0 && !isNaN(age.getTime()) && Date.now() - age.getTime() >= 30 * 86400000;
              const matchesFilter = stockFilter === 'Tous' || (stockFilter === 'À publier' && ['Acheté', 'À acheter', 'À préparer', 'À photographier', 'À publier'].includes(p.status || 'Acheté')) || (stockFilter === 'En vente' && (p.status === 'En vente' || p.status === 'Publié')) || (stockFilter === 'Dormant' && dormant) || (stockFilter === 'Rupture' && val(p.qty) <= 0);
              return matchesSearch && matchesFilter;
            }).length ? products.filter(p => {
              const matchesSearch = `${p.name} ${p.brand} ${p.size} ${p.color} ${p.ref}`.toLowerCase().includes(search.toLowerCase());
              const age = new Date((p.purchasedAt || p.created || today()) + 'T00:00:00');
              const dormant = val(p.qty) > 0 && !isNaN(age.getTime()) && Date.now() - age.getTime() >= 30 * 86400000;
              const matchesFilter = stockFilter === 'Tous' || (stockFilter === 'À publier' && ['Acheté', 'À acheter', 'À préparer', 'À photographier', 'À publier'].includes(p.status || 'Acheté')) || (stockFilter === 'En vente' && (p.status === 'En vente' || p.status === 'Publié')) || (stockFilter === 'Dormant' && dormant) || (stockFilter === 'Rupture' && val(p.qty) <= 0);
              return matchesSearch && matchesFilter;
            }).map(p => (
              <View key={p.id} style={styles.itemCard}>
                {!!p.photos?.[0] && <Image source={{ uri: p.photos[0] }} style={{ width: '100%', height: 150, borderRadius: 12, marginBottom: 8, backgroundColor: '#080808' }} resizeMode="cover" />}
                <Row
                  title={`${p.name}${p.brand ? ' · ' + p.brand : ''}`}
                  detail={`${p.category || 'Vêtement'} · Taille ${p.size || '—'} · ${p.color || '—'} · Stock : ${p.qty} · ${p.status || 'Acheté'} · ${p.condition || 'État non précisé'}`}
                  amount={val(p.qty) * val(p.buy)}
                />
                {!!p.priceHistory?.length && <Text style={styles.rowDetail}>Historique des prix : {p.priceHistory.slice(-3).map(entry => euro(entry.price) + ' (' + entry.date + ')').join(' · ')}</Text>}
                <View style={styles.inlineButtons}>
                  <TouchableOpacity onPress={() => startEditProduct(p)}>
                    <Text style={styles.actionText}>Modifier</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => deleteProduct(p)}>
                    <Text style={styles.deleteText}>Supprimer</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )) : <Text style={styles.empty}>Aucun article trouvé.</Text>}
          </Panel>

          <Button title="＋ Ajouter un article" onPress={() => {
            resetProductForm();
            setTab('Nouvel article');
          }} />
        </>}

        {tab === 'Nouvel article' && <>
          <Text style={styles.pageTitle}>
            {editingProductId ? 'Modifier un article' : 'Nouvel article'}
          </Text>
          <Panel title="FICHE DU VÊTEMENT">
            <Text style={styles.label}>Photos de l’article</Text>
            <Button title="＋ Ajouter une photo" secondary onPress={addProductPhoto} />
            {!!productForm.photos?.length && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 10 }}>
              {productForm.photos.map((uri, index) => <View key={uri + index} style={{ width: 92 }}>
                <Image source={{ uri }} style={{ width: 92, height: 92, borderRadius: 10, backgroundColor: '#080808' }} resizeMode="cover" />
                <TouchableOpacity onPress={() => setPF('photos', productForm.photos.filter((_, i) => i !== index))}><Text style={styles.deleteText}>Retirer</Text></TouchableOpacity>
              </View>)}
            </View>}
            <Field label="Nom du vêtement" value={productForm.name} onChange={v => setPF('name', v)} />
            <Field label="Marque" value={productForm.brand} onChange={v => setPF('brand', v)} />
            <Field label="Catégorie" value={productForm.category} onChange={v => setPF('category', v)} />
            <View style={styles.twoCols}>
              <Field label="Taille" value={productForm.size} onChange={v => setPF('size', v)} />
              <Field label="Couleur" value={productForm.color} onChange={v => setPF('color', v)} />
            </View>
            <Field label="Référence / SKU" value={productForm.ref} onChange={v => setPF('ref', v)} />
            <Field label="Saison" value={productForm.season} onChange={v => setPF('season', v)} />
            <Field label="Fournisseur" value={productForm.supplier} onChange={v => setPF('supplier', v)} />
            <Field label="État" value={productForm.condition} onChange={v => setPF('condition', v)} />
            <Field label="Prix minimum acceptable (€)" value={productForm.minSell} onChange={v => setPF('minSell', v)} keyboardType="decimal-pad" />
            <Field label="Emplacement physique" value={productForm.location} onChange={v => setPF('location', v)} />
            <Field label="Plateforme de publication" value={productForm.platform} onChange={v => setPF('platform', v)} />
            <Field label="Lien de l’annonce" value={productForm.listingUrl} onChange={v => setPF('listingUrl', v)} />
            <Button title="✦ Générer une description d’annonce" secondary onPress={generateListingDraft} />
            <Field label="Description d’annonce (modifiable)" value={productForm.listingDescription} onChange={v => setPF('listingDescription', v)} />

            <Field label="Statut" value={productForm.status} onChange={v => setPF('status', v)} placeholder="Acheté, À préparer, À photographier, À publier, En vente" />
            <Field label="Date d’achat (AAAA-MM-JJ)" value={productForm.purchasedAt} onChange={v => setPF('purchasedAt', v)} placeholder="AAAA-MM-JJ" />
            <Field label="Date d’ajout au stock (AAAA-MM-JJ)" value={productForm.created} onChange={v => setPF('created', v)} placeholder="AAAA-MM-JJ" />
            <Field label="Quantité en stock" value={productForm.qty} onChange={v => setPF('qty', v)} keyboardType="numeric" />
            <View style={styles.twoCols}>
              <Field label="Prix d’achat (€)" value={productForm.buy} onChange={v => setPF('buy', v)} keyboardType="decimal-pad" />
              <Field label="Prix de vente (€)" value={productForm.sell} onChange={v => setPF('sell', v)} keyboardType="decimal-pad" />
            </View>
            <Button
              title={editingProductId ? 'Enregistrer les modifications' : 'Ajouter au stock'}
              onPress={editingProductId ? updateProduct : addProduct}
            />
            {editingProductId && (
              <Button title="Annuler" secondary onPress={() => {
                resetProductForm();
                setTab('Stock');
              }} />
            )}
          </Panel>
        </>}

        
{tab === 'Ventes' && <>
  <PageHeader type="Ventes" title="Ventes" />

  <Segments
    value={salesPeriod}
    options={['Par mois', 'Par saison']}
    onChange={setSalesPeriod}
  />

  <View style={styles.statGrid}>
    <Stat label="Chiffre d'affaires" value={euro(revenue)} />
    <Stat label="Bénéfice estimé" value={euro(netProfit)} color={GREEN} />
  </View>

  <Segments
    value={salesPlatform}
    options={['Toutes', 'Vinted', 'Leboncoin', 'eBay', 'Autre']}
    onChange={setSalesPlatform}
  />

  <Button title="＋ Ajouter une vente" onPress={() => {
    setEditingSaleId(null);
    setSaleForm({
      productId: '', qty: '1', price: '', fees: '0',
      date: today(), listedAt: today(), platform: 'Vinted', customer: '',
      shippingStatus: 'À préparer', trackingNumber: '', historical: false
    });
    setTab('Nouvelle vente');
  }} />

  {salesGroups.length ? salesGroups.map(group => (
    <Panel key={group.key} title={group.label.toUpperCase()}>
      <Row
        title={`${group.count} vente(s)`}
        amount={group.revenue}
      />

      {group.items.map(s => (
        <View key={s.id} style={styles.itemCard}>
          <Row
            title={`${s.product || 'Article'} ${s.brand || ''}`}
            detail={`${s.date} · ${s.qty} unité(s) · ${s.platform || 'Vinted'}`}
            amount={val(s.qty) * val(s.price)}
          />
          <Text style={styles.hint}>
            Marge estimée : {euro(
              val(s.qty) * (val(s.price) - val(s.cost)) - val(s.fees)
            )}
          </Text>
          <Text style={styles.rowDetail}>Expédition : {s.shippingStatus || 'À préparer'}{s.trackingNumber ? ' · Suivi : ' + s.trackingNumber : ''}</Text>
          <Segments value={s.shippingStatus || 'À préparer'} options={['À préparer', 'Expédiée', 'Livrée']} onChange={value => setDb(d => ({ ...d, sales: d.sales.map(item => item.id === s.id ? { ...item, shippingStatus: value, shippedAt: value === 'Expédiée' ? today() : item.shippedAt, deliveredAt: value === 'Livrée' ? today() : item.deliveredAt } : item) }))} />
          <View style={styles.inlineButtons}>
            <TouchableOpacity onPress={() => startEditSale(s)}>
              <Text style={styles.actionText}>Modifier</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => deleteSale(s)}>
              <Text style={styles.deleteText}>Supprimer</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}
    </Panel>
  )) : (
    <Panel title="HISTORIQUE DES VENTES">
      <Text style={styles.empty}>Aucune vente enregistrée.</Text>
    </Panel>
  )}
</>}


        {tab === 'Nouvelle vente' && <>
          <Text style={styles.pageTitle}>
            {editingSaleId ? 'Modifier une vente' : 'Nouvelle vente'}
          </Text>
          <Panel title="DÉTAILS DE LA VENTE">
            <Text style={styles.label}>Type d’enregistrement</Text>
            <Segments
              value={saleForm.historical ? 'Vente déjà réalisée' : 'Vente à enregistrer'}
              options={['Vente à enregistrer', 'Vente déjà réalisée']}
              onChange={v => setSF('historical', v === 'Vente déjà réalisée')}
            />
            <Text style={styles.rowDetail}>
              {saleForm.historical
                ? 'Mode historique : tu peux choisir un article déjà vendu. La vente sera ajoutée aux statistiques sans modifier le stock.'
                : 'Mode normal : la vente sera ajoutée et la quantité sera retirée du stock.'}
            </Text>
            <Text style={styles.label}>Article</Text>
            <ScrollView horizontal>
              {products.filter(p => saleForm.historical || p.qty > 0 || p.id === saleForm.productId).map(p => (
                <TouchableOpacity
                  key={p.id}
                  style={[
                    styles.chip,
                    saleForm.productId === p.id && styles.chipActive
                  ]}
                  onPress={() => setSaleForm(x => ({
                    ...x,
                    productId: p.id,
                    price: String(p.sell ?? ''),
                    listedAt: p.created || x.listedAt || today()
                  }))}
                >
                  <Text style={styles.chipText}>
                    {p.name} · {p.size} · Stock {p.qty}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <Field label="Date de mise en ligne / ajout (AAAA-MM-JJ)" value={saleForm.listedAt} onChange={v => setSF('listedAt', v)} placeholder="AAAA-MM-JJ" />
            <Field label="Date de vente (AAAA-MM-JJ)" value={saleForm.date} onChange={v => setSF('date', v)} placeholder="AAAA-MM-JJ" />
            <Field label="Quantité vendue" value={saleForm.qty} onChange={v => setSF('qty', v)} keyboardType="numeric" />
            <Field label="Prix unitaire (€)" value={saleForm.price} onChange={v => setSF('price', v)} keyboardType="decimal-pad" />
            <Field label="Frais de plateforme / vente (€)" value={saleForm.fees} onChange={v => setSF('fees', v)} keyboardType="decimal-pad" />
            <Text style={styles.rowDetail}>Important : le prix d’achat est déjà récupéré automatiquement depuis le stock. Dans ce champ, saisis uniquement les frais réellement payés (plateforme ou autres), jamais le prix d’achat. Mets 0 € s’il n’y en a pas.</Text>
            <Field label="Client (facultatif)" value={saleForm.customer} onChange={v => setSF('customer', v)} />
            <Text style={styles.label}>Suivi de l’expédition</Text>
            <Segments value={saleForm.shippingStatus || 'À préparer'} options={['À préparer', 'Expédiée', 'Livrée']} onChange={v => setSF('shippingStatus', v)} />
            <Field label="Numéro de suivi (facultatif)" value={saleForm.trackingNumber || ''} onChange={v => setSF('trackingNumber', v)} />
            <Text style={styles.label}>Plateforme</Text>
            <Segments
              value={saleForm.platform}
              options={['Vinted', 'Leboncoin', 'eBay', 'Autre']}
              onChange={v => setSF('platform', v)}
            />
            <Button
              title={editingSaleId ? 'Enregistrer les modifications' : 'Valider la vente'}
              onPress={editingSaleId ? updateSale : addSale}
            />
            {editingSaleId && (
              <Button title="Annuler la modification" secondary onPress={cancelEditSale} />
            )}
          </Panel>
        </>}

        {tab === 'Achats' && <>
          <PageHeader type="Achats" title="Achats" />
          <View style={styles.statGrid}>
            <Stat label="Total des achats" value={euro(purchasesTotal)} />
            <Stat label="Commandes" value={purchases.length} color={GREEN} />
          </View>
          <Button title="＋ Enregistrer un achat" onPress={() => { setPurchaseMode('choice'); setTab('Nouvel achat'); }} />
          <Panel title="HISTORIQUE DES ACHATS">
            {purchases.length ? purchases.map(p => (
              <View key={p.id} style={styles.itemCard}>
                <Row title={p.product} detail={`${p.date} · ${p.qty} unité(s) · ${p.supplier || 'Fournisseur non précisé'}`} amount={p.total} />
                <View style={styles.inlineButtons}>
                  <TouchableOpacity onPress={() => startEditPurchase(p)}><Text style={styles.actionText}>Modifier</Text></TouchableOpacity>
                  <TouchableOpacity onPress={() => deletePurchase(p)}><Text style={styles.deleteText}>Supprimer</Text></TouchableOpacity>
                </View>
              </View>
            )) : <Text style={styles.empty}>Aucun achat enregistré.</Text>}
          </Panel>
        </>}

        {tab === 'Nouvel achat' && <>
          <Text style={styles.pageTitle}>Nouvel achat</Text>
          {purchaseMode === 'choice' && <Panel title="TYPE D’ACHAT">
            <Text style={styles.hint}>Choisis comment enregistrer ton achat.</Text>
            <Button title="＋ Acheter un nouvel article" onPress={() => { resetProductForm(); setPurchaseMode('new'); }} />
            <Button title="＋ Enregistrer un achat groupé" secondary onPress={() => { setBulkPurchaseLines([emptyBulkLine()]); setPurchaseMode('bulk'); }} />
            <Button title="↻ Réapprovisionner un article existant" secondary onPress={() => setPurchaseMode('restock')} />
          </Panel>}
          {purchaseMode === 'new' && <Panel title="NOUVEL ARTICLE ET ACHAT">
            <Field label="Nom du vêtement" value={productForm.name} onChange={v => setPF('name', v)} />
            <Field label="Marque" value={productForm.brand} onChange={v => setPF('brand', v)} />
            <Field label="Catégorie" value={productForm.category} onChange={v => setPF('category', v)} />
            <View style={styles.twoCols}>
              <Field label="Taille" value={productForm.size} onChange={v => setPF('size', v)} />
              <Field label="Couleur" value={productForm.color} onChange={v => setPF('color', v)} />
            </View>
            <Field label="Référence / SKU" value={productForm.ref} onChange={v => setPF('ref', v)} />
            <Field label="Saison" value={productForm.season} onChange={v => setPF('season', v)} />
            <Field label="Date d’ajout au stock (AAAA-MM-JJ)" value={productForm.created} onChange={v => setPF('created', v)} placeholder="AAAA-MM-JJ" />
            <Field label="Date d’achat (AAAA-MM-JJ)" value={purchaseForm.date} onChange={v => setPurchaseForm(x => ({ ...x, date: v }))} placeholder="AAAA-MM-JJ" />
            <Field label="Quantité achetée" value={productForm.qty} onChange={v => setPF('qty', v)} keyboardType="numeric" />
            <View style={styles.twoCols}>
              <Field label="Coût unitaire (€)" value={productForm.buy} onChange={v => setPF('buy', v)} keyboardType="decimal-pad" />
              <Field label="Prix de vente prévu (€)" value={productForm.sell} onChange={v => setPF('sell', v)} keyboardType="decimal-pad" />
            </View>
            <Field label="Fournisseur" value={productForm.supplier} onChange={v => setPF('supplier', v)} />
            <Field label="État" value={productForm.condition} onChange={v => setPF('condition', v)} />
            <Field label="Prix minimum acceptable (€)" value={productForm.minSell} onChange={v => setPF('minSell', v)} keyboardType="decimal-pad" />
            <Field label="Emplacement physique" value={productForm.location} onChange={v => setPF('location', v)} />
            <Button title="Enregistrer l’achat et ajouter au stock" onPress={addPurchaseNewProduct} />
            <Button title="Retour" secondary onPress={() => setPurchaseMode('choice')} />
          </Panel>}
          {purchaseMode === 'bulk' && <Panel title="ACHAT GROUPÉ — CRÉER PLUSIEURS ARTICLES">
            <Text style={styles.hint}>Chaque ligne crée automatiquement une fiche de stock et une ligne d’achat. Les coûts sont conservés par article.</Text>
            <Field label="Date de l’achat (AAAA-MM-JJ)" value={purchaseForm.date} onChange={v => setPurchaseForm(x => ({ ...x, date: v }))} placeholder="AAAA-MM-JJ" />
            {bulkPurchaseLines.map((line, index) => (
              <View key={line.id} style={styles.itemCard}>
                <Text style={styles.rowTitle}>ARTICLE {index + 1}</Text>
                <Field label="Nom de l’article" value={line.name} onChange={v => setBulkPurchaseLines(rows => rows.map(x => x.id === line.id ? { ...x, name: v } : x))} />
                <Field label="Marque" value={line.brand} onChange={v => setBulkPurchaseLines(rows => rows.map(x => x.id === line.id ? { ...x, brand: v } : x))} />
                <View style={styles.twoCols}>
                  <Field label="Taille" value={line.size} onChange={v => setBulkPurchaseLines(rows => rows.map(x => x.id === line.id ? { ...x, size: v } : x))} />
                  <Field label="Quantité" value={line.qty} keyboardType="numeric" onChange={v => setBulkPurchaseLines(rows => rows.map(x => x.id === line.id ? { ...x, qty: v } : x))} />
                </View>
                <View style={styles.twoCols}>
                  <Field label="Coût unitaire (€)" value={line.cost} keyboardType="decimal-pad" onChange={v => setBulkPurchaseLines(rows => rows.map(x => x.id === line.id ? { ...x, cost: v } : x))} />
                  <Field label="Prix de vente conseillé (€)" value={line.sell} keyboardType="decimal-pad" onChange={v => setBulkPurchaseLines(rows => rows.map(x => x.id === line.id ? { ...x, sell: v } : x))} />
                </View>
                <Field label="Fournisseur" value={line.supplier} onChange={v => setBulkPurchaseLines(rows => rows.map(x => x.id === line.id ? { ...x, supplier: v } : x))} />
                {bulkPurchaseLines.length > 1 && <Button title="Retirer cet article" secondary danger onPress={() => setBulkPurchaseLines(rows => rows.filter(x => x.id !== line.id))} />}
              </View>
            ))}
            <Button title="＋ Ajouter une ligne article" secondary onPress={() => setBulkPurchaseLines(rows => [...rows, emptyBulkLine()])} />
            <Button title="Enregistrer tous les achats et créer le stock" onPress={addBulkPurchase} />
            <Button title="Retour" secondary onPress={() => setPurchaseMode('choice')} />
          </Panel>}
          {purchaseMode === 'restock' && <>
          <Panel title="RÉAPPROVISIONNEMENT">
            <Text style={styles.label}>Article existant</Text>
            <ScrollView horizontal>
              {products.map(p => (
                <TouchableOpacity
                  key={p.id}
                  style={[
                    styles.chip,
                    purchaseForm.productId === p.id && styles.chipActive
                  ]}
                  onPress={() => setPurchaseForm(x => ({
                    ...x,
                    productId: p.id,
                    cost: String(p.buy ?? '')
                  }))}
                >
                  <Text style={styles.chipText}>{p.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <Field label="Date d’achat (AAAA-MM-JJ)" value={purchaseForm.date} onChange={v => setPurchaseForm(x => ({ ...x, date: v }))} placeholder="AAAA-MM-JJ" />
            <Field label="Quantité achetée" value={purchaseForm.qty} onChange={v => setBF('qty', v)} keyboardType="numeric" />
            <Field label="Coût unitaire (€)" value={purchaseForm.cost} onChange={v => setBF('cost', v)} keyboardType="decimal-pad" />
            <Field label="Fournisseur" value={purchaseForm.supplier} onChange={v => setBF('supplier', v)} />
            <Button title={editingPurchaseId ? 'Enregistrer les modifications' : 'Enregistrer l’achat'} onPress={editingPurchaseId ? updatePurchase : addPurchase} />
            <Button title="Retour" secondary onPress={() => setPurchaseMode('choice')} />
          </Panel>
          </>}
        </>}

        
{tab === 'Analyse' && <>
  <PageHeader type="Analyse" title="Analyse" />
  <Panel title="OBJECTIF DE CHIFFRE D’AFFAIRES MENSUEL">
    <Field label="Objectif mensuel (€)" value={String(monthlyRevenueGoal)} keyboardType="decimal-pad" onChange={v => setDb(d => ({ ...d, goals: { ...(d.goals || {}), monthlyRevenue: Math.max(0, val(v)) } }))} />
    <Row title="Réalisé ce mois" amount={currentMonthRevenue} color={GREEN} />
    <Row title="Objectif" amount={monthlyRevenueGoal} />
    <View style={{ height: 10, borderRadius: 8, overflow: 'hidden', backgroundColor: '#393329', marginTop: 6 }}>
      <View style={{ height: 10, width: monthlyGoalProgress + '%', backgroundColor: GREEN, borderRadius: 8 }} />
    </View>
    <Text style={styles.rowDetail}>{Math.round(monthlyGoalProgress)} % atteint · {euro(Math.max(0, monthlyRevenueGoal - currentMonthRevenue))} restant</Text>
  </Panel>
  <Text style={styles.hint}>
    PILOTAGE ET PERFORMANCE DE TON ACTIVITÉ
  </Text>

  <Segments
    value={period}
    options={['Mensuel', 'Annuel']}
    onChange={setPeriod}
  />

  {period === 'Mensuel' && <Panel title="CHOISIR UN MOIS">
    <TouchableOpacity
      onPress={() => setShowAnalysisMonthList(value => !value)}
      style={[styles.input, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}
    >
      <Text style={{ color: '#F0D9A2', fontSize: 14, fontWeight: '800', textTransform: 'capitalize' }}>
        {new Date(Number(selectedAnalysisMonth.slice(0, 4)), Number(selectedAnalysisMonth.slice(5, 7)) - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
      </Text>
      <Text style={styles.actionText}>{showAnalysisMonthList ? 'Fermer ▲' : 'Voir les mois ▼'}</Text>
    </TouchableOpacity>
    {showAnalysisMonthList && <View style={{ maxHeight: 250 }}>
      <ScrollView nestedScrollEnabled>
        {[...monthlyData].reverse().map(item => (
          <TouchableOpacity
            key={item.key}
            onPress={() => { setSelectedAnalysisMonth(item.key); setShowAnalysisMonthList(false); }}
            style={{ paddingVertical: 11, paddingHorizontal: 12, borderBottomWidth: 1, borderColor: '#393329', backgroundColor: selectedAnalysisMonth === item.key ? '#3A2D18' : 'transparent', borderRadius: 8 }}
          >
            <Text style={{ color: selectedAnalysisMonth === item.key ? '#F0D9A2' : '#FFFFFF', fontWeight: selectedAnalysisMonth === item.key ? '900' : '600', textTransform: 'capitalize' }}>
              {item.label.replace('.', '')} {selectedAnalysisMonth === item.key ? ' ✓' : ''}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>}
    <View style={styles.inlineButtons}>
      <TouchableOpacity onPress={() => {
        const match = /^(\d{4})-(\d{2})$/.exec(selectedAnalysisMonth);
        if (!match) return Alert.alert('Mois invalide');
        const d = new Date(Number(match[1]), Number(match[2]) - 2, 1);
        setSelectedAnalysisMonth(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'));
      }}>
        <Text style={styles.actionText}>‹ Précédent</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => setSelectedAnalysisMonth(today().slice(0, 7))}>
        <Text style={styles.actionText}>Mois actuel</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => {
        const match = /^(\d{4})-(\d{2})$/.exec(selectedAnalysisMonth);
        if (!match) return Alert.alert('Mois invalide');
        const d = new Date(Number(match[1]), Number(match[2]), 1);
        setSelectedAnalysisMonth(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'));
      }}>
        <Text style={styles.actionText}>Suivant ›</Text>
      </TouchableOpacity>
    </View>
    <Text style={styles.rowDetail}>Le mois choisi pilote les chiffres de l’analyse et la liste des ventes lorsque l’affichage est « Par mois ».</Text>
    <Button title="＋ Ajouter une vente à ce mois" onPress={() => {
      if (!/^(\d{4})-(0[1-9]|1[0-2])$/.test(selectedAnalysisMonth)) {
        return Alert.alert('Format invalide', 'Saisis un mois au format AAAA-MM.');
      }
      const monthStart = selectedAnalysisMonth + '-01';
      setEditingSaleId(null);
      setSaleForm({
        productId: '', qty: '1', price: '', fees: '0',
        date: monthStart, listedAt: monthStart, platform: 'Vinted',
        customer: '', shippingStatus: 'Terminé', trackingNumber: '',
        historical: true
      });
      setTab('Nouvelle vente');
    }} />
  </Panel>}

  <View style={styles.statGrid}>
    <Stat label="Chiffre d'affaires" value={euro(analysisRevenue)} />
    <Stat label="Achats" value={euro(analysisPurchasesTotal)} color={PURPLE} />
    <Stat label="Bénéfice net" value={euro(analysisNetProfit)} color={GREEN} />
  </View>

  <Panel title={`ÉVOLUTION ${period.toUpperCase()}`}>
    <Chart
      items={chartData}
      keys={['ca', 'achats', 'benef']}
      labels={['Chiffre d’affaires', 'Achats', 'Bénéfices']}
      colors={[GOLD, PURPLE, GREEN]}
    />
  </Panel>

  <Panel title={`BILAN ${period.toUpperCase()}`}>
    <Row title="Chiffre d'affaires total" amount={analysisRevenue} />
    <Row title="Achats fournisseurs" amount={analysisPurchasesTotal} />
    <Row title="Coût des articles vendus" amount={analysisCogs} />
    <Row title="Frais de vente" amount={analysisSaleFees} />
    <Row title="Dépenses supplémentaires" amount={analysisOtherExpenses} />
    <Row title="Bénéfice net estimé" amount={analysisNetProfit} color={GREEN} />
  </Panel>

  <Panel title="CHIFFRE D'AFFAIRES PAR PLATEFORME">
    {analysisPlatformStats.length ? analysisPlatformStats.map(p => (
      <View key={p.name} style={styles.platformCard}>
        <Row title={p.name} amount={p.revenue} />
        <Row title="Transactions" amount={p.transactions} />
        <Row title="Articles vendus" amount={p.units} />
        <Row title="Frais de plateforme" amount={p.fees} />
        <Row title="Bénéfice estimé" amount={p.profit} color={GREEN} />
      </View>
    )) : <Text style={styles.empty}>Aucune vente enregistrée.</Text>}
  </Panel>

  <Panel title="PATRIMOINE COMMERCIAL & STOCK">
    <Row title="Valeur d’achat du stock disponible" amount={stockValue} color={GREEN} />
    <Row title="Articles en stock" amount={stockQty} />
    <Row title="Articles à publier" amount={toPublishProducts.length} />
    <Row title="Articles en stock dormant (30 jours et +)" amount={dormantProducts.length} color={dormantProducts.length ? GOLD : GREEN} />
    <Row title="Rotation du stock" amount={stockRotation.toFixed(1) + ' %'} />
    <Text style={styles.rowDetail}>La valeur du stock correspond au coût d’achat des quantités encore disponibles. La rotation compare les quantités vendues aux quantités vendues et encore en stock.</Text>
  </Panel>

  <Panel title="TOP 3 DES ARTICLES LES PLUS PERFORMANTS">
    {topProducts.length ? topProducts.map((item, index) => (
      <View key={item.id} style={styles.itemCard}>
        <Row title={(index + 1) + '. ' + item.name} detail={item.units + ' vendu(s) · prix moyen ' + euro(item.averagePrice) + (item.averageDays !== null ? ' · délai moyen ' + item.averageDays + ' j' : '')} amount={euro(item.margin)} color={GREEN} />
        <Text style={styles.rowDetail}>Marge estimée cumulée : {euro(item.margin)} · Chiffre d’affaires : {euro(item.revenue)}</Text>
      </View>
    )) : <Text style={styles.empty}>Le classement apparaîtra après tes premières ventes enregistrées.</Text>}
  </Panel>

  <Panel title="FRAIS SUPPLÉMENTAIRES">
    <Field
      label="Libellé"
      value={expenseForm.label}
      onChange={v => setExpenseForm(x => ({ ...x, label: v }))}
    />
    <Field label="Date de dépense (AAAA-MM-JJ)" value={expenseForm.date} onChange={v => setExpenseForm(x => ({ ...x, date: v }))} placeholder="AAAA-MM-JJ" />
    <Field
      label="Montant (€)"
      value={expenseForm.amount}
      onChange={v => setExpenseForm(x => ({ ...x, amount: v }))}
      keyboardType="decimal-pad"
    />
    <Button title={editingExpenseId ? 'Enregistrer les modifications' : '＋ Ajouter un frais'} onPress={saveExpense} />
    {expenses.length ? expenses.map(x => (
      <View key={x.id} style={styles.itemCard}>
        <Row title={x.label} detail={x.date} amount={x.amount} />
        <View style={styles.inlineButtons}>
          <TouchableOpacity onPress={() => startEditExpense(x)}><Text style={styles.actionText}>Modifier</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => deleteExpense(x)}><Text style={styles.deleteText}>Supprimer</Text></TouchableOpacity>
        </View>
      </View>
    )) : <Text style={styles.empty}>Aucun frais supplémentaire.</Text>}
  </Panel>

  <Panel title="SAUVEGARDE ET EXPORT">
    <Button title="Exporter la sauvegarde complète" onPress={exportJSON} />
    <Button title="Exporter les ventes CSV" secondary onPress={() => exportCSV('ventes')} />
    <Button title="Exporter les achats CSV" secondary onPress={() => exportCSV('achats')} />
    <Button title="Importer une sauvegarde JSON" secondary onPress={importJSON} />
  </Panel>
</>}


        {tab === 'Contacts' && <>
         <PageHeader type="Contacts" title="Contacts" />
          <Panel title="AJOUTER UN CONTACT">
            <Segments
              value={directoryForm.type}
              options={['Fournisseur', 'Client']}
              onChange={v => setDirectoryForm(x => ({ ...x, type: v }))}
            />
            <Field label="Nom / Société" value={directoryForm.name} onChange={v => setDirectoryForm(x => ({ ...x, name: v }))} />
            <Field label="Téléphone" value={directoryForm.phone} onChange={v => setDirectoryForm(x => ({ ...x, phone: v }))} />
            <Field label="Adresse e-mail" value={directoryForm.email} onChange={v => setDirectoryForm(x => ({ ...x, email: v }))} />
            <Field label="Notes" value={directoryForm.notes} onChange={v => setDirectoryForm(x => ({ ...x, notes: v }))} />
            <Button title={editingDirectoryId ? 'Enregistrer les modifications' : 'Enregistrer le contact'} onPress={addDirectoryEntry} />
            {editingDirectoryId && <Button title="Annuler la modification" secondary onPress={() => { setEditingDirectoryId(null); setEditingDirectoryKey(null); setDirectoryForm({ name: '', type: 'Fournisseur', phone: '', email: '', notes: '' }); }} />}
          </Panel>

          <Panel title="FOURNISSEURS">
            {(db.suppliers || []).length ? db.suppliers.map(x => (
              <View key={x.id}>
                <Row title={x.name} detail={`${x.phone || ''} ${x.email || ''}`} />
                {(() => { const stats = supplierPerformance.find(item => item.id === x.id); return stats?.transactions ? <Text style={styles.rowDetail}>{stats.transactions} achat(s) · {stats.units} article(s) · {euro(stats.total)} dépensés · moyenne {euro(stats.average)}/article{stats.lastPurchase ? ' · dernier achat ' + stats.lastPurchase : ''}</Text> : <Text style={styles.rowDetail}>Aucun achat associé pour le moment.</Text>; })()}
                <View style={styles.inlineButtons}>
                  <TouchableOpacity onPress={() => startEditDirectoryEntry(x, 'Fournisseur')}><Text style={styles.actionText}>Modifier</Text></TouchableOpacity>
                  <TouchableOpacity onPress={() => deleteDirectoryEntry(x, 'suppliers')}><Text style={styles.deleteText}>Supprimer le contact</Text></TouchableOpacity>
                </View>
              </View>
            )) : <Text style={styles.empty}>Aucun fournisseur enregistré.</Text>}
          </Panel>

          <Panel title="CLIENTS">
            {(db.customers || []).length ? db.customers.map(x => (
              <View key={x.id}>
                <Row title={x.name} detail={`${x.phone || ''} ${x.email || ''}`} />
                <View style={styles.inlineButtons}>
                  <TouchableOpacity onPress={() => startEditDirectoryEntry(x, 'Client')}><Text style={styles.actionText}>Modifier</Text></TouchableOpacity>
                  <TouchableOpacity onPress={() => deleteDirectoryEntry(x, 'customers')}><Text style={styles.deleteText}>Supprimer le contact</Text></TouchableOpacity>
                </View>
              </View>
            )) : <Text style={styles.empty}>Aucun client enregistré.</Text>}
          </Panel>
        </>}

      </ScrollView>
      </Animated.View>

      {APP_VARIANT !== 'bot' && (navVisible ? (
        <View style={styles.bottomNavFrame}>
          {nav.map(([name, icon]) => (
            <TouchableOpacity
              key={name}
              accessibilityRole="button"
              accessibilityState={{ selected: tab === name }}
              accessibilityLabel={`Ouvrir l’onglet ${name}`}
              delayPressIn={0}
              activeOpacity={0.78}
              onPress={() => setTab(name)}
              style={[
                styles.navItemBase,
                tab === name && styles.navItemActiveBox
              ]}
            >
              {name === 'Analyse' ? (
                <View style={{ height: 20, flexDirection: 'row', alignItems: 'flex-end' }}>
                  <View style={{ width: 4, height: 7, backgroundColor: '#F0CF83', marginHorizontal: 2, borderRadius: 2 }} />
                  <View style={{ width: 4, height: 13, backgroundColor: '#F0CF83', marginHorizontal: 2, borderRadius: 2 }} />
                  <View style={{ width: 4, height: 19, backgroundColor: '#F0CF83', marginHorizontal: 2, borderRadius: 2 }} />
                </View>
              ) : name === 'Ventes' ? (
                <Text style={{ color: '#FFFFFF', fontSize: 22 }}>🛒</Text>
              ) : name === 'Stock' ? (
                <Text style={{ color: '#FFFFFF', fontSize: 22 }}>📦</Text>
              ) : name === 'Achats' ? (
                <Text style={{ color: '#FFFFFF', fontSize: 22 }}>👜</Text>
              ) : (
                <Text style={[styles.navIcon, tab === name && styles.navSelected]}>{icon}</Text>
              )}
              <Text style={[
                styles.navLabelBase,
                tab === name && styles.navLabelActive
              ]}>
                {name}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Masquer les onglets"
            onPress={() => setNavVisible(false)}
            style={styles.navHideButton}
          >
            <Text style={styles.navToggleText}>⌄</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Afficher les onglets"
          onPress={() => setNavVisible(true)}
          style={styles.bottomNavHandle}
        >
          <Text style={styles.navToggleText}>⌃</Text>
          <Text style={styles.navHandleLabel}>ONGLETS</Text>
        </TouchableOpacity>
      ))}
    </SafeAreaView>
  );
}


    
const styles = StyleSheet.create({
  botScreen: { paddingTop: 6, paddingBottom: 26 },
  botTopline: { flexDirection:'row', justifyContent:'space-between', alignItems:'center', paddingHorizontal:2, marginBottom:18 },
  botMainTitle: { color:'#F4F6F8', fontSize:30, fontWeight:'800', letterSpacing:-0.8, marginTop:3 },
  botSubline: { color:'#8E98A5', fontSize:11, marginTop:3, letterSpacing:0.2 },
  botLivePill: { flexDirection:'row', alignItems:'center', gap:6, backgroundColor:'#10251F', borderColor:'#285B49', borderWidth:1, borderRadius:30, paddingHorizontal:10, paddingVertical:7 },
  botLiveDot: { width:6, height:6, borderRadius:4, backgroundColor:'#54D69A' },
  botLiveText: { color:'#8AE0B6', fontSize:8, fontWeight:'900', letterSpacing:0.7 },
  botHeroCard: { backgroundColor:'#151C25', borderRadius:22, borderWidth:1, borderColor:'#2B3949', padding:18, marginBottom:22, overflow:'hidden' },
  botHeroGlow: { position:'absolute', width:190, height:190, borderRadius:100, backgroundColor:'#23384A', opacity:0.45, right:-90, top:-90 },
  botHeroKicker: { color:'#82B8D8', fontSize:9, fontWeight:'900', letterSpacing:1.6 },
  botHeroTitle: { color:'#F5F7FA', fontSize:25, lineHeight:30, fontWeight:'800', letterSpacing:-0.7, marginTop:12 },
  botHeroCopy: { color:'#A8B3C0', fontSize:11, lineHeight:17, marginTop:8 },
  botHeroStats: { flexDirection:'row', alignItems:'center', marginTop:20, paddingTop:15, borderTopWidth:1, borderColor:'#304050' },
  botHeroStat: { minWidth:74 },
  botHeroNumber: { color:'#FFFFFF', fontSize:23, fontWeight:'800', letterSpacing:-0.5 },
  botHeroLabel: { color:'#8998A8', fontSize:8, fontWeight:'800', letterSpacing:0.8, marginTop:2 },
  botHeroDivider: { width:1, height:30, backgroundColor:'#405061', marginHorizontal:14 },
  botRefresh: { marginLeft:'auto', backgroundColor:'#24394A', borderRadius:12, paddingHorizontal:11, paddingVertical:9, alignItems:'center' },
  botRefreshIcon: { color:'#B8D9EE', fontSize:18, lineHeight:20 },
  botRefreshText: { color:'#D5E7F2', fontSize:9, fontWeight:'700' },
  botSectionHeading: { flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom:11, marginTop:3 },
  botSectionTitle: { color:'#F0F3F6', fontSize:18, fontWeight:'800', letterSpacing:-0.35 },
  botSectionHint: { color:'#8993A0', fontSize:10, marginTop:3 },
  botCountPill: { backgroundColor:'#202A35', borderRadius:20, paddingHorizontal:10, paddingVertical:6 },
  botCountText: { color:'#B9C9D8', fontSize:9, fontWeight:'700' },
  botSearch: { backgroundColor:'#141A21', borderWidth:1, borderColor:'#2C3947', borderRadius:13, color:'#F4F6F8', paddingHorizontal:14, paddingVertical:13, fontSize:12, marginBottom:10 },
  botFilters: { flexDirection:'row', gap:7, marginBottom:10 },
  botFilter: { borderWidth:1, borderColor:'#303B47', backgroundColor:'#141A21', borderRadius:22, paddingVertical:8, paddingHorizontal:12 },
  botFilterActive: { backgroundColor:'#DCEAF3', borderColor:'#DCEAF3' },
  botFilterText: { color:'#AAB5C0', fontSize:10, fontWeight:'700' },
  botFilterTextActive: { color:'#17232D' },
  botFeedStatus: { color:'#7F8B98', fontSize:9, lineHeight:14, marginBottom:12 },
  botOpportunityCard: { backgroundColor:'#151B22', borderRadius:19, borderWidth:1, borderColor:'#2B3743', padding:13, marginBottom:12 },
  botCardTop: { flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom:10 },
  botCardIndex: { color:'#8293A3', fontSize:8, fontWeight:'900', letterSpacing:1 },
  botScorePill: { borderRadius:20, paddingHorizontal:10, paddingVertical:6 },
  botScoreGood: { backgroundColor:'#14382C' },
  botScoreReview: { backgroundColor:'#3A3020' },
  botScoreText: { color:'#DCEBE4', fontSize:10, fontWeight:'900' },
  botListingImage: { width:'100%', height:190, borderRadius:12, marginBottom:12, backgroundColor:'#202832' },
  botListingTitle: { color:'#F2F5F8', fontSize:15, lineHeight:20, fontWeight:'800', letterSpacing:-0.2 },
  botListingMeta: { color:'#8E9AA6', fontSize:9, marginTop:5 },
  botMetricsGrid: { flexDirection:'row', flexWrap:'wrap', gap:7, marginTop:14 },
  botMetric: { width:'48%', flexGrow:1, backgroundColor:'#10161D', borderRadius:11, padding:10, borderWidth:1, borderColor:'#25313C' },
  botMetricLabel: { color:'#7F8D9A', fontSize:8, fontWeight:'800', letterSpacing:0.7 },
  botMetricValue: { color:'#EDF2F6', fontSize:15, fontWeight:'800', marginTop:6 },
  botRecommendation: { borderLeftWidth:2, borderLeftColor:'#6EA6C8', backgroundColor:'#1B2732', padding:11, marginTop:12, borderRadius:8 },
  botRecommendationLabel: { color:'#83B8D7', fontSize:8, fontWeight:'900', letterSpacing:0.8 },
  botRecommendationText: { color:'#D4DEE6', fontSize:10, lineHeight:15, marginTop:4 },
  botPrimaryAction: { backgroundColor:'#DCEAF3', borderRadius:12, paddingVertical:13, alignItems:'center', marginTop:12 },
  botPrimaryActionText: { color:'#15232D', fontSize:11, fontWeight:'900' },
  botEmpty: { backgroundColor:'#151B22', borderColor:'#2B3743', borderWidth:1, borderRadius:18, padding:22, alignItems:'center', marginBottom:18 },
  botEmptyIcon: { color:'#80B8D8', fontSize:30 },
  botEmptyTitle: { color:'#F0F3F6', fontSize:14, fontWeight:'800', marginTop:8 },
  botEmptyCopy: { color:'#929EAA', fontSize:10, lineHeight:16, textAlign:'center', marginTop:6 },
  botCommandsCard: { backgroundColor:'#151B22', borderRadius:17, borderWidth:1, borderColor:'#2B3743', paddingHorizontal:13, marginBottom:14 },
  botCommandRow: { paddingVertical:13, borderBottomWidth:1, borderColor:'#28333E' },
  botCommandCode: { color:'#9CC8E2', fontSize:12, fontWeight:'900' },
  botCommandDescription: { color:'#A0ABB6', fontSize:10, marginTop:4 },
  botSafetyNote: { color:'#6F7C89', fontSize:8, lineHeight:14, textAlign:'center', letterSpacing:0.5, paddingHorizontal:8, marginTop:5 },

  
root: {
  flex: 1,
  backgroundColor: '#070707',
  paddingTop: Platform.OS === 'android'
    ? StatusBar.currentHeight || 24 : 0,
  paddingBottom: Platform.OS === 'android' ? 36 : 0
},

  loading: {
    color: '#E8C477',
    textAlign: 'center',
    marginTop: 40,
    fontWeight: '900',
    letterSpacing: 4
  },
  topBar: {
    minHeight: 68,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderColor: '#70552B',
    backgroundColor: '#101010',
    elevation: 8
  },
  brand: {
    color: '#F0CF83',
    fontFamily: 'serif',
    fontSize: 21,
    fontWeight: '700',
    letterSpacing: 1.1
  },
  subtitle: {
    color: '#A99B7E',
    fontSize: 9,
    letterSpacing: 2,
    marginTop: 5
  },
  topIcon: {
    color: '#EBC779',
    fontSize: 30,
    textShadowColor: '#B88636',
    textShadowRadius: 12
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 24
  },
  simplePageHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    marginTop: 10, marginBottom: 18, paddingVertical: 13,
    paddingHorizontal: 14, backgroundColor: '#171512',
    borderRadius: 4, borderWidth: 1, borderColor: '#4B3A20'
  },
  simplePageHeaderMark: { width: 4, height: 34, borderRadius: 4, backgroundColor: '#D6B36A' },
  simplePageHeaderTitle: { color: '#F6E7C5', fontSize: 20, fontWeight: '800', letterSpacing: 0.2 },
  simplePageHeaderSubtitle: { color: '#AFA48F', fontSize: 11, lineHeight: 16, marginTop: 3 }, 
  spacedTabContent: {
    paddingTop: 8,
    gap: 10
  }, 
  hero: {
  alignItems: 'center',
  paddingTop: 0,
  paddingBottom: 8,
  marginBottom: 6,
  backgroundColor: 'transparent',
  borderWidth: 0,
  borderRadius: 0,
  marginTop: 0,
  elevation: 0,
  position: 'relative',
  overflow: 'hidden'
},
auroraOne: {
  position: 'absolute',
  width: 230,
  height: 2,
  top: 25,
  left: -35,
  backgroundColor: '#FFF8DC',
  borderRadius: 100,
  transform: [{ rotate: '-22deg' }],
  shadowColor: '#FFD34F',
  shadowOpacity: 1,
  shadowRadius: 18,
  elevation: 12,
},
auroraTwo: {
  position: 'absolute',
  width: 210,
  height: 2,
  top: 65,
  right: -35,
  backgroundColor: '#FFFFFF',
  borderRadius: 100,
  transform: [{ rotate: '19deg' }],
  shadowColor: '#E8B94F',
  shadowOpacity: 1,
  shadowRadius: 20,
  elevation: 12,
},
auroraThree: {
  position: 'absolute',
  width: 180,
  height: 2,
  top: 100,
  left: 75,
  backgroundColor: '#FFF1B8',
  borderRadius: 100,
  transform: [{ rotate: '-12deg' }],
  shadowColor: '#FFD34F',
  shadowOpacity: 1,
  shadowRadius: 16,
  elevation: 10,
},


 heroUtilityRow: {
    width: '100%',
    height: 22,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: 8,
    zIndex: 2
  },
  heroActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16
  },
  heroAction: {
    color: '#F6C943',
    fontSize: 23,
    fontWeight: '700',
    textShadowColor: '#D99A25',
    textShadowRadius: 12
  },
  heroBrand: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -2,
    width: '100%'
  },
  heroTitle: {
    color: '#FFFFFF',
    fontFamily: 'serif',
    fontSize: 29,
    fontWeight: '700',
    letterSpacing: 0,
    textShadowColor: '#FFFFFF',
    textShadowRadius: 3,
    marginTop: -4
  },
  heroEmblem: {
    width: 64,
    height: 2,
    marginTop: 3,
    borderRadius: 4,
    backgroundColor: '#D6A53D',
    shadowColor: '#FFD34F',
    shadowOpacity: 0.9,
    shadowRadius: 9,
    elevation: 8
  },
  heroEmblemText: {
    color: 'transparent',
    fontSize: 1
  },
  heroGold: {
    color: '#F2C744',
    fontFamily: 'serif',
    fontSize: 27,
    fontWeight: '700',
    fontStyle: 'italic',
    textShadowColor: '#9B6C25',
    textShadowRadius: 12
  },
  heroSubtitle: {
    color: '#B5A27D',
    fontSize: 8,
    letterSpacing: 2,
    marginTop: 10
  },
  dashboardHeading: {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  marginBottom: 8,
},
monthFilter: {
  flexDirection: 'row',
  alignItems: 'center',
  backgroundColor: '#1A1711',
  borderWidth: 1,
  borderColor: '#D6B36A',
  borderRadius: 20,
  paddingVertical: 0,
  paddingHorizontal: 9,
},
monthFilterText: {
  color: '#F0D9A2',
  fontSize: 10,
  fontWeight: '700',
},
monthArrow: {
  color: '#FFD34F',
  fontSize: 14,
  marginLeft: 5,
},
pageTitle: {
    color: '#FFFFFF',
    fontSize: 23,
    fontWeight: '900',
    marginBottom: 16,
    letterSpacing: 0.3
  },
  statGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 11
  },
 dashboardStatGrid: {
  width: '100%',
  alignSelf: 'center',
},
 dashboardStat: {
  minHeight: 112,
  paddingVertical: 10,
  paddingHorizontal: 4,
  borderRadius: 16,
},
 dashboardStatLabel: {
  fontSize: 11,
  marginBottom: 4,
 },
 dashboardStatValue: {
  fontSize: 18,
  marginTop: 7,
 },
 stat: {
  flex: 1,
  minWidth: 0,
  borderWidth: 1.5,
  borderRadius: 4,
  padding: 12,
  minHeight: 112,
  justifyContent: 'center',
  alignItems: 'center',
  elevation: 10,
  shadowOffset: { width: 0, height: 0 },
  shadowOpacity: 0.8,
  shadowRadius: 13,
},
  statLabel: {
  color: '#E2C98F',
  fontSize: 10,
  fontWeight: '800',
  letterSpacing: 0.8,
  marginBottom: 5
},
  statValue: {
  color: '#F5D99A',
  fontSize: 21,
  fontWeight: '900',
  marginTop: 8,
  letterSpacing: 0.3
},
  hint: {
  color: '#C4B99F',
  fontSize: 10,
  marginTop: 7,
  lineHeight: 15
},
  dashboardPanel: {
  padding: 13,
  marginBottom: 8,
},
  dashboardPanelTitle: {
  marginBottom: 7,
},
  expensesPanel: {
  paddingVertical: 4,
},
  compactRow: {
  paddingVertical: 6,
},
  panel: {
    backgroundColor: '#161519',
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#6A542B',
    padding: 14,
    marginBottom: 10,
    elevation: 1
  }, 
  panelTitle: {
    color: '#E7C783', fontSize: 11, fontWeight: '800',
    letterSpacing: 0.7, marginBottom: 10
  }, 
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderColor: '#29251D',
    gap: 8
  },
  rowTitle: {
    color: '#F5F0E7',
    fontSize: 12,
    fontWeight: '700'
  },
  rowDetail: {
    color: '#AAA08E',
    fontSize: 10,
    marginTop: 4
  },
  rowAmount: {
    color: '#EBC779',
    fontSize: 12,
    fontWeight: '900'
  },
  arrow: {
    color: '#EBC779',
    fontSize: 20
  },
  button: {
  backgroundColor: '#D6B36A', borderRadius: 12,
  paddingVertical: 13, paddingHorizontal: 16,
  alignItems: 'center', marginVertical: 6, elevation: 1
}, 
  buttonText: {
    color: '#17120A',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.5
  },
  buttonSecondary: {
    backgroundColor: '#211B11',
    borderWidth: 1,
    borderColor: '#A17B3C'
  },
  buttonSecondaryText: {
    color: '#F0D69E'
  },
  buttonDanger: {
    backgroundColor: '#572727'
  },
  field: {
    marginBottom: 13,
    flex: 1
  },
  label: {
    color: '#D8C69F',
    fontSize: 10,
    fontWeight: '700',
    marginBottom: 7
  },
  input: {
    backgroundColor: '#0D0D0D', borderWidth: 1,
    borderColor: '#51452F', borderRadius: 10,
    color: '#FFFFFF', paddingHorizontal: 12,
    paddingVertical: 12, fontSize: 13, marginBottom: 8
  }, 
  twoCols: {
    flexDirection: 'row',
    gap: 10
  },
  segments: {
    flexDirection: 'row',
    backgroundColor: '#0B0B0B',
    borderRadius: 25,
    borderWidth: 1,
    borderColor: '#65502E',
    padding: 4,
    marginBottom: 14
  },
  segment: {
    flex: 1,
    paddingVertical: 11,
    alignItems: 'center',
    borderRadius: 22
  },
  segmentActive: {
    backgroundColor: '#D9B66D',
    elevation: 3
  },
  segmentText: {
    color: '#E8DFCD',
    fontSize: 10,
    fontWeight: '700'
  },
  segmentTextActive: {
    color: '#17120A',
    fontWeight: '900'
  },
  dashboardChart: {
    backgroundColor: '#0B0B0B',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#49391F',
    paddingHorizontal: 8,
    paddingTop: 10,
    paddingBottom: 4,
    marginTop: 6
  },
  dashboardChartLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    marginTop: -2
  },
  chartLegendLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 10
  },
  chartLegendDot: {
    color: '#F0CF83',
    fontSize: 13
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 9
  },
  quickAction: {
    width: '48%',
    minHeight: 82,
    backgroundColor: '#17130D',
    borderWidth: 1,
    borderColor: '#806334',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
    shadowColor: '#D6AD60',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 3
  },
  quickActionIcon: {
    color: '#F0CF83',
    fontSize: 25,
    marginBottom: 5
  },
  quickActionLabel: {
    color: '#FFF5DF',
    fontSize: 10,
    fontWeight: '800',
    textAlign: 'center'
  },
  chart: {
  minHeight: 195,
  paddingTop: 14,
  paddingBottom: 8,
  backgroundColor: '#15130F',
  borderRadius: 4,
  borderWidth: 1,
  borderColor: '#5E4929',
  paddingHorizontal: 10,
  marginTop: 8
},
  chartBars: {
    height: 140,
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-around'
  },
  chartColumn: {
    flex: 1,
    alignItems: 'center'
  },
  chartBarArea: {
    flex: 1,
    width: '70%',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center'
  },
  chartLabel: {
    color: '#D5CEBD',
    fontSize: 9,
    marginTop: 7
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 11
  },
  legendText: {
    color: '#C6BDAA',
    fontSize: 9
  },
  empty: {
  color: '#D6C7A8',
  fontSize: 11,
  paddingVertical: 16,
  paddingHorizontal: 10,
  lineHeight: 19,
  textAlign: 'center'
},
  itemCard: {
  backgroundColor: '#15130F',
  borderRadius: 4,
  borderWidth: 1,
  borderColor: '#806334',
  padding: 14,
  marginBottom: 8,
  elevation: 4,
  shadowColor: '#D6AD60',
  shadowOffset: { width: 0, height: 0 },
  shadowOpacity: 0.14,
  shadowRadius: 8
},
  inlineButtons: {
    flexDirection: 'row',
    gap: 22,
    paddingVertical: 9
  },
  actionText: {
    color: '#EBC779',
    fontWeight: '900',
    fontSize: 11
  },
  deleteText: {
    color: '#F08080',
    fontWeight: '800',
    fontSize: 11,
    paddingVertical: 8
  },
  platformCard: {
    backgroundColor: '#171717',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#493B27',
    paddingHorizontal: 10,
    marginBottom: 8
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#211B11',
    borderRadius: 20,
    marginRight: 7,
    borderWidth: 1,
    borderColor: '#806334',
    marginBottom: 8
  },
  chipActive: {
    backgroundColor: '#5B4520',
    borderColor: '#F0CF83'
  },
  chipText: {
    color: '#FFF0C8',
    fontSize: 10,
    fontWeight: '700'
  },
  botIntro: { backgroundColor: '#171512', borderWidth: 1, borderColor: '#594727', borderRadius: 16, padding: 16, marginBottom: 10 },
  botEyebrow: { color: '#D6B36A', fontSize: 10, fontWeight: '900', letterSpacing: 1.5 },
  botHeadline: { color: '#FFF5DF', fontSize: 21, fontWeight: '900', marginTop: 8 },
  botDescription: { color: '#B9B0A0', fontSize: 12, lineHeight: 18, marginTop: 6 },
  botStatusRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderTopWidth: 1, borderColor: '#29251D', gap: 10 },
  botStatusDot: { width: 9, height: 9, borderRadius: 5 },
  botStatusTitle: { color: '#F5F0E7', fontSize: 12, fontWeight: '800' },
  botStatusDetail: { color: '#AAA08E', fontSize: 10, lineHeight: 15, marginTop: 3 },
  botStatusTag: { fontSize: 8, fontWeight: '900', letterSpacing: 0.5 },
  botFootnote: { color: '#8F8779', fontSize: 9, lineHeight: 14, marginTop: 8 },
  botCommand: { paddingVertical: 11, borderTopWidth: 1, borderColor: '#29251D' },
  botCommandName: { color: '#F0CF83', fontSize: 13, fontWeight: '900' },
  botCommandDetail: { color: '#AAA08E', fontSize: 11, lineHeight: 16, marginTop: 4 },
  
bottomNavFrame: {
  minHeight: 68,
  flexDirection: 'row',
  backgroundColor: '#080807',
  borderWidth: 1,
  borderColor: '#594727',
  borderRadius: 18,
  marginHorizontal: 10,
  marginBottom: 12,
  paddingVertical: 6,
  paddingHorizontal: 2,
  justifyContent: 'space-around',
  alignItems: 'center',
  elevation: 8,
  shadowColor: '#000000', shadowOpacity: 0.2, shadowRadius: 5,
},
navHideButton: {
  width: 24,
  height: 48,
  alignItems: 'center',
  justifyContent: 'center',
  borderLeftWidth: 1,
  borderLeftColor: '#6E542A',
  marginLeft: 2,
},
bottomNavHandle: {
  alignSelf: 'flex-end',
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: '#080807',
  borderWidth: 1.5,
  borderColor: '#D6AD60',
  borderRadius: 18,
  marginHorizontal: 14,
  marginBottom: 46,
  paddingHorizontal: 10,
  paddingVertical: 5,
  minWidth: 64,
  elevation: 12,
  shadowColor: '#FFD45E',
  shadowOffset: { width: 0, height: 0 },
  shadowOpacity: 0.45,
  shadowRadius: 9,
},
navToggleText: {
  color: '#F0CF83',
  fontSize: 16,
  fontWeight: '700',
  lineHeight: 18,
},
navHandleLabel: {
  color: '#F0CF83',
  fontSize: 7,
  fontWeight: '700',
  letterSpacing: 0.7,
  marginLeft: 4,
},
navItemBase: {
  flex: 1,
  minWidth: 0,
  alignItems: 'center',
  justifyContent: 'center',
  paddingVertical: 6,
  marginHorizontal: 2,
  borderRadius: 15,
},

navItemActiveBox: {
  backgroundColor: '#292014',
  borderWidth: 1,
  borderColor: '#FFD45E',
  shadowColor: '#FFD45E',
  shadowOpacity: 0.45,
  shadowRadius: 8,
  elevation: 6,
},

navLabelBase: {
  color: '#FFFFFF',
  fontSize: 9,
  marginTop: 4,
  fontWeight: '600',
},

navLabelActive: {
  color: '#FFD45E',
  fontWeight: 'bold',
},
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  navIcon: {
    color: '#A9A295',
    fontSize: 19
  },
  navLabel: {
    color: '#A9A295',
    fontSize: 8,
    marginTop: 5,
    fontWeight: '700'
  },
  navSelected: {
    color: '#F0CF83',
    fontWeight: '900',
    textShadowColor: '#B88636',
    textShadowRadius: 8
  },

  referenceHero:{minHeight:208,marginHorizontal:-16,marginTop:-12,marginBottom:12,paddingHorizontal:20,paddingTop:12,paddingBottom:8,backgroundColor:'#050505',overflow:'hidden'},
  referenceHeroTop:{height:88,flexDirection:'row',alignItems:'center',zIndex:2},
  referenceHeroTitle:{color:'#FFFFFF',fontSize:29,fontWeight:'900',letterSpacing:-0.8},
  referenceHeroSubtitle:{color:'#F0C45B',fontSize:19,fontWeight:'800'},
  referenceSettings:{width:48,height:48,borderRadius:24,borderWidth:2,borderColor:'#E8B94F',alignItems:'center',justifyContent:'center',marginLeft:5},
  referenceTaglineRow:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9,marginTop:14},
  referenceTaglineLine:{height:1.5,flex:1,backgroundColor:'#D6AD60'},
  referenceTagline:{color:'#F0C45B',fontSize:10,fontWeight:'900',letterSpacing:2.5},
  referenceStats:{flexDirection:'row',gap:8,marginBottom:12},
  referenceStat:{flex:1,minWidth:0,minHeight:132,borderRadius:17,borderWidth:1.5,borderColor:'#C08B2A',paddingVertical:10,paddingHorizontal:5,alignItems:'center',justifyContent:'center',shadowColor:'#D6AD60',shadowOpacity:0.22,shadowRadius:8,elevation:4},
  referenceStatLabel:{color:'#FFFFFF',fontSize:11,fontWeight:'800',marginTop:4},
  referenceStatValue:{color:'#FFFFFF',fontSize:19,fontWeight:'900',marginTop:7,maxWidth:'100%'},
  referenceStatBadge:{color:'#F7D36E',fontSize:8,fontWeight:'900',marginTop:7,backgroundColor:'#3B2A0B',borderWidth:1,borderColor:'#8B671D',borderRadius:18,paddingHorizontal:9,paddingVertical:5,overflow:'hidden'},
  referenceStockCard:{backgroundColor:'#0D0C0B',borderWidth:1.5,borderColor:'#6C5126',borderRadius:22,padding:13,marginBottom:12,shadowColor:'#D6AD60',shadowOpacity:0.12,shadowRadius:8,elevation:2},
  referenceSectionHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:10},
  referenceSectionHeadLeft:{flexDirection:'row',alignItems:'center',gap:10},
  referenceSectionIcon:{color:'#F0C45B',fontSize:28,fontWeight:'800'},
  referenceSectionTitle:{color:'#FFFFFF',fontSize:20,fontWeight:'900',letterSpacing:-0.4},
  referenceSectionLink:{color:'#EDE8DE',fontSize:12,fontWeight:'700'},
  referenceProductThumb:{width:78,height:88,borderRadius:13,overflow:'hidden',backgroundColor:'#E6E0D7'},
  referenceProductImage:{width:'100%',height:'100%'},
  referenceProductPlaceholder:{flex:1,alignItems:'center',justifyContent:'center',backgroundColor:'#17130D'},
  referenceAddThumb:{width:78,height:88,borderRadius:13,borderWidth:1.5,borderColor:'#5A472B',backgroundColor:'#100F0D',alignItems:'center',justifyContent:'center'},
  referenceAddText:{color:'#F0C45B',fontSize:11,fontWeight:'800'},
  referenceRecentGrid:{flexDirection:'row',gap:9,marginBottom:12},
  referenceRecentCard:{flex:1,minWidth:0,backgroundColor:'#0D0C0B',borderWidth:1.5,borderColor:'#6C5126',borderRadius:20,padding:10},
  referenceRecentHeading:{flexDirection:'row',alignItems:'center',gap:7,marginBottom:9},
  referenceRecentIcon:{color:'#F0C45B',fontSize:22,fontWeight:'900'},
  referenceRecentTitle:{color:'#FFFFFF',fontSize:14,fontWeight:'900',flexShrink:1},
  referenceRecentBody:{flexDirection:'row',alignItems:'center',gap:8,minHeight:84},
  referenceRecentImage:{width:70,height:82,borderRadius:12,backgroundColor:'#E8E2D9'},
  referenceRecentImageFallback:{width:70,height:82,borderRadius:12,backgroundColor:'#17130D',alignItems:'center',justifyContent:'center'},
  referenceRecentName:{color:'#FFFFFF',fontSize:12,fontWeight:'700',lineHeight:16},
  referenceRecentPrice:{color:'#F0C45B',fontSize:19,fontWeight:'900',marginTop:4},
  referenceRecentDate:{color:'#C4BDAF',fontSize:9,marginTop:5},
  referenceEmpty:{color:'#AAA08E',fontSize:10,lineHeight:15,paddingVertical:12},
  referencePill:{borderWidth:1.5,borderColor:'#E5B63E',borderRadius:22,paddingVertical:7,paddingHorizontal:5,marginTop:9,alignItems:'center'},
  referencePillText:{color:'#F5CD63',fontSize:10,fontWeight:'900',textAlign:'center'},
  referenceAnalytics:{backgroundColor:'#0D0C0B',borderWidth:1.5,borderColor:'#76571F',borderRadius:21,padding:12,marginBottom:13,overflow:'hidden'},
  referenceAnalyticsHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  referencePeriodButton:{flexDirection:'row',alignItems:'center',gap:8,borderRadius:20,borderWidth:1,borderColor:'#82765F',paddingHorizontal:10,paddingVertical:5,backgroundColor:'#101010'},
  referencePeriodText:{color:'#FFFFFF',fontSize:11,fontWeight:'800'},
  referencePeriodMenu:{position:'absolute',top:34,right:0,minWidth:125,backgroundColor:'#080807',borderWidth:1,borderColor:'#D6B36A',borderRadius:12,padding:5,zIndex:50,elevation:20},
  referencePeriodOption:{paddingHorizontal:9,paddingVertical:9,borderRadius:8,backgroundColor:'#17130C',marginBottom:3},
  referenceDashboardHeading:{marginTop:3,marginBottom:8,paddingHorizontal:3},
  referenceDashboardHeadingText:{color:'#FFFFFF',fontSize:18,fontWeight:'900'},
  referenceDashboardCaption:{color:'#A99F8D',fontSize:10,marginTop:3},
});
