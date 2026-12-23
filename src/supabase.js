import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";

// GitHub Actions secrets copied with line breaks/spaces are normalized before
// they become HTTP headers in the Android app.
const cleanEnv = value => String(value || "").replace(/\s+/g, "");

export const supabaseUrl = cleanEnv(process.env.EXPO_PUBLIC_SUPABASE_URL).replace(/\/+$/, "");
export const supabaseAnonKey = cleanEnv(process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY);

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false
      }
    })
  : null;
