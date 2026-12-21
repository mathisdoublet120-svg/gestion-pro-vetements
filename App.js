
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text,
  TextInput, TouchableOpacity, View, Platform
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path, Defs, LinearGradient as SvgGradient, Stop, G, Circle } from 'react-native-svg';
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
  suppliers: []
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

const csv = x =>
  '"' + String(x ?? '').replace(/"/g, '""') + '"';

function Button({ title, onPress, secondary = false, danger = false }) {
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      style={[
        styles.button,
        secondary && styles.buttonSecondary,
        danger && styles.buttonDanger
      ]}
    >
      <Text style={[
        styles.buttonText,
        secondary && styles.buttonSecondaryText
      ]}>
        {title}
      </Text>
    </TouchableOpacity>
  );
}

function Field({ label, value, onChange, keyboardType = 'default', placeholder }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={String(value ?? '')}
        onChangeText={onChange}
        keyboardType={keyboardType}
        placeholder={placeholder || label}
        placeholderTextColor="#777"
        style={styles.input}
      />
    </View>
  );
}

function Panel({ title, children }) {
  return (
    <View style={styles.panel}>
      <Text style={styles.panelTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Stat({ label, value, color = GOLD, hint, trend, compact = false }) {
  const isSales = label === 'Ventes';
  const mainColor = isSales ? '#43D58A' : '#E8BD68';

  return (
    <LinearGradient
      colors={isSales
        ? ['#10271D', '#1B5236', '#10271D']
        : ['#21190F', '#59401D', '#21190F']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.stat, compact && styles.statCompact, {
        borderColor: mainColor,
        borderWidth: 1.5,
        shadowColor: mainColor,
        shadowOpacity: 0.75,
        shadowRadius: 12,
        elevation: 8,
      }]}
    >
      <Svg width={compact ? "34" : "48"} height={compact ? "34" : "48"} viewBox="0 0 32 32" style={{ marginBottom: compact ? 3 : 8 }}>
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

      <Text style={[styles.statLabel, {
        color: '#FFFFFF',
        textAlign: 'center',
        ...(compact ? { fontSize: 10, lineHeight: 12, marginBottom: 2 } : {}),
      }]}>
        {label}
      </Text>

      <Text
        adjustsFontSizeToFit
        numberOfLines={1}
        style={[styles.statValue, {
          color: '#FFFFFF',
          textAlign: 'center',
          ...(compact ? { fontSize: 20, marginTop: 2 } : {}),
        }]}
      >
        {value}
      </Text>

      {trend !== undefined && trend !== null && (
        <View style={[
          styles.trendBadge,
          compact && { marginTop: 3, paddingVertical: 2, paddingHorizontal: 7 },
          trend < 0 && styles.trendBadgeNegative
        ]}>
          <Text style={[
            styles.trendArrow,
            trend < 0 && styles.trendArrowNegative
          ]}>{trend >= 0 ? '↑' : '↓'}</Text>
          <Text style={[
            styles.trendText,
            trend < 0 && styles.trendTextNegative
          ]}>
            {Math.abs(trend).toFixed(1).replace('.', ',')}%
          </Text>
        </View>
      )}
      {!!hint && <Text style={styles.hint}>{hint}</Text>}
    </LinearGradient>
  );
}

function Row({ title, detail, amount, onPress, color = GOLD }) {
  return (
    <TouchableOpacity
      activeOpacity={onPress ? 0.7 : 1}
      onPress={onPress}
      style={styles.row}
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
      <View style={styles.chartBars}>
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
    y: 112 - (value / max) * 88
  }));
  const linePath = points.map((point, index) =>
    `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`
  ).join(' ');
  const areaPath = points.length
    ? `${linePath} L ${points[points.length - 1].x} 116 L ${points[0].x} 116 Z`
    : '';
  return (
    <View style={styles.dashboardChart}>
      <Svg width="100%" height="142" viewBox="0 0 320 142">
        {[24, 46, 68, 90, 116].map(y => (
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
  const GOLD = '#FFD34F';

  const glow = {
    shadowColor: '#FFC400',
    shadowOpacity: 1,
    shadowRadius: 18,
    elevation: 15,
  };

  const line = {
    position: 'absolute',
    borderColor: GOLD,
    borderWidth: 3,
    ...glow,
  };

  return (
    <View style={{
      alignItems: 'center',
      marginTop: 18,
      marginBottom: 26,
    }}>
      <View style={{
        width: 90,
        height: 76,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 9,
      }}>
                {type === 'Ventes' && <>
          {/* Poignée du caddie */}
          <View style={[line, {
            width: 17,
            height: 3,
            left: 9,
            top: 20,
            borderWidth: 0,
            backgroundColor: GOLD,
          }]} />

          {/* Barre reliant la poignée au panier */}
          <View style={[line, {
            width: 3,
            height: 10,
            left: 23,
            top: 20,
            borderWidth: 0,
            backgroundColor: GOLD,
          }]} />

          {/* Bord supérieur du panier */}
          <View style={[line, {
            width: 49,
            height: 3,
            left: 25,
            top: 27,
            borderWidth: 0,
            backgroundColor: GOLD,
          }]} />

          {/* Côté gauche du panier */}
          <View style={[line, {
            width: 3,
            height: 27,
            left: 27,
            top: 28,
            borderWidth: 0,
            backgroundColor: GOLD,
            transform: [{ rotate: '-13deg' }],
          }]} />

          {/* Côté droit du panier */}
          <View style={[line, {
            width: 3,
            height: 27,
            left: 70,
            top: 28,
            borderWidth: 0,
            backgroundColor: GOLD,
            transform: [{ rotate: '13deg' }],
          }]} />

          {/* Fond du panier */}
          <View style={[line, {
            width: 38,
            height: 3,
            left: 31,
            top: 53,
            borderWidth: 0,
            backgroundColor: GOLD,
          }]} />

          {/* Structure basse du caddie */}
          <View style={[line, {
            width: 3,
            height: 12,
            left: 66,
            top: 52,
            borderWidth: 0,
            backgroundColor: GOLD,
            transform: [{ rotate: '-25deg' }],
          }]} />

          {/* Roue gauche vide */}
          <View style={[line, {
            width: 11,
            height: 11,
            left: 35,
            top: 65,
            borderRadius: 10,
            borderWidth: 3,
            backgroundColor: 'transparent',
          }]} />

          {/* Roue droite vide */}
          <View style={[line, {
            width: 11,
            height: 11,
            left: 65,
            top: 65,
            borderRadius: 10,
            borderWidth: 3,
            backgroundColor: 'transparent',
          }]} />
        </>}

               {type === 'Analyse' && <>
          {/* Barre verticale gauche */}
          <View style={[line, {
            width: 5,
            height: 25,
            left: 25,
            top: 39,
            borderRadius: 3,
          }]} />

          {/* Barre verticale centrale */}
          <View style={[line, {
            width: 5,
            height: 39,
            left: 38,
            top: 25,
            borderRadius: 3,
          }]} />

          {/* Barre verticale droite */}
          <View style={[line, {
            width: 5,
            height: 31,
            left: 51,
            top: 33,
            borderRadius: 3,
          }]} />
        </>}

               {type === 'Stock' && <>
          {/* Contour de la boîte */}
          <View style={[line, {
            width: 52,
            height: 40,
            left: 19,
            top: 27,
            borderRadius: 3,
            borderWidth: 3,
            backgroundColor: 'transparent',
          }]} />

          {/* Couvercle de la boîte */}
          <View style={[line, {
            width: 56,
            height: 12,
            left: 17,
            top: 17,
            borderRadius: 2,
            borderWidth: 3,
            backgroundColor: 'transparent',
          }]} />

          {/* Ligne centrale verticale */}
          <View style={[line, {
            width: 3,
            height: 38,
            left: 44,
            top: 28,
            borderWidth: 0,
            backgroundColor: GOLD,
          }]} />

          {/* Ligne horizontale du couvercle */}
          <View style={[line, {
            width: 54,
            height: 3,
            left: 18,
            top: 27,
            borderWidth: 0,
            backgroundColor: GOLD,
          }]} />
        </>}

        {type === 'Achats' && <>
          <View style={[line, {
            width: 48, height: 43, left: 21, top: 25,
            borderRadius: 5,
          }]} />
          <View style={[line, {
            width: 25, height: 22, left: 32, top: 10,
            borderBottomWidth: 0,
            borderTopLeftRadius: 15,
            borderTopRightRadius: 15,
          }]} />
        </>}

        {type === 'Contacts' && <>
          <View style={[line, {
            width: 23, height: 23, left: 34, top: 7,
            borderRadius: 20,
          }]} />
          <View style={[line, {
            width: 55, height: 31, left: 18, top: 39,
            borderTopLeftRadius: 30,
            borderTopRightRadius: 30,
            borderBottomWidth: 0,
          }]} />
        </>}
      </View>

      <Text style={{
        color: '#FFFFFF',
        fontSize: 21,
        fontWeight: '900',
        letterSpacing: 3,
        textShadowColor: '#FFFFFF',
        textShadowRadius: 8,
      }}>
        {title.toUpperCase()}
      </Text>
    </View>
  );
}
export default function App() {
  const [db, setDb] = useState(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState('Accueil');

const [selectedPeriod, setSelectedPeriod] = useState('Ce mois');
const [showPeriodMenu, setShowPeriodMenu] = useState(false);

  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState('Mensuel');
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
    supplier: ''
  });

  const [saleForm, setSaleForm] = useState({
    productId: '',
    qty: '1',
    price: '',
    fees: '0',
    platform: 'Vinted',
    customer: ''
  });

  const [purchaseForm, setPurchaseForm] = useState({
    productId: '',
    qty: '1',
    cost: '',
    supplier: ''
  });
  const [purchaseMode, setPurchaseMode] = useState('choice');

  const [expenseForm, setExpenseForm] = useState({
    label: '',
    amount: '0'
  });

  const [editingProductId, setEditingProductId] = useState(null);
  const [editingSaleId, setEditingSaleId] = useState(null);

  const [directoryForm, setDirectoryForm] = useState({
    name: '',
    type: 'Fournisseur',
    phone: '',
    email: '',
    notes: ''
  });

  useEffect(() => {
    const load = async () => {
      try {
        const raw = await AsyncStorage.getItem(STORE);
        if (raw) {
          const parsed = JSON.parse(raw);
          setDb({
            ...EMPTY,
            ...parsed,
            products: parsed.products || [],
            sales: parsed.sales || [],
            purchases: parsed.purchases || [],
            expenses: parsed.expenses || [],
            customers: parsed.customers || [],
            suppliers: parsed.suppliers || []
          });
        }
      } catch (e) {
        Alert.alert('Erreur', 'Impossible de lire les données enregistrées.');
      } finally {
        setLoaded(true);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (loaded) {
      AsyncStorage.setItem(STORE, JSON.stringify(db)).catch(() =>
        Alert.alert('Erreur', 'La sauvegarde locale a échoué.')
      );
    }
  }, [db, loaded]);

  const products = db.products || [];
  const sales = db.sales || [];
  const purchases = db.purchases || [];
  const expenses = db.expenses || [];

  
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

// Comparaison avec la période précédente de même durée.
// Aucun pourcentage n'est affiché lorsqu'il n'existe pas de base comparable.
const comparisonPeriod = (() => {
  const now = new Date();
  if (selectedPeriod === 'Ce mois') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 1);
    return { start, end };
  }
  if (selectedPeriod === 'Mois dernier') {
    const start = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    const end = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return { start, end };
  }
  if (selectedPeriod === 'Cette année') {
    return {
      start: new Date(now.getFullYear() - 1, 0, 1),
      end: new Date(now.getFullYear(), 0, 1)
    };
  }
  return null;
})();

const isInComparisonPeriod = (dateValue) => {
  if (!comparisonPeriod) return false;
  const date = new Date(dateValue || today());
  return !isNaN(date.getTime()) &&
    date >= comparisonPeriod.start &&
    date < comparisonPeriod.end;
};
const previousSales = comparisonPeriod ? sales.filter(s => isInComparisonPeriod(s.date)) : [];
const previousExpenses = comparisonPeriod ? expenses.filter(e => isInComparisonPeriod(e.date)) : [];
const previousRevenue = previousSales.reduce((sum, x) => sum + val(x.qty) * val(x.price), 0);
const previousCogs = previousSales.reduce((sum, x) => sum + val(x.qty) * val(x.cost), 0);
const previousFees = previousSales.reduce((sum, x) => sum + val(x.fees), 0);
const previousOtherExpenses = previousExpenses.reduce((sum, x) => sum + val(x.amount), 0);
const previousProfit = previousRevenue - previousCogs - previousFees - previousOtherExpenses;
const percentChange = (current, previous) =>
  previous > 0 ? ((current - previous) / previous) * 100 : null;
const revenueTrend = percentChange(revenue, previousRevenue);
const salesTrend = percentChange(dashboardSales.length, previousSales.length);
const profitTrend = previousProfit > 0
  ? percentChange(netProfit, previousProfit)
  : null;

  const stockQty = products.reduce((s, p) => s + val(p.qty), 0);
  const stockValue = products.reduce((s, p) => s + val(p.qty) * val(p.buy), 0);
  const soldQty = sales.reduce((s, x) => s + val(x.qty), 0);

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

    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

      return {
        key,
        label: d.toLocaleDateString('fr-FR', { month: 'short' }),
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

    return Array.from({ length: 5 }, (_, i) => {
      const year = String(currentYear - 4 + i);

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
    salesPlatform === 'Toutes' || (s.platform || 'Vinted') === salesPlatform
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
      supplier: ''
    });
  };

  const addProduct = () => {
    if (!productForm.name.trim() || val(productForm.qty) <= 0 ||
        val(productForm.buy) < 0 || val(productForm.sell) < 0) {
      return Alert.alert('Informations incorrectes',
        'Indique un nom, une quantité positive et des prix valides.');
    }

    const item = {
      id: uid(),
      ...productForm,
      qty: val(productForm.qty),
      buy: val(productForm.buy),
      sell: val(productForm.sell),
      created: today()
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
      supplier: p.supplier || ''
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
            sell: val(productForm.sell)
          }
        : p)
    }));

    resetProductForm();
    setTab('Stock');
    Alert.alert('Article modifié', 'Les changements ont été enregistrés.');
  };

  const deleteProduct = p => {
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

    if (!p || qty <= 0 || qty > p.qty) {
      return Alert.alert('Stock insuffisant',
        'Choisis un article disponible et une quantité valide.');
    }
    if (price <= 0 || fees < 0) {
      return Alert.alert('Erreur', 'Vérifie le prix et les frais.');
    }

    const sale = {
      id: uid(),
      date: today(),
      productId: p.id,
      product: p.name,
      brand: p.brand,
      size: p.size,
      color: p.color,
      qty,
      price,
      cost: val(p.buy),
      fees,
      platform: saleForm.platform || 'Vinted',
      customer: saleForm.customer || ''
    };

    setDb(d => ({
      ...d,
      sales: [sale, ...d.sales],
      products: d.products.map(x =>
        x.id === p.id ? { ...x, qty: x.qty - qty } : x
      )
    }));

    setSaleForm({
      productId: '',
      qty: '1',
      price: '',
      fees: '0',
      platform: 'Vinted',
      customer: ''
    });
    setTab('Ventes');
    Alert.alert('Vente enregistrée', 'Le stock a été actualisé.');
  };

  const startEditSale = sale => {
    setEditingSaleId(sale.id);
    setSaleForm({
      productId: sale.productId,
      qty: String(sale.qty),
      price: String(sale.price),
      fees: String(sale.fees || 0),
      platform: sale.platform || 'Vinted',
      customer: sale.customer || ''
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
      platform: 'Vinted',
      customer: ''
    });
    setTab('Ventes');
  };

  const updateSale = () => {
    const old = sales.find(s => s.id === editingSaleId);
    const p = products.find(x => x.id === saleForm.productId);
    const qty = val(saleForm.qty);
    const price = val(saleForm.price);
    const fees = val(saleForm.fees);

    if (!old || !p || qty <= 0 || price <= 0 || fees < 0) {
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
      platform: saleForm.platform,
      customer: saleForm.customer
    };

    setDb(d => ({
      ...d,
      sales: d.sales.map(s => s.id === old.id ? updated : s),
      products: d.products.map(item => {
        if (item.id === old.productId && item.id === p.id) {
          return { ...item, qty: item.qty + old.qty - qty };
        }
        if (item.id === old.productId) {
          return { ...item, qty: item.qty + old.qty };
        }
        if (item.id === p.id) {
          return { ...item, qty: item.qty - qty };
        }
        return item;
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
          products: d.products.map(p =>
            p.id === sale.productId
              ? { ...p, qty: val(p.qty) + val(sale.qty) }
              : p
          )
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
      sell: val(productForm.sell), created: today()
    };
    const purchase = {
      id: uid(), date: today(), productId: product.id,
      product: product.name, brand: product.brand, size: product.size,
      color: product.color, qty, cost,
      supplier: product.supplier || '', total: qty * cost
    };
    setDb(d => ({ ...d, products: [product, ...d.products], purchases: [purchase, ...d.purchases] }));
    resetProductForm();
    setPurchaseForm({ productId: '', qty: '1', cost: '', supplier: '' });
    setPurchaseMode('choice');
    setTab('Achats');
    Alert.alert('Achat enregistré', 'Le nouvel article a été créé et ajouté au stock.');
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
      date: today(),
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
          ? { ...x, qty: val(x.qty) + qty, buy: cost }
          : x
      )
    }));

    setPurchaseForm({ productId: '', qty: '1', cost: '', supplier: '' });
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
        date: today(),
        label: expenseForm.label,
        amount: val(expenseForm.amount)
      }, ...d.expenses]
    }));
    setExpenseForm({ label: '', amount: '0' });
  };

  const addDirectoryEntry = () => {
    if (!directoryForm.name.trim()) {
      return Alert.alert('Erreur', 'Indique un nom.');
    }
    const item = { id: uid(), ...directoryForm };
    const key = directoryForm.type === 'Fournisseur'
      ? 'suppliers' : 'customers';

    setDb(d => ({ ...d, [key]: [item, ...(d[key] || [])] }));
    setDirectoryForm({
      name: '',
      type: directoryForm.type,
      phone: '',
      email: '',
      notes: ''
    });
    Alert.alert('Contact ajouté', 'Le contact a été enregistré.');
  };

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

  const nav = [
  ['Accueil', '⌂'],
  ['Ventes', '🛒'],
  ['Stock', '📦'],
  ['Achats', '🧺'],
  ['Contacts', '♙'],
  ['Analyse', '▂▄▆']
];

  if (!loaded) {
    return (
      <SafeAreaView style={styles.root}>
        <Text style={styles.loading}>GESTION PRO</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" backgroundColor={BG} />

      

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        
{tab === 'Accueil' && <>
    <View style={styles.hero}>

<Svg
  width="100%"
  height="205"
  viewBox="0 0 360 205"
  style={{ position: 'absolute', top: 0, left: 0 }}
>
  <Defs>
    <SvgGradient id="auroraGold" x1="0" y1="0" x2="1" y2="0">
      <Stop offset="0" stopColor="#8B5B12" stopOpacity="0" />
      <Stop offset="0.28" stopColor="#B77A1D" stopOpacity="0.65" />
      <Stop offset="0.58" stopColor="#FFE7A0" stopOpacity="1" />
      <Stop offset="0.82" stopColor="#D99A28" stopOpacity="0.75" />
      <Stop offset="1" stopColor="#D99A28" stopOpacity="0" />
    </SvgGradient>
    <SvgGradient id="auroraShadow" x1="0" y1="0" x2="1" y2="0">
      <Stop offset="0" stopColor="#8A5A10" stopOpacity="0" />
      <Stop offset="0.45" stopColor="#D69B28" stopOpacity="0.28" />
      <Stop offset="0.7" stopColor="#F4C95B" stopOpacity="0.48" />
      <Stop offset="1" stopColor="#8A5A10" stopOpacity="0" />
    </SvgGradient>
    <SvgGradient id="auroraWhite" x1="0" y1="0" x2="1" y2="0">
      <Stop offset="0" stopColor="#FFF7D6" stopOpacity="0" />
      <Stop offset="0.5" stopColor="#FFF7D6" stopOpacity="0.95" />
      <Stop offset="1" stopColor="#FFF7D6" stopOpacity="0" />
    </SvgGradient>
  </Defs>

  {/* Aurore supérieure gauche : grande vague organique, diffuse et lumineuse */}
  <Path d="M-36 116 C8 78 35 25 91 -12 C125 -34 150 -22 180 -7 C137 8 103 29 72 61 C35 99 3 133 -36 155Z"
    fill="url(#auroraShadow)" opacity="0.78" />
  <Path d="M-30 105 C18 66 44 13 99 -17 C128 -33 151 -24 178 -9"
    stroke="#A87522" strokeWidth="34" opacity="0.18" fill="none" strokeLinecap="round" />
  <Path d="M-28 100 C20 61 48 9 102 -20 C130 -35 151 -25 178 -10"
    stroke="url(#auroraGold)" strokeWidth="17" opacity="0.78" fill="none" strokeLinecap="round" />
  <Path d="M-22 105 C23 67 52 17 105 -12 C133 -27 154 -19 174 -7"
    stroke="url(#auroraWhite)" strokeWidth="3.2" opacity="0.9" fill="none" strokeLinecap="round" />
  <Path d="M-16 132 C30 91 63 48 119 14 C154 -7 179 -5 207 8"
    stroke="url(#auroraGold)" strokeWidth="2.2" opacity="0.72" fill="none" strokeLinecap="round" />
  <Path d="M-4 153 C43 111 79 73 135 39 C169 18 198 18 224 30"
    stroke="#D9AC54" strokeWidth="1.2" opacity="0.48" fill="none" strokeLinecap="round" />

  {/* Aurore inférieure droite : ruban ample en S, avec cœur sombre et liserés or */}
  <Path d="M206 222 C250 183 294 169 333 136 C365 109 377 80 394 58 L397 108 C376 137 357 160 326 181 C284 210 251 227 222 241Z"
    fill="url(#auroraShadow)" opacity="0.76" />
  <Path d="M205 222 C249 184 294 168 334 135 C365 109 379 79 395 58"
    stroke="#A87522" strokeWidth="35" opacity="0.17" fill="none" strokeLinecap="round" />
  <Path d="M205 220 C250 182 296 166 335 133 C366 107 380 78 396 57"
    stroke="url(#auroraGold)" strokeWidth="17" opacity="0.82" fill="none" strokeLinecap="round" />
  <Path d="M216 222 C258 188 302 171 341 139 C369 116 383 88 398 68"
    stroke="url(#auroraWhite)" strokeWidth="3" opacity="0.92" fill="none" strokeLinecap="round" />
  <Path d="M190 238 C237 202 279 190 321 160 C354 136 374 111 391 91"
    stroke="url(#auroraGold)" strokeWidth="2.1" opacity="0.72" fill="none" strokeLinecap="round" />
  <Path d="M228 239 C270 211 309 199 346 172 C374 151 391 127 405 108"
    stroke="#E4B85A" strokeWidth="1.2" opacity="0.52" fill="none" strokeLinecap="round" />
</Svg>


  <View style={styles.heroUtilityRow}>
    <View style={{ flex: 1 }} />
    <View style={styles.heroActions}>
      <Svg width="25" height="27" viewBox="0 0 24 26">
        <Path d="M5 18.5h14l-1.8-2.4V10a5.2 5.2 0 0 0-10.4 0v6.1L5 18.5Z" stroke="#F6C943" strokeWidth="1.8" fill="none" strokeLinejoin="round" />
        <Path d="M9.5 21c.7 1.8 4.3 1.8 5 0" stroke="#F6C943" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <Circle cx="18.5" cy="5" r="3" fill="#E33B32" />
      </Svg>
      <Svg width="27" height="27" viewBox="0 0 24 24">
        <Path d="M10 2h4l.6 2.2a8 8 0 0 1 1.7.9l2.1-.8 2 3.5-1.6 1.6a8 8 0 0 1 0 2l1.6 1.6-2 3.5-2.1-.8a8 8 0 0 1-1.7.9L14 19h-4l-.6-2.2a8 8 0 0 1-1.7-.9l-2.1.8-2-3.5 1.6-1.6a8 8 0 0 1 0-2L3.6 8l2-3.5 2.1.8a8 8 0 0 1 1.7-.9L10 2Z" stroke="#F6C943" strokeWidth="1.6" fill="none" strokeLinejoin="round" />
        <Circle cx="12" cy="10.5" r="3" stroke="#F6C943" strokeWidth="1.6" fill="none" />
      </Svg>
    </View>
  </View>

  <View style={styles.heroBrand}>
    <Svg width="132" height="82" viewBox="0 0 132 82">
      <Path d="M66 18 C55 3 65 -2 72 5 C79 12 70 18 66 24 L23 55 Q18 60 26 63 L106 63 Q114 60 108 55 Z"
        stroke="#F6C943" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M26 63 Q66 78 106 63" stroke="#D99D22" strokeWidth="2" fill="none" opacity="0.8" />
      {/* Couronne discrète au-dessus du cintre */}
      <Path d="M54 10 L58 4 L66 10 L74 4 L78 10"
        stroke="#F6C943" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M17 72 C2 58 2 38 14 25 M15 62 C6 59 4 52 5 46 M18 51 C9 47 8 40 11 34 M22 41 C15 35 16 29 20 24"
        stroke="#E8B52F" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <Path d="M115 72 C130 58 130 38 118 25 M117 62 C126 59 128 52 127 46 M114 51 C123 47 124 40 121 34 M110 41 C117 35 116 29 112 24"
        stroke="#E8B52F" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    </Svg>
    <Text style={styles.heroTitle}>Gestion Pro</Text>
    <Text style={styles.heroGold}>Vêtements</Text>
    <View style={styles.heroEmblem}>
      <Text style={styles.heroEmblemText}>❯</Text>
    </View>
  </View>
  </View>
  
<View style={styles.dashboardHeading}>
  <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
    <Svg width="28" height="28" viewBox="0 0 28 28" style={{ marginRight: 9 }}>
      <Path d="M4 23V15h4v8H4Zm8 0V9h4v14h-4Zm8 0V4h4v19h-4Z" fill="#F0CF83" />
    </Svg>
    <Text style={styles.pageTitle}>Tableau de bord</Text>
  </View>

  <View style={{ alignItems: 'flex-end' }}>
    <Svg
      width="108"
      height="30"
      viewBox="0 0 108 30"
      style={{ marginBottom: 2, marginRight: 2 }}
    >
      <Defs>
        <SvgGradient id="monthGlowGold" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#9A681B" stopOpacity="0" />
          <Stop offset="0.48" stopColor="#F4CF78" stopOpacity="1" />
          <Stop offset="1" stopColor="#9A681B" stopOpacity="0" />
        </SvgGradient>
      </Defs>
      <Path d="M5 25 C28 22 40 4 63 5 C79 6 91 14 104 1" stroke="#C18A2B" strokeWidth="7" opacity="0.16" fill="none" strokeLinecap="round" />
      <Path d="M4 24 C28 20 42 3 64 5 C80 6 91 13 105 1" stroke="url(#monthGlowGold)" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <Path d="M15 28 C39 23 50 10 69 11 C83 12 93 17 106 8" stroke="#FFF0C0" strokeWidth="0.9" opacity="0.8" fill="none" strokeLinecap="round" />
    </Svg>
    <TouchableOpacity
      style={styles.monthFilter}
      onPress={() => setShowPeriodMenu(!showPeriodMenu)}
      activeOpacity={0.8}
    >
      <Text style={styles.monthFilterText}>{selectedPeriod}</Text>
      <Text style={styles.monthArrow}>⌄</Text>
    </TouchableOpacity>

    {showPeriodMenu && (
  <View style={{ alignItems: 'flex-end', gap: 7, marginTop: 7 }}>
    {['Ce mois', 'Mois dernier', 'Cette année', 'Tout'].map(item => (
      <TouchableOpacity
        key={item}
        style={[
          styles.monthFilter,
          selectedPeriod === item
            ? {}
            : {
                paddingVertical: 5,
                paddingHorizontal: 9,
                transform: [{ scale: 0.88 }]
              }
        ]}
        onPress={() => {
          setSelectedPeriod(item);
          setShowPeriodMenu(false);
        }}
        activeOpacity={0.8}
      >
        <Text style={styles.monthFilterText}>{item}</Text>
        <Text style={styles.monthArrow}>⌄</Text>
      </TouchableOpacity>
    ))}
  </View>
)}
  </View>
</View>


<View style={styles.statGrid}>
  <Stat label="Chiffre d’affaires" value={euro(revenue)} trend={revenueTrend} compact />
  <Stat label="Ventes" value={dashboardSales.length} trend={salesTrend} compact />
  <Stat label="Bénéfices" value={euro(netProfit)} trend={profitTrend} compact />
</View>

  

  <Panel title="DÉPENSES">
    <Row
      title="Dépenses (Achats)"
      amount={purchasesTotal}
      onPress={() => setTab('Achats')}
    />
  </Panel>

  <Panel title="ÉVOLUTION DU CHIFFRE D’AFFAIRES">
    <DashboardLineChart items={monthlyData} />
    <View style={styles.chartLegendLine}>
      <Text style={styles.chartLegendDot}>●</Text>
      <Text style={styles.legendText}>Chiffre d’affaires</Text>
    </View>
  </Panel>

  <Panel title="ACTIONS RAPIDES">
    <View style={styles.quickActionsGrid}>
      {[
        ['＋', 'Ajouter un achat', 'Achats'],
        ['🛒', 'Enregistrer une vente', 'Ventes'],
        ['▣', 'Gérer le stock', 'Stock'],
        ['⇧', 'Exporter les données', 'Analyse']
      ].map(([icon, label, destination]) => (
        <TouchableOpacity
          key={label}
          style={styles.quickAction}
          activeOpacity={0.82}
          onPress={() => {
            if (destination === 'Achats') setTab('Nouvel achat');
            else if (destination === 'Ventes') {
              setEditingSaleId(null);
              setSaleForm({ productId: '', qty: '1', price: '', fees: '0', platform: 'Vinted', customer: '' });
              setTab('Nouvelle vente');
            } else if (destination === 'Stock') {
              resetProductForm();
              setTab('Stock');
            } else setTab('Analyse');
          }}
        >
          <Text style={styles.quickActionIcon}>{icon}</Text>
          <Text style={styles.quickActionLabel}>{label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  </Panel>

  <Panel title="PATRIMOINE COMMERCIAL">
    <Row
      title="Valeur du stock restant"
      detail={`${products.length} références`}
      amount={stockValue}
    />
    <Row title="Articles en stock" amount={stockQty} />
    <Row title="Articles vendus" amount={soldQty} />
    <Row title="Achats fournisseurs" amount={purchasesTotal} />
    <Row title="Dépenses supplémentaires" amount={otherExpenses} />
  </Panel>

  <Panel title="MEILLEURE PLATEFORME">
    {platformStats.length
      ? <Row
          title={platformStats[0].name}
          detail={`${platformStats[0].transactions} transaction(s)`}
          amount={platformStats[0].revenue}
        />
      : <Text style={styles.empty}>
          Aucune vente enregistrée.
        </Text>}
  </Panel>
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

          <Panel title="INVENTAIRE">
            {products.filter(p =>
              `${p.name} ${p.brand} ${p.size} ${p.color} ${p.ref}`
                .toLowerCase().includes(search.toLowerCase())
            ).length ? products.filter(p =>
              `${p.name} ${p.brand} ${p.size} ${p.color} ${p.ref}`
                .toLowerCase().includes(search.toLowerCase())
            ).map(p => (
              <View key={p.id} style={styles.itemCard}>
                <Row
                  title={`${p.name}${p.brand ? ' · ' + p.brand : ''}`}
                  detail={`${p.category || 'Vêtement'} · Taille ${p.size || '—'} · ${p.color || '—'} · Stock : ${p.qty}`}
                  amount={val(p.qty) * val(p.buy)}
                />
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
      platform: 'Vinted', customer: ''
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
            <Text style={styles.label}>Article</Text>
            <ScrollView horizontal>
              {products.filter(p => p.qty > 0 || p.id === saleForm.productId).map(p => (
                <TouchableOpacity
                  key={p.id}
                  style={[
                    styles.chip,
                    saleForm.productId === p.id && styles.chipActive
                  ]}
                  onPress={() => setSaleForm(x => ({
                    ...x,
                    productId: p.id,
                    price: String(p.sell ?? '')
                  }))}
                >
                  <Text style={styles.chipText}>
                    {p.name} · {p.size} · Stock {p.qty}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <Field label="Quantité vendue" value={saleForm.qty} onChange={v => setSF('qty', v)} keyboardType="numeric" />
            <Field label="Prix unitaire (€)" value={saleForm.price} onChange={v => setSF('price', v)} keyboardType="decimal-pad" />
            <Field label="Frais de vente (€)" value={saleForm.fees} onChange={v => setSF('fees', v)} keyboardType="decimal-pad" />
            <Field label="Client (facultatif)" value={saleForm.customer} onChange={v => setSF('customer', v)} />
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
              <Row
                key={p.id}
                title={p.product}
                detail={`${p.date} · ${p.qty} unité(s) · ${p.supplier || 'Fournisseur non précisé'}`}
                amount={p.total}
              />
            )) : <Text style={styles.empty}>Aucun achat enregistré.</Text>}
          </Panel>
        </>}

        {tab === 'Nouvel achat' && <>
          <Text style={styles.pageTitle}>Nouvel achat</Text>
          {purchaseMode === 'choice' && <Panel title="TYPE D’ACHAT">
            <Text style={styles.hint}>Choisis comment enregistrer ton achat.</Text>
            <Button title="＋ Acheter un nouvel article" onPress={() => { resetProductForm(); setPurchaseMode('new'); }} />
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
            <Field label="Quantité achetée" value={productForm.qty} onChange={v => setPF('qty', v)} keyboardType="numeric" />
            <View style={styles.twoCols}>
              <Field label="Coût unitaire (€)" value={productForm.buy} onChange={v => setPF('buy', v)} keyboardType="decimal-pad" />
              <Field label="Prix de vente prévu (€)" value={productForm.sell} onChange={v => setPF('sell', v)} keyboardType="decimal-pad" />
            </View>
            <Field label="Fournisseur" value={productForm.supplier} onChange={v => setPF('supplier', v)} />
            <Button title="Enregistrer l’achat et ajouter au stock" onPress={addPurchaseNewProduct} />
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
            <Field label="Quantité achetée" value={purchaseForm.qty} onChange={v => setBF('qty', v)} keyboardType="numeric" />
            <Field label="Coût unitaire (€)" value={purchaseForm.cost} onChange={v => setBF('cost', v)} keyboardType="decimal-pad" />
            <Field label="Fournisseur" value={purchaseForm.supplier} onChange={v => setBF('supplier', v)} />
            <Button title="Enregistrer l’achat" onPress={addPurchase} />
            <Button title="Retour" secondary onPress={() => setPurchaseMode('choice')} />
          </Panel>
          </>}
        </>}

        
{tab === 'Analyse' && <>
  <PageHeader type="Analyse" title="Analyse" />
  <Text style={styles.hint}>
    PILOTAGE ET PERFORMANCE DE TON ACTIVITÉ
  </Text>

  <Segments
    value={period}
    options={['Mensuel', 'Annuel']}
    onChange={setPeriod}
  />

  <View style={styles.statGrid}>
    <Stat label="Chiffre d'affaires" value={euro(revenue)} />
    <Stat label="Achats" value={euro(purchasesTotal)} color={PURPLE} />
    <Stat label="Bénéfice net" value={euro(netProfit)} color={GREEN} />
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
    <Row title="Chiffre d'affaires total" amount={revenue} />
    <Row title="Achats fournisseurs" amount={purchasesTotal} />
    <Row title="Coût des articles vendus" amount={cogs} />
    <Row title="Frais de vente" amount={saleFees} />
    <Row title="Dépenses supplémentaires" amount={otherExpenses} />
    <Row title="Bénéfice net estimé" amount={netProfit} color={GREEN} />
  </Panel>

  <Panel title="CHIFFRE D'AFFAIRES PAR PLATEFORME">
    {platformStats.length ? platformStats.map(p => (
      <View key={p.name} style={styles.platformCard}>
        <Row title={p.name} amount={p.revenue} />
        <Row title="Transactions" amount={p.transactions} />
        <Row title="Articles vendus" amount={p.units} />
        <Row title="Frais de plateforme" amount={p.fees} />
        <Row title="Bénéfice estimé" amount={p.profit} color={GREEN} />
      </View>
    )) : <Text style={styles.empty}>Aucune vente enregistrée.</Text>}
  </Panel>

  <Panel title="FRAIS SUPPLÉMENTAIRES">
    <Field
      label="Libellé"
      value={expenseForm.label}
      onChange={v => setExpenseForm(x => ({ ...x, label: v }))}
    />
    <Field
      label="Montant (€)"
      value={expenseForm.amount}
      onChange={v => setExpenseForm(x => ({ ...x, amount: v }))}
      keyboardType="decimal-pad"
    />
    <Button title="＋ Ajouter un frais" onPress={addExpense} />
    {expenses.length ? expenses.map(x => (
      <Row key={x.id} title={x.label} detail={x.date} amount={x.amount} />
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
            <Button title="Enregistrer le contact" onPress={addDirectoryEntry} />
          </Panel>

          <Panel title="FOURNISSEURS">
            {(db.suppliers || []).length ? db.suppliers.map(x => (
              <View key={x.id}>
                <Row title={x.name} detail={`${x.phone || ''} ${x.email || ''}`} />
                <TouchableOpacity onPress={() => deleteDirectoryEntry(x, 'suppliers')}>
                  <Text style={styles.deleteText}>Supprimer le contact</Text>
                </TouchableOpacity>
              </View>
            )) : <Text style={styles.empty}>Aucun fournisseur enregistré.</Text>}
          </Panel>

          <Panel title="CLIENTS">
            {(db.customers || []).length ? db.customers.map(x => (
              <View key={x.id}>
                <Row title={x.name} detail={`${x.phone || ''} ${x.email || ''}`} />
                <TouchableOpacity onPress={() => deleteDirectoryEntry(x, 'customers')}>
                  <Text style={styles.deleteText}>Supprimer le contact</Text>
                </TouchableOpacity>
              </View>
            )) : <Text style={styles.empty}>Aucun client enregistré.</Text>}
          </Panel>
        </>}

      </ScrollView>

      <View style={styles.bottomNavFrame}>
        {nav.map(([name, icon]) => (
          <TouchableOpacity
            key={name}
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
  ]}
>
  {name}
</Text>
</TouchableOpacity>
))}
</View>
    </SafeAreaView>
  );
}


    
const styles = StyleSheet.create({
  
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
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 2.5
  },
  subtitle: {
    color: '#A99B7E',
    fontSize: 8,
    letterSpacing: 1.5,
    marginTop: 5
  },
  topIcon: {
    color: '#EBC779',
    fontSize: 30,
    textShadowColor: '#B88636',
    textShadowRadius: 12
  },
  content: {
    padding: 15,
    paddingBottom: 35
  },
  hero: {
  alignItems: 'center',
  paddingTop: 2,
  paddingBottom: 7,
  marginBottom: 6,
  backgroundColor: 'transparent',
  borderWidth: 0,
  borderRadius: 0,
  marginTop: 4,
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
  marginBottom: 16,
},
monthFilter: {
  flexDirection: 'row',
  alignItems: 'center',
  backgroundColor: '#1A1711',
  borderWidth: 1,
  borderColor: '#D6B36A',
  borderRadius: 20,
  paddingVertical: 8,
  paddingHorizontal: 13,
},
monthFilterText: {
  color: '#F0D9A2',
  fontSize: 12,
  fontWeight: '700',
},
monthArrow: {
  color: '#FFD34F',
  fontSize: 17,
  marginLeft: 8,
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
 stat: {
  flex: 1,
  minWidth: 0,
  borderWidth: 1.5,
  borderRadius: 26,
  padding: 10,
  minHeight: 150,
  paddingVertical: 7,
  justifyContent: 'center',
  alignItems: 'center',
  elevation: 12,
  shadowOffset: { width: 0, height: 0 },
  shadowOpacity: 0.8,
  shadowRadius: 13,
},
  statCompact: {
    minHeight: 108,
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderRadius: 21,
  },
  statLabel: {
  color: '#E2C98F',
  fontSize: 12,
  fontWeight: '800',
  letterSpacing: 0.35,
  lineHeight: 16,
  marginBottom: 5
},
  statValue: {
  color: '#F5D99A',
  fontSize: 25,
  fontWeight: '900',
  marginTop: 7,
  letterSpacing: 0.1
},
  trendBadge: {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: '#06451F',
  borderRadius: 9,
  paddingHorizontal: 10,
  paddingVertical: 4,
  marginTop: 7,
  minWidth: 54,
},
trendBadgeNegative: {
  backgroundColor: '#4A1717',
},
trendArrowNegative: {
  color: '#FF8A8A',
},
trendTextNegative: {
  color: '#FFC0C0',
},
trendArrow: {
  color: '#62F59A',
  fontSize: 13,
  fontWeight: '900',
  marginRight: 3,
},
trendText: {
  color: '#A8FFC4',
  fontSize: 11,
  fontWeight: '900',
},
  hint: {
  color: '#C4B99F',
  fontSize: 10,
  marginTop: 7,
  lineHeight: 15
},
  panel: {
  backgroundColor: '#15130F',
  borderRadius: 20,
  borderWidth: 1,
  borderColor: '#806334',
  padding: 17,
  marginBottom: 16,
  elevation: 6,
  shadowColor: '#D6AD60',
  shadowOffset: { width: 0, height: 0 },
  shadowOpacity: 0.18,
  shadowRadius: 10
},
  panelTitle: {
    color: '#EBC779',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.1,
    marginBottom: 12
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
  backgroundColor: '#C9A45E',
  borderRadius: 28,
  paddingVertical: 16,
  paddingHorizontal: 18,
  alignItems: 'center',
  marginVertical: 8,
  elevation: 5,
  shadowColor: '#D6AD60',
  shadowOffset: { width: 0, height: 0 },
  shadowOpacity: 0.25,
  shadowRadius: 9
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
    backgroundColor: '#0A0A0A',
    borderWidth: 1,
    borderColor: '#69532F',
    borderRadius: 12,
    color: '#FFFFFF',
    paddingHorizontal: 13,
    paddingVertical: 13,
    fontSize: 13,
    marginBottom: 10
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
    borderRadius: 15,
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
  borderRadius: 16,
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
  borderRadius: 17,
  borderWidth: 1,
  borderColor: '#806334',
  padding: 14,
  marginBottom: 13,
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
    marginBottom: 11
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
  
bottomNavFrame: {
  minHeight: 76,
  flexDirection: 'row',
  backgroundColor: '#080807',
  borderWidth: 1.5,
  borderColor: '#D6AD60',
  borderRadius: 22,
  marginHorizontal: 10,
  marginBottom: 8,
  paddingVertical: 8,
  paddingHorizontal: 2,
  justifyContent: 'space-around',
  alignItems: 'center',
  elevation: 16,
  shadowColor: '#FFD45E',
  shadowOffset: { width: 0, height: 0 },
  shadowOpacity: 0.5,
  shadowRadius: 12,
},
navItemBase: {
  flex: 1,
  minWidth: 0,
  alignItems: 'center',
  justifyContent: 'center',
  paddingVertical: 8,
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
  marginTop: 5,
  fontWeight: '500',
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
  }
});
