import Link from "next/link";
import {
  ArrowRight,
  Bell,
  BookOpen,
  Bot,
  CheckSquare,
  Droplets,
  Flame,
  Map as MapIcon,
  Package,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Waves,
  Wind,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Card, Badge, ProgressBar } from "@/components/ui";
import { GUIDES, DEMO_STATS } from "@/lib/data";

const FEATURES = [
  { icon: CheckSquare, title: "Smart Preparedness Planner", text: "Interactive checklists across six categories with priorities, progress tracking and personalised recommendations." },
  { icon: Package, title: "Emergency Kit Builder", text: "Organise food, water, first-aid, lighting and documents into a tracked, ready-to-go household kit." },
  { icon: BookOpen, title: "Safety Education Centre", text: "Evidence-based guides for floods, earthquakes, wildfires and storms, sourced from official emergency agencies." },
  { icon: MapIcon, title: "Emergency Resource Map", text: "Interactive maps of shelters, hospitals and fire stations — architected for verified official datasets." },
  { icon: Bot, title: "AI Preparedness Assistant", text: "Ask about preparedness, kit requirements and safety guidance, powered by Gemini with strict safety guardrails." },
  { icon: Bell, title: "Alert & Notification Centre", text: "Severity-based alert cards with read states and preferences — ready for verified official alert feeds." },
];

const CATEGORIES = [
  { icon: Waves, name: "Floods", slug: "floods", text: "Riverine and flash flooding, storm surge and safe evacuation." },
  { icon: TrendingUp, name: "Earthquakes", slug: "earthquakes", text: "Drop, Cover and Hold On — plus securing your home before shaking starts." },
  { icon: Flame, name: "Wildfires", slug: "wildfires", text: "Defensible space, evacuation planning and smoke health protection." },
  { icon: Wind, name: "Storms & Cyclones", slug: "storms-cyclones", text: "Severe weather, cyclone warnings and post-storm recovery." },
];

const STEPS = [
  { n: "01", title: "Assess your risk", text: "Explore safety guides for the disasters most relevant to your region and household." },
  { n: "02", title: "Plan & pack", text: "Work through the preparedness planner and build your emergency kit item by item." },
  { n: "03", title: "Stay informed", text: "Use the resource map and alert centre to know where to go and what to expect." },
  { n: "04", title: "Review & improve", text: "Track your preparedness score, export reports and keep your plan current." },
];

export default function HomePage() {
  const featured = GUIDES.filter((g) => g.featured);

  return (
    <div className="min-h-screen">
      <Navbar />

      {/* ── Hero ─────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-brand-teal/10 via-transparent to-brand-blue/10"
        />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-2 lg:pb-24 lg:pt-20">
          <div className="animate-fade-up">
            <Badge tone="teal" className="mb-5">
              <Sparkles size={12} aria-hidden /> AI-Powered Emergency Intelligence
            </Badge>
            <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-[56px]">
              Prepared Today.
              <span className="block bg-gradient-to-r from-brand-teal to-brand-blue bg-clip-text text-transparent">
                Safer Tomorrow.
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
              An intelligent platform helping individuals and communities prepare for
              emergencies, understand disaster risks and build a safer future.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-teal to-brand-blue px-6 py-3 text-sm font-semibold text-white shadow-pop transition hover:opacity-90"
              >
                Get Prepared <ArrowRight size={16} aria-hidden />
              </Link>
              <Link
                href="/guides"
                className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-6 py-3 text-sm font-semibold text-ink shadow-card transition hover:bg-surface2"
              >
                Explore Safety Guides
              </Link>
            </div>
            <p className="mt-6 text-[13px] text-muted">
              Free to use · Works offline for saved guides · Light &amp; dark mode
            </p>
          </div>

          {/* Hero visual: readiness dashboard mock */}
          <div className="animate-fade-up" aria-hidden>
            <Card className="p-5 shadow-pop sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[13px] font-medium text-muted">Household readiness</p>
                  <p className="text-3xl font-bold text-ink">72%</p>
                </div>
                <Badge tone="teal">
                  <ShieldCheck size={12} /> On track
                </Badge>
              </div>
              <div className="mt-5 space-y-4">
                {[
                  { label: "Preparedness tasks", value: 68, tone: "teal" as const },
                  { label: "Emergency kit", value: 83, tone: "blue" as const },
                  { label: "Family plan", value: 100, tone: "teal" as const },
                  { label: "Documents secured", value: 45, tone: "amber" as const },
                ].map((r) => (
                  <div key={r.label}>
                    <div className="mb-1.5 flex justify-between text-[13px]">
                      <span className="text-ink">{r.label}</span>
                      <span className="font-semibold text-muted">{r.value}%</span>
                    </div>
                    <ProgressBar value={r.value} tone={r.tone} />
                  </div>
                ))}
              </div>
              <div className="mt-6 grid grid-cols-3 gap-3 text-center">
                {[
                  { icon: Droplets, label: "Water", ok: true },
                  { icon: Package, label: "Kit", ok: true },
                  { icon: Bell, label: "Alerts", ok: false },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl bg-surface2 px-2 py-3">
                    <s.icon size={18} className="mx-auto text-accent" />
                    <p className="mt-1 text-[12px] font-medium text-ink">{s.label}</p>
                    <p className="text-[11px] text-muted">{s.ok ? "Ready" : "Action needed"}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* ── Features ─────────────────────────────────────────────────── */}
      <section id="features" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-ink">Everything you need to be ready</h2>
          <p className="mt-3 text-muted">
            A complete preparedness toolkit — from planning and packing to education,
            maps and intelligent assistance.
          </p>
        </div>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <Card key={f.title} className="p-6 transition hover:shadow-pop">
              <span className="inline-flex rounded-xl bg-[var(--accent-soft)] p-3 text-accent">
                <f.icon size={22} aria-hidden />
              </span>
              <h3 className="mt-4 text-base font-semibold text-ink">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{f.text}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* ── Disaster categories ──────────────────────────────────────── */}
      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-bold tracking-tight text-ink">Disaster categories</h2>
          <p className="mt-2 max-w-2xl text-muted">
            Start with the hazards most relevant to your region. Each guide covers
            preparation, response and recovery with official sources.
          </p>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {CATEGORIES.map((c) => (
              <Link key={c.slug} href={`/guides/${c.slug}`}>
                <Card className="h-full p-6 transition hover:shadow-pop">
                  <span className="inline-flex rounded-xl bg-[rgba(59,130,246,0.12)] p-3 text-accent2">
                    <c.icon size={22} aria-hidden />
                  </span>
                  <h3 className="mt-4 text-base font-semibold text-ink">{c.name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{c.text}</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-[13px] font-semibold text-accent">
                    Read guide <ArrowRight size={14} aria-hidden />
                  </span>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── How it works ─────────────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight text-ink">How DisasterReady works</h2>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s) => (
            <Card key={s.n} className="p-6">
              <p className="text-sm font-bold tracking-widest text-accent">{s.n}</p>
              <h3 className="mt-2 text-base font-semibold text-ink">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{s.text}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* ── Benefits + stats ─────────────────────────────────────────── */}
      <section id="about" className="border-y border-line bg-surface">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-bold tracking-tight text-ink">
              Preparedness saves lives — and recovery time
            </h2>
            <p className="mt-3 leading-relaxed text-muted">
              Households that prepare in advance recover faster, need less emergency
              assistance and can help their neighbours. DisasterReady turns
              preparedness from a chore into a guided, trackable routine.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-ink">
              {[
                "Know exactly what to do before, during and after a disaster",
                "Keep your household kit complete and up to date",
                "Access trusted guidance even offline",
                "Track progress and export reports for your family",
              ].map((b) => (
                <li key={b} className="flex items-start gap-2.5">
                  <ShieldCheck size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-ink">Household preparedness</h3>
              <Badge tone="amber">Demonstration data</Badge>
            </div>
            <div className="mt-5 space-y-5">
              {DEMO_STATS.map((s) => (
                <div key={s.label}>
                  <div className="mb-1.5 flex justify-between text-sm">
                    <span className="text-ink">{s.label}</span>
                    <span className="font-bold text-ink">{s.value}%</span>
                  </div>
                  <ProgressBar value={s.value} tone="blue" />
                </div>
              ))}
            </div>
            <p className="mt-4 text-[12px] italic text-muted">
              Illustrative statistics shown for demonstration only — not sourced from
              a real survey.
            </p>
          </div>
        </div>
      </section>

      {/* ── Featured guides ──────────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-3xl font-bold tracking-tight text-ink">Featured safety guides</h2>
            <p className="mt-2 text-muted">Aligned with guidance from official emergency-management agencies.</p>
          </div>
          <Link href="/guides" className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline">
            View all guides <ArrowRight size={15} aria-hidden />
          </Link>
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((g) => (
            <Link key={g.slug} href={`/guides/${g.slug}`}>
              <Card className="flex h-full flex-col p-6 transition hover:shadow-pop">
                <Badge tone="teal" className="w-fit capitalize">{g.category}</Badge>
                <h3 className="mt-3 text-base font-semibold text-ink">{g.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{g.summary}</p>
                <p className="mt-4 text-[12px] text-muted">{g.readMinutes} min read · Updated {g.updatedAt}</p>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {/* ── CTA ──────────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy-900 via-navy-800 to-navy-700 px-6 py-14 text-center shadow-pop sm:px-12">
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-r from-brand-teal/20 to-brand-blue/20" />
          <div className="relative">
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Start your preparedness journey today
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-white/75">
              Create your free account, build your kit and work through your personalised
              preparedness plan in minutes.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/register" className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-navy-900 transition hover:bg-white/90">
                Get Prepared <ArrowRight size={16} aria-hidden />
              </Link>
              <Link href="/guides" className="inline-flex items-center gap-2 rounded-xl border border-white/30 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10">
                Explore Safety Guides
              </Link>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
