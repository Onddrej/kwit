"use client";

import type { User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { syncOwned } from "./store";

/** Prihlásený správca (alebo null). `loading` je true, kým sa nenačíta uložené prihlásenie. */
export function useUser(): { user: User | null; loading: boolean } {
  const [state, setState] = useState<{ user: User | null; loading: boolean }>({ user: null, loading: true });
  useEffect(() => {
    let live = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (live) setState({ user: data.session?.user ?? null, loading: false });
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (live) setState({ user: session?.user ?? null, loading: false });
      void syncOwned(session?.user.id ?? null);
    });
    return () => {
      live = false;
      sub.subscription.unsubscribe();
    };
  }, []);
  return state;
}

/** Pošle prihlasovací odkaz na e-mail. */
export async function sendLoginLink(email: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: { emailRedirectTo: `${window.location.origin}/profile` },
  });
  return error ? error.message : null;
}

export async function signOut() {
  await supabase.auth.signOut();
}
