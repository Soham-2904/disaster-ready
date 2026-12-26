"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthError, AuthFooter, AuthShell, AuthSuccess, DemoSessionForm, Spinner, SupabaseSetupNotice } from "@/components/AuthCard";
import { signUp, siteOrigin, type SignUpResult } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase";
import { inputCls, labelCls } from "@/components/ui";

/**
 * Turn a Supabase auth failure into something a person can act on.
 * Supabase messages are terse and sometimes internal ("AuthApiError …"); these
 * are matched on substring so they survive small wording changes.
 */
function describeSignUpError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("already registered") || m.includes("already exists") || m.includes("user already")) {
    return "An account with this email already exists. Log in instead, or use “Forgot password?” to set a new password.";
  }
  if (m.includes("rate limit") || m.includes("too many") || m.includes("only request this after")) {
    return "Too many emails have been sent recently. Wait a few minutes and try again — the default Supabase mailer allows only a few per hour.";
  }
  if (m.includes("password should be") || m.includes("weak password") || m.includes("password is too short")) {
    return "That password is too short. Use at least 6 characters — longer is better.";
  }
  if (m.includes("unable to validate email") || m.includes("invalid email") ||
      m.includes("is invalid") || m.includes("email address is invalid") ||
      m.includes("invalid format")) {
    return "That email address doesn’t look valid. Check it and try again.";
  }
  if (m.includes("signup") && m.includes("disabled")) {
    return "New sign-ups are disabled for this Supabase project. Enable them under Authentication → Providers → Email.";
  }
  if (m.includes("failed to fetch") || m.includes("network") || m.includes("load failed")) {
    return "Could not reach Supabase. Check your internet connection and that the project URL is correct.";
  }
  return message;
}

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [result, setResult] = useState<SignUpResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const outcome = await signUp(email.trim(), password, name.trim());
      setResult(outcome);

      if (!outcome.needsConfirmation) {
        // The project has email confirmation switched off, so Supabase returned a
        // session: the user is already signed in. (We never change that setting.)
        setSuccess("Account created and you’re signed in. Taking you to your dashboard…");
        router.push("/dashboard");
        return;
      }

      setDone(true);
    } catch (err) {
      setError(describeSignUpError(err instanceof Error ? err.message : "Registration failed. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  // Shown to the user so the confirmation link's destination is unambiguous.
  // In production this is the canonical site URL, which can differ from the
  // address bar (e.g. a tunnel or preview host); on localhost it is the address
  // bar itself.
  const origin = siteOrigin();

  return (
    <AuthShell>
      <h1 className="text-2xl font-bold tracking-tight text-ink">Create your account</h1>
      <p className="mt-1 text-sm text-muted">Start building your preparedness plan today.</p>

      <div className="mt-5">
        <SupabaseSetupNotice />
      </div>

      {done ? (
        <div role="status" aria-live="polite" className="rounded-xl border border-line bg-surface2 p-4 text-sm text-ink">
          <p className="flex items-center gap-2 font-semibold">
            <span aria-hidden className="inline-block h-2 w-2 rounded-full bg-brand-teal" />
            Check your inbox to confirm
          </p>
          <p className="mt-1 text-muted">
            We sent a confirmation link to <strong className="text-ink">{email}</strong>. Open it to activate your
            account — you’ll come back to <span className="break-all text-ink">{origin}</span> and can then log in.
          </p>
          <p className="mt-2 text-[12.5px] text-muted">
            Nothing yet? Check your spam folder, and allow a couple of minutes. Supabase’s default mailer is
            rate-limited, so avoid requesting several emails in a row.
          </p>
          {result?.alreadyRegistered && (
            <p className="mt-2 text-[12.5px] text-muted">
              If this address was already registered, no new account was created — use <strong>Login</strong> or{" "}
              <Link href="/forgot-password" className="text-accent hover:underline">Forgot password?</Link>
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => router.push("/login")} className="rounded-xl bg-gradient-to-r from-brand-teal to-brand-blue px-4 py-2 text-sm font-semibold text-white">
              Go to login
            </button>
            <button
              type="button"
              onClick={() => {
                setDone(false);
                setSuccess(null);
              }}
              className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink"
            >
              Use a different email
            </button>
          </div>
        </div>
      ) : (
        <>
          {success && <AuthSuccess message={success} />}
          {error && <AuthError message={error} />}
          <form onSubmit={submit} className="space-y-4" noValidate={false}>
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
            <p className="text-center text-[12px] text-muted">
              You’ll receive a confirmation email before you can log in.
            </p>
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
