"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { AlertCircle, CheckCircle2, Info, Loader2 } from "lucide-react";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { isSupabaseConfigured } from "@/lib/supabase";
import { startDemoSession } from "@/lib/auth";

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between px-4 py-4 sm:px-6">
        <Logo />
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-7 shadow-pop sm:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}

export function AuthError({ message }: { message: string }) {
  return (
    <div role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-brand-red/40 bg-[var(--danger-soft)] p-3 text-[13px] text-ink">
      <AlertCircle size={16} className="mt-0.5 shrink-0 text-brand-red" aria-hidden />
      <span>{message}</span>
    </div>
  );
}

export function AuthSuccess({ message }: { message: string }) {
  return (
    <div role="status" className="mb-4 flex items-start gap-2 rounded-xl border border-brand-teal/40 bg-[var(--accent-soft)] p-3 text-[13px] text-ink">
      <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-brand-teal" aria-hidden />
      <span>{message}</span>
    </div>
  );
}

export function SupabaseSetupNotice() {
  if (isSupabaseConfigured) return null;
  return (
    <div className="mb-5 flex items-start gap-2 rounded-xl border border-brand-orange/40 bg-[var(--warn-soft)] p-3 text-[13px] text-ink">
      <Info size={16} className="mt-0.5 shrink-0 text-brand-orange" aria-hidden />
      <span>
        <strong className="font-semibold">Supabase not configured.</strong> Real
        authentication requires <code className="rounded bg-surface2 px-1">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
        <code className="rounded bg-surface2 px-1">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>. See the
        README for setup. You can still explore the app with a clearly-labelled local demo
        session below.
      </span>
    </div>
  );
}

export function DemoSessionForm({ redirectTo = "/dashboard" }: { redirectTo?: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  if (isSupabaseConfigured) return null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    startDemoSession(name.trim() || "Demo User", email.trim() || "demo@disasterready.local");
    router.push(redirectTo);
  };

  return (
    <div className="mt-6 border-t border-line pt-5">
      <p className="text-center text-[12px] font-semibold uppercase tracking-wider text-muted">
        Or continue with a local demo session
      </p>
      <form onSubmit={submit} className="mt-3 space-y-3">
        <div>
          <label htmlFor="demo-name" className="mb-1.5 block text-[13px] font-medium text-ink">Display name</label>
          <input id="demo-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Demo User" className="w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30" />
        </div>
        <div>
          <label htmlFor="demo-email" className="mb-1.5 block text-[13px] font-medium text-ink">Email</label>
          <input id="demo-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="demo@example.com" className="w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30" />
        </div>
        <button type="submit" className="w-full rounded-xl border border-line bg-surface2 px-5 py-2.5 text-sm font-semibold text-ink transition hover:bg-surface">
          Continue in demo mode
        </button>
      </form>
      <p className="mt-2 text-center text-[12px] text-muted">
        Demo sessions are stored only in this browser and are not Supabase accounts.
      </p>
    </div>
  );
}

export function AuthFooter({ prompt, link, linkLabel }: { prompt: string; link: string; linkLabel: string }) {
  return (
    <p className="mt-6 text-center text-sm text-muted">
      {prompt}{" "}
      <Link href={link} className="font-semibold text-accent hover:underline">
        {linkLabel}
      </Link>
    </p>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Loader2 size={16} className="animate-spin" aria-hidden /> {label}
    </span>
  );
}
