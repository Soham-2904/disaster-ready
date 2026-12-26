"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  Bell,
  Bot,
  CheckSquare,
  Home,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  Package,
  Settings,
  User,
  X,
} from "lucide-react";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { Badge } from "./ui";
import { cn } from "@/lib/cn";
import { signOut, useSessionUser } from "@/lib/auth";
import { useLang } from "@/lib/i18n";

const NAV = [
  { href: "/dashboard", labelKey: "dashboard" as const, icon: LayoutDashboard },
  { href: "/planner", labelKey: "planner" as const, icon: CheckSquare },
  { href: "/kit", labelKey: "kit" as const, icon: Package },
  { href: "/guides", labelKey: "guides" as const, icon: Home },
  { href: "/map", labelKey: "map" as const, icon: MapIcon },
  { href: "/alerts", labelKey: "alerts" as const, icon: Bell },
  { href: "/assistant", labelKey: "assistant" as const, icon: Bot },
  { href: "/profile", labelKey: "profile" as const, icon: User },
  { href: "/settings", labelKey: "settings" as const, icon: Settings },
];

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, demoMode } = useSessionUser();
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const drawerId = useId();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);

  // Close the mobile drawer whenever the route changes.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Escape closes the drawer; focus moves into it on open and back on close.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // no background scroll on mobile
    closeButtonRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  // Protected route: in connected mode a real session is required.
  useEffect(() => {
    if (!loading && !demoMode && !user) router.replace("/login");
  }, [loading, demoMode, user, router]);

  /**
   * Dashboard pages read their state from localStorage, which the server
   * cannot see. Rendering that content during SSR/hydration would therefore
   * always diverge from the browser and trigger React hydration errors, so
   * children are mounted on the client only — after the session has resolved.
   * The shell (navigation, header, theme) is still server-rendered.
   */
  const blocked = loading || (!demoMode && !user);

  const initials = (user?.name ?? "D")
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-5 py-4">
        <Logo />
        <button
          ref={closeButtonRef}
          type="button"
          className="rounded-lg p-1.5 text-muted hover:bg-surface2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 lg:hidden"
          aria-label="Close navigation menu"
          onClick={() => setOpen(false)}
        >
          <X size={20} />
        </button>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3" aria-label="Dashboard">
        {NAV.map(({ href, labelKey, icon: Icon }) => {
          const active =
            pathname === href || (href !== "/dashboard" && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2",
                active
                  ? "bg-[var(--accent-soft)] text-accent"
                  : "text-muted hover:bg-surface2 hover:text-ink"
              )}
            >
              <Icon size={18} aria-hidden />
              {t(labelKey)}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-line p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-teal to-brand-blue text-sm font-bold text-white">
            {initials}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink">{user?.name ?? "Guest"}</p>
            <p className="truncate text-[12px] text-muted">{user?.email ?? "—"}</p>
          </div>
          <button
            type="button"
            onClick={async () => {
              await signOut();
              router.push("/");
            }}
            aria-label={t("logout")}
            className="rounded-lg p-2 text-muted transition hover:bg-surface2 hover:text-brand-red"
          >
            <LogOut size={18} />
          </button>
        </div>
        {user?.isDemo && (
          <Badge tone="amber" className="mt-3 w-full justify-center">
            Local demo session — not connected to Supabase
          </Badge>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen">
      {/* Mobile top bar */}
      <div className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur-md lg:hidden">
        <button
          ref={menuButtonRef}
          type="button"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
          aria-label={open ? "Close navigation" : "Open navigation"}
          aria-expanded={open}
          aria-controls={drawerId}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
        </button>
        <Logo compact />
        <div className="ml-auto">
          <ThemeToggle />
        </div>
      </div>

      {/* Sidebar (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-line bg-surface lg:block">
        {sidebar}
      </aside>

      {/* Sidebar (mobile drawer) */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation overlay"
            tabIndex={-1}
            className="absolute inset-0 h-full w-full bg-navy-950/60"
            onClick={() => setOpen(false)}
          />
          <aside
            id={drawerId}
            role="dialog"
            aria-modal="true"
            aria-label="Dashboard navigation"
            className="absolute inset-y-0 left-0 flex w-[min(18rem,85vw)] max-w-full flex-col overflow-y-auto border-r border-line bg-surface shadow-pop"
          >
            {sidebar}
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <div className="mx-auto w-full max-w-6xl overflow-x-hidden px-4 py-6 sm:px-6 lg:py-8">
          {blocked ? (
            <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center">
              <span
                aria-hidden
                className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-brand-teal motion-reduce:animate-none"
              />
              <p className="text-sm text-muted">
                {loading ? "Checking your session…" : "Redirecting to sign in…"}
              </p>
            </div>
          ) : (
            children
          )}
        </div>
      </div>
    </div>
  );
}
