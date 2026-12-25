import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

const clean = value => String(value || "").replace(/\\s+/g, "");
const url = clean(process.env.EXPO_PUBLIC_SUPABASE_URL).replace(/\\/+$/, "");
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
  const purchases = Array.isArray(workspace.purchases) ? workspace.purchases : [];
  const products = Array.isArray(workspace.products) ? workspace.products : [];
  const expenses = Array.isArray(workspace.expenses) ? workspace.expenses : [];
  const sum = (items, getter) => items.reduce((total, item) => total + (Number(getter(item)) || 0), 0);
  const revenue = sum(sales, x => Number(x.price) * (Number(x.qty) || 1));
  const cost = sum(sales, x => Number(x.cost) * (Number(x.qty) || 1));
  const fees = sum(sales, x => x.fees);
  const expenseTotal = sum(expenses, x => x.amount ?? x.price);
  const monthKey = new Date().toISOString().slice(0, 7);
  const monthSales = sales.filter(x => String(x.date || "").slice(0, 7) === monthKey);
  const monthRevenue = sum(monthSales, x => Number(x.price) * (Number(x.qty) || 1));
  const monthCost = sum(monthSales, x => Number(x.cost) * (Number(x.qty) || 1));
  const monthFees = sum(monthSales, x => x.fees);
  return {
    salesCount: sales.length, productsCount: products.length, purchasesCount: purchases.length,
    revenue, profit: revenue - cost - fees - expenseTotal,
    monthRevenue, monthProfit: monthRevenue - monthCost - monthFees,
    stockCount: products.filter(x => Number(x.qty) > 0).length
  };
}
