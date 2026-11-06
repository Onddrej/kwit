import { createClient } from "@supabase/supabase-js";

/** Verejná adresa a publishable kľúč projektu; bezpečnosť zabezpečujú funkcie v databáze (RLS bez politík). */
export const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
