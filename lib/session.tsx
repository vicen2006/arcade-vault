"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

export interface SessionUser {
  id: string;
  name: string; // profiles.username
}

interface SessionContextValue {
  user: SessionUser | null;
  loading: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

// Clave de la sesión mock anterior (SPEC 01); se borra una vez al montar.
const LEGACY_STORAGE_KEY = "av_user";

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  // Empieza en null para coincidir con el HTML del servidor; se lee tras el montaje.
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (authUser: User | null) => {
      if (!authUser) {
        setUser(null);
        return;
      }
      const { data } = await supabase
        .from("profiles")
        .select("username")
        .eq("id", authUser.id)
        .maybeSingle();
      setUser({ id: authUser.id, name: data?.username ?? "JUGADOR" });
    },
    [supabase],
  );

  const refresh = useCallback(async () => {
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();
    await load(authUser);
    setLoading(false);
  }, [supabase, load]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
  }, [supabase]);

  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {}

    // eslint-disable-next-line react-hooks/set-state-in-effect -- refresh() solo hace setState tras await (sincroniza con Supabase)
    void refresh();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        setUser(null);
      } else if (event === "SIGNED_IN" || event === "USER_UPDATED") {
        // Fuera del callback: llamar a Supabase dentro de él puede bloquear el cliente.
        setTimeout(() => void load(session?.user ?? null), 0);
      }
    });
    return () => subscription.unsubscribe();
  }, [supabase, refresh, load]);

  const value = useMemo(
    () => ({ user, loading, refresh, signOut }),
    [user, loading, refresh, signOut],
  );

  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession debe usarse dentro de <SessionProvider>");
  return ctx;
}
