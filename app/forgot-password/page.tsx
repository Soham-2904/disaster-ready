"use client";

import { useState, type FormEvent } from "react";
import { AuthError, AuthFooter, AuthShell, Spinner, SupabaseSetupNotice } from "@/components/AuthCard";
import { requestPasswordReset } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase";
import { inputCls, labelCls } from "@/components/ui";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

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
