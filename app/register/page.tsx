"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthError, AuthFooter, AuthShell, DemoSessionForm, Spinner, SupabaseSetupNotice } from "@/components/AuthCard";
import { signUp } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase";
import { inputCls, labelCls } from "@/components/ui";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signUp(email.trim(), password, name.trim());
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell>
      <h1 className="text-2xl font-bold tracking-tight text-ink">Create your account</h1>
      <p className="mt-1 text-sm text-muted">Start building your preparedness plan today.</p>

      <div className="mt-5">
        <SupabaseSetupNotice />
      </div>

      {done ? (
        <div role="status" className="rounded-xl border border-line bg-surface2 p-4 text-sm text-ink">
          <p className="font-semibold">Check your inbox</p>
          <p className="mt-1 text-muted">
            If email confirmation is enabled in Supabase, we sent a confirmation link to{" "}
            <strong className="text-ink">{email}</strong>. Once confirmed, you can log in.
          </p>
          <button type="button" onClick={() => router.push("/login")} className="mt-3 rounded-xl bg-gradient-to-r from-brand-teal to-brand-blue px-4 py-2 text-sm font-semibold text-white">
            Go to login
          </button>
        </div>
      ) : (
        <>
          {error && <AuthError message={error} />}
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label htmlFor="name" className={labelCls}>Display name</label>
              <input id="name" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className={inputCls} />
            </div>
            <div>
              <label htmlFor="email" className={labelCls}>Email address</label>
              <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className={inputCls} />
            </div>
            <div>
              <label htmlFor="password" className={labelCls}>Password</label>
              <input id="password" type="password" required minLength={6} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Minimum 6 characters" className={inputCls} />
            </div>
            <button type="submit" disabled={busy || !isSupabaseConfigured} className="w-full rounded-xl bg-gradient-to-r from-brand-teal to-brand-blue px-5 py-2.5 text-sm font-semibold text-white shadow-card transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
              {busy ? <Spinner label="Creating account…" /> : "Create account"}
            </button>
            {!isSupabaseConfigured && (
              <p className="text-center text-[12px] text-muted">
                Registration is disabled until Supabase is configured — use the demo session below instead.
              </p>
            )}
          </form>
          <DemoSessionForm />
        </>
      )}

      <AuthFooter prompt="Already have an account?" link="/login" linkLabel="Login" />
    </AuthShell>
  );
}
