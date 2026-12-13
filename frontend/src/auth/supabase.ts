import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || "").trim();
const supabaseKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ""
).trim();

export let supabase: SupabaseClient<Database> | null = null;
export let supabaseConfigurationError = "";

if (!supabaseUrl || !supabaseKey) {
  supabaseConfigurationError = "Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to frontend/.env, then restart Vite.";
} else {
  try {
    const url = new URL(supabaseUrl);
    const isLocalHttp = url.protocol === "http:"
      && (url.hostname === "localhost" || url.hostname === "127.0.0.1");
    if (url.protocol !== "https:" && !isLocalHttp) {
      throw new Error("Supabase URL must use HTTPS outside localhost.");
    }

    supabase = createClient<Database>(supabaseUrl, supabaseKey, {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: true,
        persistSession: true,
      },
    });
  } catch (error) {
    supabaseConfigurationError = error instanceof Error
      ? error.message
      : "Supabase configuration is invalid.";
  }
}

export const isSupabaseConfigured = supabase !== null;
