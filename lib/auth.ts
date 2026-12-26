"use client";

import { useEffect, useState } from "react";
import { getSupabase, isSupabaseConfigured } from "./supabase";
import { getDemoUser, setDemoUser, type DemoUser } from "./store";

/**
 * Authentication service.
 *
 * - Supabase configured → real Supabase Auth (email/password, session
 *   persistence, password recovery).
 * - Supabase NOT configured → no fake success. Auth pages show a setup
 *   notice and offer an explicitly-labelled local demo session instead.
 */

export interface SessionUser {
  name: string;
  email: string;
  isDemo: boolean;
}

export async function signUp(email: string, password: string, name: string) {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase is not configured. See README → Setup.");
  const { error } = await sb.auth.signUp({
    email,
    password,
    options: { data: { display_name: name } },
  });
  if (error) throw new Error(error.message);
}

export async function signIn(email: string, password: string) {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase is not configured. See README → Setup.");
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
}

export async function requestPasswordReset(email: string) {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase is not configured. See README → Setup.");
  const { error } = await sb.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/login`,
  });
  if (error) throw new Error(error.message);
}

/**
 * Complete a password recovery: Supabase emails a link that creates a short
 * recovery session; the user then sets a new password here.
 */
export async function updatePassword(password: string) {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase is not configured. See README → Setup.");
  const { error } = await sb.auth.updateUser({ password });
  if (error) throw new Error(error.message);
}

/**
 * True when the current page load is a Supabase recovery redirect (or any
 * short-lived session created by an emailed link), i.e. the user is allowed
 * to set a new password.
 */
export async function hasRecoverySession(): Promise<boolean> {
  const sb = getSupabase();
  if (!sb) return false;
  try {
    const { data } = await sb.auth.getSession();
    return Boolean(data.session);
  } catch {
    return false;
  }
}

export async function signOut() {
  setDemoUser(null);
  const sb = getSupabase();
  if (sb) await sb.auth.signOut();
}

/** Start an explicitly-labelled local demo session (demo mode only). */
export function startDemoSession(name: string, email: string): DemoUser {
  const user = { name: name || "Demo User", email: email || "demo@disasterready.local" };
  setDemoUser(user);
  return user;
}

export function useSessionUser(): {
  user: SessionUser | null;
  loading: boolean;
  demoMode: boolean;
} {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const sb = getSupabase();

    const applyDemo = () => {
      const demo = getDemoUser();
      if (mounted) {
        setUser(demo ? { name: demo.name, email: demo.email, isDemo: true } : null);
        setLoading(false);
      }
    };

    if (sb) {
      sb.auth.getSession().then(({ data }) => {
        if (!mounted) return;
        const u = data.session?.user;
        setUser(
          u
            ? {
                name:
                  (u.user_metadata?.display_name as string) ||
                  u.email?.split("@")[0] ||
                  "User",
                email: u.email ?? "",
                isDemo: false,
              }
            : null
        );
        setLoading(false);
      });
      const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
        const u = session?.user;
        setUser(
          u
            ? {
                name:
                  (u.user_metadata?.display_name as string) ||
                  u.email?.split("@")[0] ||
                  "User",
                email: u.email ?? "",
                isDemo: false,
              }
            : null
        );
      });
      return () => {
        mounted = false;
        sub.subscription.unsubscribe();
      };
    }

    applyDemo();
    return () => {
      mounted = false;
    };
  }, []);

  return { user, loading, demoMode: !isSupabaseConfigured };
}
