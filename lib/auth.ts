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

/**
 * The origin the user is actually browsing on, used to build the links Supabase
 * emails out. Browser-safe: during SSR / prerender there is no window, so it
 * falls back to the configured public site URL.
 *
 * This is what keeps confirmation and recovery emails pointing at the host the
 * user registered from (localhost, a tunnel, or the deployed domain) instead of
 * whatever happens to be set as the project's Site URL.
 */
export function siteOrigin(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  return configured && configured.trim() !== "" ? configured.trim().replace(/\/$/, "") : "http://localhost:3000";
}

export interface SignUpResult {
  /** True when Supabase created the user but withheld a session (email confirmation pending). */
  needsConfirmation: boolean;
  /**
   * True when Supabase reported no new identity, which is how it signals
   * "this email is already registered" while email confirmation is enabled
   * (deliberately ambiguous, to prevent account enumeration).
   */
  alreadyRegistered: boolean;
}

export async function signUp(email: string, password: string, name: string): Promise<SignUpResult> {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase is not configured. See README → Setup.");
  const { data, error } = await sb.auth.signUp({
    email,
    password,
    options: {
      data: { display_name: name },
      // Send the user back to whichever origin they signed up from. Supabase
      // appends this to the confirmation link as ?redirect_to=… and it must be
      // listed under Authentication → URL Configuration → Redirect URLs.
      emailRedirectTo: `${siteOrigin()}/login?confirmed=1`,
    },
  });
  if (error) throw new Error(error.message);

  const identities = data.user?.identities;
  return {
    needsConfirmation: !data.session,
    alreadyRegistered: Array.isArray(identities) && identities.length === 0,
  };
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
    // Must land on the page that actually hosts the "set a new password" form,
    // otherwise the emailed recovery link leaves the user signed in with no way
    // to choose a new password.
    redirectTo: `${siteOrigin()}/forgot-password?recovery=1`,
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
