import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

const clean = value => String(value || "").replace(/\s+/g, "");
const url = clean(process.env.EXPO_PUBLIC_SUPABASE_URL).replace(/\/+$/, "");
const key = clean(process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);
export const cloudConfigured = Boolean(url && key);

export const cloud = cloudConfigured ? createClient(url, key, {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false }
}) : null;

export async function signInAndLoadWorkspace(email, password) {
  if (!cloud) throw new Error("Configuration Supabase manquante.");
  const { data: auth, error: authError } = await cloud.auth.signInWithPassword({ email: email.trim(), password });
  if (authError) throw authError;
  if (!auth.user?.id) throw new Error("Compte Supabase introuvable.");
  const { data: row, error } = await cloud.from("workspaces").select("payload,updated_at").eq("id", auth.user.id).maybeSingle();
  if (error) throw error;
  if (!row?.payload) {
    await cloud.auth.signOut();
    throw new Error("Aucun espace Resale Studio trouvé pour ce compte.");
  }
  return { user: auth.user, workspace: row.payload, updatedAt: row.updated_at };
}

export async function restoreCloudSession() {
  if (!cloud) return null;
  const { data } = await cloud.auth.getSession();
  const user = data.session?.user;
  if (!user?.id) return null;
  const { data: row, error } = await cloud.from("workspaces").select("payload,updated_at").eq("id", user.id).maybeSingle();
  if (error) throw error;
  return row?.payload ? { user, workspace: row.payload, updatedAt: row.updated_at } : null;
}

export function summarizeWorkspace(workspace = {}) {
  const sales = Array.isArray(workspace.sales) ? workspace.sales : [];
  const products = Array.isArray(workspace.products) ? workspace.products : [];
  const expenses = Array.isArray(workspace.expenses) ? workspace.expenses : [];
  const sum = (items, getter) => items.reduce((total, item) => total + (Number(getter(item)) || 0), 0);
  const quantity = item => Number(item.qty) || 1;
  const revenueOf = item => Number(item.price) * quantity(item);
  const costOf = item => Number(item.cost) * quantity(item);
  const feesOf = item => Number(item.fees) || 0;
  const revenue = sum(sales, revenueOf);
  const cost = sum(sales, costOf);
  const fees = sum(sales, feesOf);
  const expenseTotal = sum(expenses, x => x.amount ?? x.price);
  const now = new Date();
  const monthKey = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
  const monthSales = sales.filter(x => String(x.date || "").slice(0, 7) === monthKey);
  const monthExpenses = expenses.filter(x => String(x.date || "").slice(0, 7) === monthKey);
  const monthRevenue = sum(monthSales, revenueOf);
  const monthCost = sum(monthSales, costOf);
  const monthFees = sum(monthSales, feesOf);
  const monthExpenseTotal = sum(monthExpenses, x => x.amount ?? x.price);
  return {
    salesCount: sales.length,
    productsCount: products.length,
    revenue,
    profit: revenue - cost - fees - expenseTotal,
    monthRevenue,
    monthProfit: monthRevenue - monthCost - monthFees - monthExpenseTotal,
    stockCount: products.filter(x => Number(x.qty) > 0).length
  };
}


export async function loadBotOpportunities() {
  if (!cloud) throw new Error('Configuration Supabase manquante.');
  const { data: authData, error: authError } = await cloud.auth.getUser();
  if (authError) throw authError;
  if (!authData?.user?.id) throw new Error('Connecte-toi à ton compte pour consulter les opportunités.');
  const { data, error } = await cloud.from('resale_opportunities').select('id,title,platform,purchase_price,resale_estimate,fees,profit,margin,score,recommendation,listing_url,image_url,created_at').eq('user_id', authData.user.id).order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  return data || [];
}
