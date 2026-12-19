import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text,
TextInput, TouchableOpacity, View, Platform
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const STORE = 'gestion-pro-vetements-v4';
const GOLD = '#F6C945';
const GOLD_LIGHT = '#FFE7A0';
const BG = '#050505';
const PANEL = '#121212';
const PANEL2 = '#1A1A1A';
const BORDER = '#57431B';
const GREEN = '#16C784';
const PURPLE = '#B66BFF';
const EMPTY = { products: [], sales: [], purchases: [], expenses: [] };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const val = x => Number(String(x ?? '0').replace(',', '.')) || 0;
const euro = x => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(Number(x || 0));
const today = () => new Date().toISOString().slice(0, 10);
const fmtMonth = key => {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long' });
};
const csv = x => '"' + String(x ?? '').replace(/"/g, '""') + '"';

function GoldButton({ title, onPress, secondary = false, small = false }) {
  return <TouchableOpacity activeOpacity={0.82} onPress={onPress}
    style={[styles.goldButton, secondary && styles.secondaryButton, small && styles.smallButton]}>
    <Text style={[styles.goldButtonText, secondary && styles.secondaryButtonText]}>{title}</Text>
  </TouchableOpacity>;
}
function Field({ label, value, onChange, keyboardType = 'default', placeholder }) {
  return <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput value={String(value ?? '')} onChangeText={onChange} keyboardType={keyboardType}
      placeholder={placeholder || label} placeholderTextColor="#777" style={styles.input} />
  </View>;
}
function Panel({ title, children, action }) {
  return <View style={styles.panel}>
    <View style={styles.panelHeader}><Text style={styles.panelTitle}>{title}</Text>{action}</View>
    {children}
  </View>;
}
function StatCard({ icon, label, value, hint, green = false, purple = false }) {
  return <View style={[styles.statCard, green && styles.statGreen, purple && styles.statPurple]}>
    <Text style={styles.statIcon}>{icon}</Text>
    <Text style={styles.statLabel}>{label}</Text>
    <Text numberOfLines={1} adjustsFontSizeToFit style={styles.statValue}>{value}</Text>
    {!!hint && <Text style={[styles.statHint, green && { color: '#62E5A7' }]}>{hint}</Text>}
  </View>;
}
function Row({ title, detail, amount, accent = GOLD, onPress }) {
  return <TouchableOpacity activeOpacity={onPress ? 0.75 : 1} onPress={onPress} style={styles.listRow}>
    <View style={{ flex: 1 }}>
      <Text style={styles.rowTitle}>{title}</Text>
      {!!detail && <Text style={styles.rowDetail}>{detail}</Text>}
    </View>
    {amount !== undefined && <Text style={[styles.rowAmount, { color: accent }]}>{moneySafe(amount)}</Text>}
    <Text style={styles.chevron}>›</Text>
  </TouchableOpacity>;
}
const moneySafe = euro;

function Segments({ value, options, onChange }) {
  return <View style={styles.segments}>{options.map(option =>
    <TouchableOpacity key={option} onPress={() => onChange(option)}
      style={[styles.segment, value === option && styles.segmentActive]}>
      <Text style={[styles.segmentText, value === option && styles.segmentTextActive]}>{option}</Text>
    </TouchableOpacity>
  )}</View>;
}
function ProductChips({ products, value, onChange }) {
  const available = products.filter(p => p.qty > 0);
  return <View style={styles.field}>
    <Text style={styles.label}>Vêtement / variante</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      {available.map(p => <TouchableOpacity key={p.id} onPress={() => onChange(p.id)}
        style={[styles.chip, value === p.id && styles.chipActive]}>
        <Text style={styles.chipText}>{p.name} · {p.size} · {p.color} ({p.qty})</Text>
      </TouchableOpacity>)}
    </ScrollView>
    {!available.length && <Text style={styles.helper}>Aucun article disponible. Ajoute d’abord un vêtement dans Stock.</Text>}
  </View>;
}
function BarChart({ items, keys = ['ca', 'achats', 'benef'], labels = ['Chiffre d’affaires', 'Achats', 'Bénéfices'] }) {
  const max = Math.max(1, ...items.flatMap(x => keys.map(k => Math.max(0, x[k] || 0))));
  return <View style={styles.chartBox}>
    <View style={styles.chartGrid}>
      {[4, 3, 2, 1, 0].map(n => <View key={n} style={styles.chartGridLine}>
        <Text style={styles.chartAxisLabel}>{Math.round(max * n / 4).toLocaleString('fr-FR')} €</Text>
        <View style={styles.chartRule} />
      </View>)}
    </View>
    <View style={styles.barsArea}>
      {items.map((item, i) => <View key={item.key || i} style={styles.barGroup}>
        <View style={styles.barCluster}>
          {keys.map((k, j) => <View key={k} style={[styles.bar, {
            height: `${Math.max(2, (Math.max(0, item[k] || 0) / max) * 100)}%`,
            backgroundColor: [GOLD, PURPLE, GREEN][j]
          }]} />)}
        </View>
        <Text style={styles.barLabel}>{item.label}</Text>
      </View>)}
    </View>
    <View style={styles.legend}>{labels.map((label, i) => <View key={label} style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: [GOLD, PURPLE, GREEN][i] }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>)}</View>
  </View>;
}

export default function App() {
  const [db, setDb] = useState(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState('Accueil');
  const [stockSearch, setStockSearch] = useState('');
  const [salesPeriod, setSalesPeriod] = useState('Par mois');
  const [salesPlatform, setSalesPlatform] = useState('Toutes');
const [analysisPeriod, setAnalysisPeriod] = useState('Mensuel');
  const [productForm, setProductForm] = useState({
    name: '', brand: '', category: 'Haut', size: 'M', color: 'Noir',
    ref: '', season: 'Automne-hiver', qty: '1', buy: '0', sell: '0', supplier: ''
  });
  const [saleForm, setSaleForm] = useState({
  productId: '',
  qty: '1',
  price: '',
  fees: '0',
  platform: 'Vinted'
});
  const [editingSaleId, setEditingSaleId] = useState(null);
const [editingProductId, setEditingProductId] = useState(null);
const [purchaseForm, setPurchaseForm] = useState({ productId: '', qty: '1', cost: '', supplier: '' });
  const [expenseForm, setExpenseForm] = useState({ label: '', amount: '0' });

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORE);
        if (raw) setDb({ ...EMPTY, ...JSON.parse(raw) });
      } catch (e) { Alert.alert('Erreur', 'Lecture des données impossible.'); }
      finally { setLoaded(true); }
    })();
  }, []);
  useEffect(() => {
    if (loaded) AsyncStorage.setItem(STORE, JSON.stringify(db))
      .catch(() => Alert.alert('Erreur', 'Sauvegarde locale impossible.'));
  }, [db, loaded]);

  const products = db.products || [];
  const revenue = db.sales.reduce((s, x) => s + x.qty * x.price, 0);
  const cogs = db.sales.reduce((s, x) => s + x.qty * x.cost, 0);
  const saleFees = db.sales.reduce((s, x) => s + x.fees, 0);
  const otherExpenses = db.expenses.reduce((s, x) => s + x.amount, 0);
  const purchasesTotal = db.purchases.reduce((s, x) => s + x.total, 0);
  const netProfit = revenue - cogs - saleFees - otherExpenses;
  const stockQty = products.reduce((s, p) => s + p.qty, 0);
  const stockValue = products.reduce((s, p) => s + p.qty * p.buy, 0);
  const soldQty = db.sales.reduce((s, x) => s + x.qty, 0);

  const monthly = useMemo(() => {
    const map = {};
    db.sales.forEach(x => { const key = x.date.slice(0, 7); map[key] = (map[key] || 0) + x.qty * x.price; });
    return Object.entries(map).sort((a, b) => b[0].localeCompare(a[0]));
  }, [db.sales]);
    const filteredSales = useMemo(() => {
    if (salesPlatform === 'Toutes') return db.sales;
    return db.sales.filter(x => (x.platform || 'Vinted') === salesPlatform);
  }, [db.sales, salesPlatform]);
const chartMonths = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 4 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 3 + i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const sales = db.sales.filter(x => x.date.startsWith(key));
      const buys = db.purchases.filter(x => x.date.startsWith(key));
      return {
        key, label: d.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', ''),
        ca: sales.reduce((s, x) => s + x.qty * x.price, 0),
        achats: buys.reduce((s, x) => s + x.total, 0),
        benef: sales.reduce((s, x) => s + x.qty * (x.price - x.cost) - x.fees, 0)
      };
    });
  }, [db.sales, db.purchases]);
  const seasonal = useMemo(() => {
    const result = { 'Printemps-été': 0, 'Automne-hiver': 0 };
    db.sales.forEach(x => {
      const m = Number(x.date.slice(5, 7));
      result[(m >= 3 && m <= 8) ? 'Printemps-été' : 'Automne-hiver'] += x.qty * x.price;
    });
    return Object.entries(result);
  }, [db.sales]);
  const salesByPlatform = useMemo(() => {
    const result = {};
    db.sales.forEach(x => {
      const platform = x.platform || 'Vinted';
      result[platform] = (result[platform] || 0) + x.qty * x.price;
    });
    return Object.entries(result).sort((a, b) => b[1] - a[1]);
  }, [db.sales]);
  const setPF = (k, v) => setProductForm(x => ({ ...x, [k]: v }));
  const setSF = (k, v) => setSaleForm(x => ({ ...x, [k]: v }));
  const setBF = (k, v) => setPurchaseForm(x => ({ ...x, [k]: v }));

  const addProduct = () => {
  if (
    !productForm.name.trim() ||
    val(productForm.qty) <= 0 ||
    val(productForm.buy) < 0 ||
    val(productForm.sell) < 0
  ) {
    return Alert.alert(
      'Informations manquantes',
      'Indique le nom du vêtement et une quantité positive.'
    );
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
  setProductForm(x => ({
    ...x,
    name: '',
    ref: '',
    qty: '1',
    buy: '0',
    sell: '0',
    supplier: ''
  }));
  Alert.alert('Article ajouté', 'Le vêtement est enregistré dans le stock.');
};

const startEditProduct = (product) => {
  setEditingProductId(product.id);
  setProductForm({
    name: product.name || '',
    brand: product.brand || '',
    category: product.category || 'Haut',
    size: product.size || 'M',
    color: product.color || 'Noir',
    ref: product.ref || '',
    season: product.season || 'Automne-hiver',
    qty: String(product.qty ?? 1),
    buy: String(product.buy ?? 0),
    sell: String(product.sell ?? 0),
    supplier: product.supplier || ''
  });
  setTab('Nouvel article');
};

const updateProduct = () => {
  if (
    !productForm.name.trim() ||
    val(productForm.qty) < 0 ||
    val(productForm.buy) < 0 ||
    val(productForm.sell) < 0
  ) {
    return Alert.alert(
      'Informations incorrectes',
      'Vérifie le nom, la quantité et les prix.'
    );
  }

  setDb(d => ({
    ...d,
    products: d.products.map(p =>
      p.id === editingProductId
        ? {
            ...p,
            ...productForm,
            qty: val(productForm.qty),
            buy: val(productForm.buy),
            sell: val(productForm.sell)
          }
        : p
    )
  }));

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

  Alert.alert('Article modifié', 'Les modifications ont été enregistrées.');
};
  const addSale = () => {
    const p = products.find(x => x.id === saleForm.productId);
    const qty = val(saleForm.qty), price = val(saleForm.price || p?.sell), fees = val(saleForm.fees);
    if (!p || qty <= 0 || qty > p.qty) {
  return Alert.alert('Stock insuffisant', 'Choisis un article disponible et une quantité valide.');
}

if (price <= 0 || fees < 0) {
  return Alert.alert('Erreur', 'Le prix doit être positif et les frais ne peuvent pas être négatifs.');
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
  cost: p.buy,
  fees,
  platform: saleForm.platform || 'Vinted'
};
    setDb(d => ({ ...d, sales: [sale, ...d.sales], products: d.products.map(x => x.id === p.id ? { ...x, qty: x.qty - qty } : x) }));
    setSaleForm({
  productId: '',
  qty: '1',
  price: '',
  fees: '0',
  platform: 'Vinted'
});
   
Alert.alert('Vente enregistrée', 'Le stock et les indicateurs ont été mis à jour.');
  };

  const deleteSale = (sale) => {
    Alert.alert(
      'Supprimer cette vente ?',
      'La quantité vendue sera remise dans le stock.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => {
            setDb(d => ({
              ...d,
              sales: d.sales.filter(x => x.id !== sale.id),
              products: d.products.map(p =>
                p.id === sale.productId
                  ? { ...p, qty: p.qty + sale.qty }
                  : p
              )
            }));
            Alert.alert('Vente supprimée', 'Le stock a été restauré.');
          }
        }
      ]
    );
  };

  const startEditSale = (sale) => {
    setEditingSaleId(sale.id);
    setSaleForm({
      productId: sale.productId,
      qty: String(sale.qty),
      price: String(sale.price),
      fees: String(sale.fees || 0),
      platform: sale.platform || 'Vinted'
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
    platform: 'Vinted'
  });
  setTab('Ventes');
};
  const updateSale = () => {
    const oldSale = db.sales.find(x => x.id === editingSaleId);
    const p = products.find(x => x.id === saleForm.productId);
    const qty = val(saleForm.qty);
    const price = val(saleForm.price);
    const fees = val(saleForm.fees);

   if (!oldSale || !p || qty <= 0 || price <= 0 || fees < 0) {
      return Alert.alert('Erreur', 'Vérifie les informations de la vente.');
    }

    const available = p.qty + (p.id === oldSale.productId ? oldSale.qty : 0);

    if (qty > available) {
      return Alert.alert('Stock insuffisant', 'La quantité demandée dépasse le stock disponible.');
    }

    const updatedSale = {
      ...oldSale,
      productId: p.id,
      product: p.name,
      brand: p.brand,
      size: p.size,
      color: p.color,
      qty,
      price,
      cost: p.buy,
      fees,
      platform: saleForm.platform || 'Vinted'
    };

    setDb(d => ({
      ...d,
      sales: d.sales.map(x => x.id === editingSaleId ? updatedSale : x),
      products: d.products.map(item => {
        if (item.id === oldSale.productId && item.id === p.id) {
          return { ...item, qty: item.qty + oldSale.qty - qty };
        }
        if (item.id === oldSale.productId) {
          return { ...item, qty: item.qty + oldSale.qty };
        }
        if (item.id === p.id) {
          return { ...item, qty: item.qty - qty };
        }
        return item;
      })
    }));

    setEditingSaleId(null);
    setSaleForm({
      productId: '',
      qty: '1',
      price: '',
      fees: '0',
      platform: 'Vinted'
    });

    setTab('Ventes');
    Alert.alert('Vente modifiée', 'La vente et le stock ont été mis à jour.');
  };

  const addPurchase = () => {

    const p = products.find(x => x.id === purchaseForm.productId);
    const qty = val(purchaseForm.qty), cost = val(purchaseForm.cost || p?.buy);
    if (!p || qty <= 0 || cost <= 0) {
  return Alert.alert('Erreur', 'Choisis un vêtement, une quantité et un coût d’achat valides.');
}
    const item = { id: uid(), date: today(), productId: p.id, product: p.name, brand: p.brand, size: p.size, color: p.color, qty, cost, supplier: purchaseForm.supplier || p.supplier, total: qty * cost };
    setDb(d => ({ ...d, purchases: [item, ...d.purchases], products: d.products.map(x => x.id === p.id ? { ...x, qty: x.qty + qty, buy: cost } : x) }));
    setPurchaseForm({ productId: '', qty: '1', cost: '', supplier: '' });
    Alert.alert('Achat enregistré', 'Le stock a été augmenté.');
  };
  const addExpense = () => {
    if (!expenseForm.label.trim() || val(expenseForm.amount) <= 0) return Alert.alert('Erreur', 'Renseigne un libellé et un montant positif.');
    setDb(d => ({ ...d, expenses: [{ id: uid(), date: today(), label: expenseForm.label, amount: val(expenseForm.amount) }, ...d.expenses] }));
    setExpenseForm({ label: '', amount: '0' });
  };
  const exportFile = async (name, content) => {
    try {
      const uri = FileSystem.cacheDirectory + name;
      await FileSystem.writeAsStringAsync(uri, content, { encoding: FileSystem.EncodingType.UTF8 });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri);
      else Alert.alert('Export', 'Fichier créé dans le cache de l’application.');
    } catch (e) { Alert.alert('Export impossible', String(e)); }
  };
  const exportJSON = () => exportFile('gestion-pro-sauvegarde.json', JSON.stringify(db, null, 2));
  const exportCSV = type => {
    const rows = type === 'ventes' ? db.sales : db.purchases;
    const keys = type === 'ventes'
      ? ['date', 'product', 'brand', 'size', 'color', 'qty', 'price', 'cost', 'fees']
      : ['date', 'product', 'brand', 'size', 'color', 'qty', 'cost', 'supplier'];
    const headers = type === 'ventes'
      ? ['date', 'produit', 'marque', 'taille', 'couleur', 'quantite', 'prix_vente', 'cout_achat', 'frais']
      : ['date', 'produit', 'marque', 'taille', 'couleur', 'quantite', 'cout_unitaire', 'fournisseur'];
    exportFile(`${type}.csv`, [headers.join(';'), ...rows.map(r => keys.map(k => csv(r[k])).join(';'))].join('\n'));
  };
  const importJSON = async () => {
    try {
      const r = await DocumentPicker.getDocumentAsync({ type: ['application/json'], copyToCacheDirectory: true });
      if (r.canceled) return;
      const parsed = JSON.parse(await FileSystem.readAsStringAsync(r.assets[0].uri));
      if (!parsed.products || !parsed.sales || !parsed.purchases) throw new Error('Sauvegarde JSON non reconnue.');
      Alert.alert('Restaurer la sauvegarde ?', 'Les données locales actuelles seront remplacées.', [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Restaurer', onPress: () => setDb({ ...EMPTY, ...parsed }) }
      ]);
    } catch (e) { Alert.alert('Import impossible', e.message || String(e)); }
  };

  const nav = [['Accueil', '⌂'], ['Ventes', '🛒'], ['Stock', '⬡'], ['Achats', '▱'], ['Analyse', '▥']];
  if (!loaded) return <SafeAreaView style={styles.root}><StatusBar barStyle="light-content" /><Text style={styles.loading}>GESTION PRO</Text></SafeAreaView>;

  return <SafeAreaView style={styles.root}>
    <StatusBar barStyle="light-content" backgroundColor={BG} />
    <View style={styles.topBar}>
      <View><Text style={styles.topBrand}>GESTION PRO</Text><Text style={styles.topSubtitle}>ACHAT · REVENTE VÊTEMENTS</Text></View>
      <View style={styles.topActions}><Text style={styles.topAction}>♧</Text><Text style={styles.topAction}>⚙</Text></View>
    </View>
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      

      {tab === 'Accueil' && <>
        <View style={styles.hero}>
          <Text style={styles.hanger}>♧</Text>
          <Text style={styles.heroTitle}>Gestion Pro</Text>
          <Text style={styles.heroGold}>Vêtements</Text>
          <Text style={styles.heroCaption}>ACHAT · VENTE · PERFORMANCE</Text>
        </View>

        <View style={styles.titleLine}>
          <Text style={styles.pageTitle}>▮ Tableau de bord</Text>
          <Text style={styles.periodPill}>Vue globale</Text>
        </View>

        <View style={styles.statGrid}>
          <StatCard icon="▣" label="Chiffre d’affaires" value={euro(revenue)} hint={`${db.sales.length} ventes`} />
          <StatCard icon="🛒" label="Ventes" value={String(soldQty)} hint="Articles vendus" green />
          <StatCard icon="♛" label="Bénéfices" value={euro(netProfit)} hint="Résultat estimé" />
        </View>

        <Panel title="PATRIMOINE COMMERCIAL">
          <Row title="Valeur du stock restant" detail={`${stockQty} article(s) · ${products.length} référence(s)`} amount={stockValue} />
          <Row title="Achats fournisseurs" detail="Total des achats enregistrés" amount={purchasesTotal} />
          <Row title="Dépenses enregistrées" detail="Achats et frais" amount={purchasesTotal + otherExpenses} />
        </Panel>

        <Panel title="PERFORMANCES COMMERCIALES">
          <Row title="Nombre de transactions" amount={db.sales.length} />
          <Row title="Articles vendus" amount={soldQty} />
          <Row title="Panier moyen" detail="Chiffre d’affaires moyen par vente" amount={db.sales.length ? revenue / db.sales.length : 0} />
          <Row
            title="Meilleure plateforme"
            detail={salesByPlatform.length ? `${salesByPlatform[0][0]} · ${euro(salesByPlatform[0][1])} de CA` : "Aucune vente enregistrée"}
          />
        </Panel>

        <Panel title="ÉVOLUTION DU CHIFFRE D’AFFAIRES">
          <BarChart items={chartMonths} keys={['ca']} labels={['Chiffre d’affaires']} />
        </Panel>

        <View style={styles.quickGrid}>
          {[['＋', 'Achat', 'Achats'], ['🛒', 'Vente', 'Ventes'], ['⬡', 'Stock', 'Stock'], ['⇧', 'Export', 'Données']].map(([icon, label, dest]) =>
            <TouchableOpacity key={label} style={styles.quickCard} onPress={() => dest === 'Données' ? Alert.alert('Export', 'Retrouve les exports dans l’onglet Analyse.') : setTab(dest)}>
              <Text style={styles.quickIcon}>{icon}</Text>
              <Text style={styles.quickLabel}>{label}</Text>
            </TouchableOpacity>
          )}
        </View>

        <Panel title="SYNTHÈSE FINANCIÈRE">
          <Row title="Chiffre d’affaires" amount={revenue} />
          <Row title="Achats fournisseurs" amount={purchasesTotal} />
          <Row title="Frais de vente" amount={saleFees} />
          <Row title="Autres frais" amount={otherExpenses} />
          <Row title="Bénéfice net estimé" detail="Après coûts et frais enregistrés" amount={netProfit} accent={GREEN} />
        </Panel>
      </>}

      {tab === 'Ventes' && <>
        <View style={styles.screenIcon}>🛒</View><Text style={styles.pageTitleCenter}>Ventes</Text>
        <Segments value={salesPeriod} options={['Par mois', 'Par saison']} onChange={setSalesPeriod} />
        <Panel title={salesPeriod === 'Par mois' ? 'CHIFFRE D’AFFAIRES MENSUEL' : 'CHIFFRE D’AFFAIRES PAR SAISON'}>
          {salesPeriod === 'Par mois'
            ? (monthly.length ? monthly.map(([key, amount]) => <Row key={key} title={fmtMonth(key)} detail={`${db.sales.filter(x => x.date.startsWith(key)).length} vente(s)`} amount={amount} />)
              : <Text style={styles.empty}>Aucune vente enregistrée pour le moment.</Text>)
            : seasonal.map(([key, amount]) => <Row key={key} title={key} detail="Chiffre d’affaires" amount={amount} />)}
        </Panel>
        <GoldButton title="＋  Ajouter une vente" onPress={() => setTab('Nouvelle vente')} />
                
<Panel title="HISTORIQUE DES VENTES">
  <Segments
    value={salesPlatform}
    options={['Toutes', 'Vinted', 'Leboncoin', 'eBay', 'Autre']}
    onChange={setSalesPlatform}
  />

  {filteredSales.length ? filteredSales.map(x =>
    <View key={x.id} style={{ marginBottom: 14, padding: 10, backgroundColor: '#171717', borderRadius: 12 }}>
      <View style={{ flex: 1 }}>
        <Row
          title={`${x.product} ${x.brand || ''}`}
          detail={`${x.date} · ${x.qty} × ${euro(x.price)} · taille ${x.size || '—'} · ${x.platform || 'Vinted'}`}
          amount={x.qty * x.price}
        />
        <Text style={styles.empty}>
          Marge estimée : {euro(x.qty * (x.price - x.cost) - x.fees)}
        </Text>
        
        <TouchableOpacity onPress={() => startEditSale(x)}>
          <Text style={{ color: '#D6B36A', fontWeight: '800', marginTop: 8 }}>
            Modifier cette vente
          </Text>
        </TouchableOpacity>

<TouchableOpacity onPress={() => deleteSale(x)}>
          <Text style={{ color: '#E57373', fontWeight: '800', marginTop: 8 }}>
            Supprimer cette vente
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  ) : <Text style={styles.empty}>Aucune vente pour cette plateforme.</Text>}
</Panel>

      </>}

      {tab === 'Nouvelle vente' && <>
        <Text style={styles.pageTitle}>
  {editingSaleId ? 'Modifier une vente' : 'Ajouter une vente'}
</Text>
        <Panel title="DÉTAILS DE LA VENTE">
          <ProductChips products={products} value={saleForm.productId} onChange={id => setSaleForm(x => ({ ...x, productId: id, price: String(products.find(p => p.id === id)?.sell ?? '') }))} />
          <Field label="Quantité vendue" value={saleForm.qty} onChange={v => setSF('qty', v)} keyboardType="numeric" />
          <Field label="Prix de vente unitaire (€)" value={saleForm.price} onChange={v => setSF('price', v)} keyboardType="decimal-pad" />
          <Field label="Frais de vente / plateforme (€)" value={saleForm.fees} onChange={v => setSF('fees', v)} keyboardType="decimal-pad" />
    <Text style={styles.label}>Plateforme de vente</Text>
<Segments
  value={saleForm.platform}
  options={['Vinted', 'Leboncoin', 'eBay', 'Autre']}
  onChange={v => setSF('platform', v)}
/> <GoldButton
  title={editingSaleId ? 'Enregistrer les modifications' : 'Valider la vente'}
  onPress={editingSaleId ? updateSale : addSale}
/>

{editingSaleId && (
  <GoldButton
    title="Annuler la modification"
    onPress={cancelEditSale}
  />
)}
        </Panel>
      </>}
        
    

      {tab === 'Stock' && <>
        <View style={styles.screenIcon}>⬡</View><Text style={styles.pageTitleCenter}>Stock</Text>
        <View style={styles.statGrid}>
          <StatCard icon="♧" label="En stock" value={String(stockQty)} hint="Unités disponibles" green />
          <StatCard icon="◇" label="Vendus" value={String(soldQty)} hint="Unités vendues" purple />
        </View>
        <TextInput value={stockSearch} onChangeText={setStockSearch} placeholder="⌕  Rechercher un article..." placeholderTextColor="#888" style={styles.search} />
        <Panel title="INVENTAIRE">
          {products.filter(p => `${p.name} ${p.brand} ${p.size} ${p.color}`.toLowerCase().includes(stockSearch.toLowerCase())).length
            ? products.filter(p => `${p.name} ${p.brand} ${p.size} ${p.color}`.toLowerCase().includes(stockSearch.toLowerCase())).map(p =>
              <Row key={p.id} title={`${p.name}${p.brand ? ` · ${p.brand}` : ''}`} detail={`${p.category} · Taille ${p.size} · ${p.color} · Stock : ${p.qty}`} amount={p.qty * p.buy} />)
            : <Text style={styles.empty}>Aucun vêtement trouvé. Ajoute ton premier article.</Text>}
        </Panel>
        <GoldButton title="＋  Ajouter un article" onPress={() => setTab('Nouvel article')} />
      </>}

      {tab === 'Nouvel article' && <>
        <Text style={styles.pageTitle}>Ajouter un article</Text>
        <Panel title="FICHE VÊTEMENT">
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
          <Field label="Quantité initiale" value={productForm.qty} onChange={v => setPF('qty', v)} keyboardType="numeric" />
          <View style={styles.twoCols}>
            <Field label="Prix d’achat (€)" value={productForm.buy} onChange={v => setPF('buy', v)} keyboardType="decimal-pad" />
            <Field label="Prix de vente (€)" value={productForm.sell} onChange={v => setPF('sell', v)} keyboardType="decimal-pad" />
          </View>
          <GoldButton title="Ajouter au stock" onPress={addProduct} />
        </Panel>
      </>}

      {tab === 'Achats' && <>
        <View style={styles.screenIcon}>▱</View><Text style={styles.pageTitleCenter}>Achats</Text>
        <Panel title="HISTORIQUE DES ACHATS">
          {db.purchases.length ? db.purchases.map(x => <Row key={x.id} title={`${x.product} ${x.brand || ''}`} detail={`${x.date} · ${x.qty} article(s) · ${x.supplier || 'Fournisseur non précisé'}`} amount={x.total} />)
            : <Text style={styles.empty}>Aucun achat enregistré.</Text>}
        </Panel>
        <GoldButton title="＋  Ajouter un achat" onPress={() => setTab('Nouvel achat')} />
      </>}

      {tab === 'Nouvel achat' && <>
        <Text style={styles.pageTitle}>Ajouter un achat</Text>
        <Panel title="RÉAPPROVISIONNEMENT">
          <ProductChips products={products} value={purchaseForm.productId} onChange={id => setPurchaseForm(x => ({ ...x, productId: id, cost: String(products.find(p => p.id === id)?.buy ?? '') }))} />
          <Field label="Quantité achetée" value={purchaseForm.qty} onChange={v => setBF('qty', v)} keyboardType="numeric" />
          <Field label="Coût d’achat unitaire (€)" value={purchaseForm.cost} onChange={v => setBF('cost', v)} keyboardType="decimal-pad" />
          <Field label="Fournisseur" value={purchaseForm.supplier} onChange={v => setBF('supplier', v)} />
          <GoldButton title="Enregistrer l’achat" onPress={addPurchase} />
        </Panel>
      </>}

            {tab === 'Analyse' && <>
        <View style={styles.screenIcon}>▥</View>
        <Text style={styles.pageTitleCenter}>Analyse</Text>

        <Segments
          value={analysisPeriod}
          options={['Mensuel', 'Annuel']}
          onChange={setAnalysisPeriod}
        />

        <Panel title={analysisPeriod === 'Mensuel' ? 'PERFORMANCE MENSUELLE' : 'PERFORMANCE ANNUELLE'}>
          <BarChart items={chartMonths} />

          <View style={styles.totalBox}>
            <Text style={styles.totalTitle}>Total de l’activité</Text>
            <Row title="Chiffre d’affaires" amount={revenue} />
            <Row title="Achats fournisseurs" amount={purchasesTotal} accent={PURPLE} />
            <Row title="Bénéfices nets estimés" amount={netProfit} accent={GREEN} />
          </View>
        </Panel>

        <Panel title="CHIFFRE D'AFFAIRES PAR PLATEFORME">
          {salesByPlatform.length ? salesByPlatform.map(([platform, amount]) =>
            <Row
              key={platform}
              title={platform}
              detail="Chiffre d'affaires réalisé"
              amount={amount}
            />
          ) : <Text style={styles.empty}>Aucune vente enregistrée.</Text>}
        </Panel>
                  <Panel title="FRAIS SUPPLÉMENTAIRES">
<Field label="Libellé (transport, emballage…)" value={expenseForm.label} onChange={v => setExpenseForm(x => ({ ...x, label: v }))} />
          <Field label="Montant (€)" value={expenseForm.amount} onChange={v => setExpenseForm(x => ({ ...x, amount: v }))} keyboardType="decimal-pad" />
          <GoldButton title="Ajouter un frais" onPress={addExpense} />
          {db.expenses.map(x => <Row key={x.id} title={x.label} detail={x.date} amount={x.amount} />)}
        </Panel>
        <Panel title="SYNTHÈSE FINANCIÈRE">
          <Row title="Chiffre d’affaires" amount={revenue} />
          <Row title="Coût des articles vendus" amount={cogs} />
          <Row title="Marge brute" amount={revenue - cogs} />
          <Row title="Frais de vente" amount={saleFees} />
          <Row title="Autres frais" amount={otherExpenses} />
          <Row title="Résultat estimé" amount={netProfit} accent={GREEN} />
        </Panel>
        <Panel title="SAUVEGARDE & EXPORT">
          <GoldButton title="Exporter sauvegarde JSON" onPress={exportJSON} />
          <GoldButton title="Exporter ventes CSV" secondary onPress={() => exportCSV('ventes')} />
          <GoldButton title="Exporter achats CSV" secondary onPress={() => exportCSV('achats')} />
          <GoldButton title="Importer sauvegarde JSON" secondary onPress={importJSON} />
        </Panel>
      </>}
      {tab === 'Données' && <>
        <Text style={styles.pageTitle}>Données & sauvegarde</Text>
        <Panel title="EXPORTER">
          <GoldButton title="Sauvegarde complète JSON" onPress={exportJSON} />
          <GoldButton title="Exporter les ventes CSV" secondary onPress={() => exportCSV('ventes')} />
          <GoldButton title="Exporter les achats CSV" secondary onPress={() => exportCSV('achats')} />
        </Panel>
        <Panel title="IMPORTER">
          <Text style={styles.helper}>La restauration JSON remplace les données locales actuelles.</Text>
          <GoldButton title="Sélectionner une sauvegarde JSON" onPress={importJSON} />
        </Panel>
        <Panel title="SAUVEGARDE LOCALE">
          <Text style={styles.helper}>Les données sont enregistrées automatiquement sur cet appareil. Exporte régulièrement une sauvegarde et conserve-la en lieu sûr.</Text>
        </Panel>
        <Panel title="RÉINITIALISATION">
          <GoldButton title="Effacer toutes les données locales" secondary onPress={() => Alert.alert('Confirmer ?', 'Cette action efface les données enregistrées sur cet appareil.', [
            { text: 'Annuler', style: 'cancel' },
            { text: 'Effacer', style: 'destructive', onPress: () => setDb(EMPTY) }
          ])} />
        </Panel>
      </>}
    </ScrollView>
    <View style={styles.bottomNav}>
      {nav.map(([name, icon]) => <TouchableOpacity key={name} onPress={() => setTab(name)} style={styles.navItem}>
        <Text style={[styles.navIcon, tab === name && styles.navSelected]}>{icon}</Text>
        <Text style={[styles.navLabel, tab === name && styles.navSelected]}>{name}</Text>
        {tab === name && <View style={styles.navGlow} />}
      </TouchableOpacity>)}
    </View>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG, paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 24 : 0 },
  loading: { color: GOLD, textAlign: 'center', marginTop: 40, fontWeight: '900', letterSpacing: 4 },
  topBar: { minHeight: 56, paddingHorizontal: 17, paddingTop: 7, paddingBottom: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderColor: BORDER, backgroundColor: '#070707' },
  topBrand: { color: GOLD, fontSize: 13, fontWeight: '900', letterSpacing: 3 },
  topSubtitle: { color: '#B9B2A0', fontSize: 9, letterSpacing: 1.4, marginTop: 3 },
  topActions: { flexDirection: 'row', gap: 18 },
  topAction: { color: GOLD, fontSize: 24 },
  content: { padding: 14, paddingBottom: 24 },
  hero: { alignItems: 'center', paddingTop: 12, paddingBottom: 17, marginBottom: 8, borderBottomWidth: 1, borderColor: '#342710' },
  hanger: { color: GOLD, fontSize: 53, lineHeight: 58 },
  heroTitle: { color: '#FFFDF6', fontSize: 33, fontWeight: '900', letterSpacing: -1 },
  heroGold: { color: GOLD, fontSize: 30, fontStyle: 'italic', fontWeight: '800', marginTop: -7 },
  heroCaption: { color: '#9F9270', fontSize: 8, letterSpacing: 2, marginTop: 8 },
  titleLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 13, marginTop: 4 },
  pageTitle: { color: '#FFFDF6', fontSize: 22, fontWeight: '900', marginBottom: 14 },
  pageTitleCenter: { color: '#FFFDF6', fontSize: 25, fontWeight: '900', textAlign: 'center', marginBottom: 15 },
  periodPill: { color: GOLD_LIGHT, borderWidth: 1, borderColor: BORDER, borderRadius: 22, paddingHorizontal: 13, paddingVertical: 8, fontSize: 11 },
  statGrid: { flexDirection: 'row', gap: 8, marginBottom: 13 },
  statCard: { flex: 1, minWidth: 0, minHeight: 125, padding: 10, borderRadius: 17, borderWidth: 1, borderColor: '#A27A23', backgroundColor: '#1A150A', justifyContent: 'space-between' },
  statGreen: { backgroundColor: '#092218', borderColor: '#176B46' },
  statPurple: { backgroundColor: '#1B1026', borderColor: '#653C89' },
  statIcon: { color: GOLD, fontSize: 23, marginBottom: 4 },
  statLabel: { color: '#E8E2D4', fontSize: 10, minHeight: 25 },
  statValue: { color: '#FFFDF6', fontSize: 17, fontWeight: '900', marginTop: 4 },
  statHint: { color: GOLD, fontSize: 9, marginTop: 5, fontWeight: '800' },
  purchaseStrip: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 13, borderRadius: 15, backgroundColor: '#151515', borderWidth: 1, borderColor: BORDER, marginBottom: 13 },
  purchaseIcon: { color: GOLD, fontSize: 22 },
  purchaseText: { flex: 1, color: '#F6F1E5', fontSize: 12 },
  purchaseValue: { color: '#FFFDF6', fontSize: 14, fontWeight: '900' },
  panel: { backgroundColor: PANEL, borderRadius: 16, borderWidth: 1, borderColor: '#3E321A', padding: 13, marginBottom: 12 },
  panelHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  panelTitle: { color: '#F5E5B6', fontSize: 12, fontWeight: '900', letterSpacing: 0.7 },
  listRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, borderTopWidth: 1, borderColor: '#302A1E', gap: 7 },
  rowTitle: { color: '#FFFDF6', fontSize: 12, fontWeight: '700' },
  rowDetail: { color: '#AAA397', fontSize: 10, marginTop: 4 },
  rowAmount: { color: GOLD, fontSize: 12, fontWeight: '900' },
  chevron: { color: GOLD, fontSize: 23, marginLeft: 2 },
  chartBox: { minHeight: 190, paddingTop: 7 },
  chartGrid: { height: 125, justifyContent: 'space-between', position: 'absolute', top: 0, left: 0, right: 0 },
  chartGridLine: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  chartAxisLabel: { color: '#A9A294', fontSize: 8, width: 43 },
  chartRule: { flex: 1, height: 1, backgroundColor: '#292929' },
  barsArea: { height: 145, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', paddingLeft: 45 },
  barGroup: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  barCluster: { flex: 1, width: '75%', flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 3 },
  bar: { width: 8, borderTopLeftRadius: 4, borderTopRightRadius: 4, minHeight: 2 },
  barLabel: { color: '#D5CEBD', fontSize: 9, marginTop: 6 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, marginTop: 13 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 7, height: 7, borderRadius: 5 },
  legendText: { color: '#BDB6A7', fontSize: 8 },
  quickGrid: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  quickCard: { flex: 1, minHeight: 86, backgroundColor: '#17130A', borderRadius: 15, borderWidth: 1, borderColor: '#80601D', alignItems: 'center', justifyContent: 'center' },
  quickIcon: { color: GOLD, fontSize: 27 },
  quickLabel: { color: '#FFF7E4', fontSize: 11, fontWeight: '800', marginTop: 5 },
  screenIcon: { color: GOLD, fontSize: 33, textAlign: 'center', marginTop: 4 },
  segments: { flexDirection: 'row', backgroundColor: '#191919', borderRadius: 24, borderWidth: 1, borderColor: '#444', padding: 3, marginBottom: 14 },
  segment: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 22 },
  segmentActive: { backgroundColor: '#E9B92F' },
  segmentText: { color: '#EEE8D9', fontSize: 11, fontWeight: '700' },
  segmentTextActive: { color: '#171107' },
  goldButton: { backgroundColor: '#E9B72D', borderWidth: 1, borderColor: '#FFE58A', paddingVertical: 14, paddingHorizontal: 16, borderRadius: 28, alignItems: 'center', marginVertical: 6 },
  goldButtonText: { color: '#1A1305', fontSize: 13, fontWeight: '900' },
  secondaryButton: { backgroundColor: '#211B10', borderColor: '#725A25' },
  secondaryButtonText: { color: GOLD_LIGHT },
  smallButton: { paddingVertical: 8, paddingHorizontal: 12 },
  search: { backgroundColor: '#171717', borderRadius: 24, borderWidth: 1, borderColor: '#454545', color: '#FFFDF6', paddingHorizontal: 15, paddingVertical: 12, fontSize: 12, marginBottom: 13 },
  empty: { color: '#AFA797', fontSize: 11, paddingVertical: 12, lineHeight: 17 },
  field: { marginBottom: 12, flex: 1 },
  label: { color: '#D8CDAF', fontSize: 10, marginBottom: 6 },
  input: { backgroundColor: '#090909', borderWidth: 1, borderColor: '#5A4926', borderRadius: 10, color: '#FFFDF6', paddingHorizontal: 11, paddingVertical: 11, fontSize: 13 },
  twoCols: { flexDirection: 'row', gap: 10 },
  chip: { paddingHorizontal: 11, paddingVertical: 9, backgroundColor: '#1B1710', borderRadius: 18, marginRight: 7, borderWidth: 1, borderColor: '#655020', marginBottom: 5 },
  chipActive: { backgroundColor: '#4C3910', borderColor: GOLD },
  chipText: { color: '#FFF0C8', fontSize: 10 },
  helper: { color: '#AAA397', fontSize: 11, lineHeight: 17, marginBottom: 10 },
  totalBox: { marginTop: 12, padding: 10, backgroundColor: '#090909', borderRadius: 12, borderWidth: 1, borderColor: '#332A18' },
  totalTitle: { color: GOLD_LIGHT, fontSize: 12, fontWeight: '900', marginBottom: 5 },
  bottomNav: { minHeight: 85, flexDirection: 'row', backgroundColor: '#080808', borderTopWidth: 1, borderColor: '#6A501D', paddingTop: 7, paddingBottom: 30, justifyContent: 'space-around' },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  navIcon: { color: '#B7B2A8', fontSize: 19 },
  navLabel: { color: '#B7B2A8', fontSize: 9, marginTop: 3 },
  navSelected: { color: GOLD, fontWeight: '900' },
  navGlow: { position: 'absolute', bottom: -5, width: 25, height: 2, borderRadius: 2, backgroundColor: GOLD }
});