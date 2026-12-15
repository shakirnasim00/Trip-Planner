"use client";

import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "./supabase/client";

export interface Profile {
  id: string;
  email: string | null;
  display_name: string | null;
  avatar_url: string | null;
}

export const PROFILE_CHANGED = "tripplanner:profile-changed";
const CHANGED = PROFILE_CHANGED;

/** Tell every useProfile() on the page (e.g. the header) to reload after an edit */
export function announceProfileChange() {
  window.dispatchEvent(new Event(CHANGED));
}

/**
 * The signed-in user and their profile row. The profiles table is the source of truth for name and
 * picture: Google rewrites the account's own metadata on every sign-in, which would undo edits.
 */
export function useProfile() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();
    setUser(data.user);
    if (data.user) {
      const { data: row } = await supabase
        .from("profiles")
        .select("id, email, display_name, avatar_url")
        .eq("id", data.user.id)
        .maybeSingle();
      setProfile(row);
    } else {
      setProfile(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    const { data } = createClient().auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") load();
    });
    window.addEventListener(CHANGED, load);
    return () => {
      data.subscription.unsubscribe();
      window.removeEventListener(CHANGED, load);
    };
  }, [load]);

  const meta = user?.user_metadata ?? {};
  const name: string = profile?.display_name || meta.full_name || meta.name || user?.email?.split("@")[0] || "";
  const avatar: string | null = profile ? profile.avatar_url : (meta.avatar_url ?? meta.picture ?? null);

  return { user, profile, name, avatar, loading, reload: load };
}
