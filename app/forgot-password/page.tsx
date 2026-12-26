"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { AuthError, AuthFooter, AuthShell, Spinner, SupabaseSetupNotice } from "@/components/AuthCard";
import { hasRecoverySession, requestPasswordReset, updatePassword } from "@/lib/auth";
import { isSupabaseConfigured, getSupabase } from "@/lib/supabase";
import { inputCls, labelCls } from "@/components/ui";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  // Recovery link handling: when the emailed link is opened, Supabase creates a
  // short-lived session and the user must set a new password here.
  const [recovery, setRecovery] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [updated, setUpdated] = useState(false);

  useEffect(() => {
    let active = true;
    void hasRecoverySession().then((ok) => {
      if (active && ok) setRecovery(true);
    });
    const sb = getSupabase();
    const sub = sb?.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    return () => {
      active = false;
      sub?.data.subscription.unsubscribe();
    };
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await requestPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send reset email.");
    } finally {
      setBusy(false);
    }
  };

  const savePassword = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Use at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await updatePassword(password);
      setUpdated(true);
      setPassword("");
      setConfirm("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update your password.");
    } finally {
      setBusy(false);
    }
  };

  if (recovery) {
    return (
      <AuthShell>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Set a new password</h1>
        <p className="mt-1 text-sm text-muted">
          You opened a recovery link. Choose a new password for your account.
        </p>

        {updated ? (
          <div role="status" className="mt-5 rounded-xl border border-line bg-surface2 p-4 text-sm text-ink">
            <p className="font-semibold">Password updated</p>
            <p className="mt-1 text-muted">You can now sign in with your new password.</p>
            <Link
              href="/login"
              className="mt-3 inline-flex rounded-xl bg-gradient-to-r from-brand-teal to-brand-blue px-4 py-2 text-sm font-semibold text-white"
            >
              Go to login
            </Link>
          </div>
        ) : (
          <>
            {error && <AuthError message={error} />}
            <form onSubmit={savePassword} className="mt-5 space-y-4">
              <div>
                <label htmlFor="new-password" className={labelCls}>
                  New password
                </label>
                <input
                  id="new-password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label htmlFor="confirm-password" className={labelCls}>
                  Confirm new password
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className={inputCls}
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-gradient-to-r from-brand-teal to-brand-blue px-5 py-2.5 text-sm font-semibold text-white shadow-card transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? <Spinner label="Updating…" /> : "Update password"}
              </button>
            </form>
          </>
        )}

        <AuthFooter prompt="Back to" link="/login" linkLabel="login" />
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <h1 className="text-2xl font-bold tracking-tight text-ink">Reset your password</h1>
      <p className="mt-1 text-sm text-muted">
        Enter your account email and we will send you a password reset link.
      </p>

      <div className="mt-5">
        <SupabaseSetupNotice />
      </div>

      {sent ? (
        <div role="status" className="rounded-xl border border-line bg-surface2 p-4 text-sm text-ink">
          <p className="font-semibold">Reset email sent</p>
          <p className="mt-1 text-muted">
            If an account exists for <strong className="text-ink">{email}</strong>, a reset
            link is on its way. Check your spam folder if it does not arrive.
          </p>
        </div>
      ) : (
        <>
          {error && <AuthError message={error} />}
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label htmlFor="email" className={labelCls}>Email address</label>
              <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={inputCls} />
            </div>
            <button type="submit" disabled={busy || !isSupabaseConfigured} className="w-full rounded-xl bg-gradient-to-r from-brand-teal to-brand-blue px-5 py-2.5 text-sm font-semibold text-white shadow-card transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
              {busy ? <Spinner label="Sending…" /> : "Send reset link"}
            </button>
          </form>
        </>
      )}

      <AuthFooter prompt="Remembered it?" link="/login" linkLabel="Back to login" />
    </AuthShell>
  );
}
