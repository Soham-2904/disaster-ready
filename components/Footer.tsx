import Link from "next/link";
import { AlertTriangle, ExternalLink } from "lucide-react";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-4 max-w-md text-sm leading-relaxed text-muted">
            Be Prepared. Stay Informed. Stay Safe. DisasterReady helps individuals
            and communities prepare for natural disasters with intelligent planning
            tools and trusted safety education.
          </p>
          <div className="mt-5 flex items-start gap-2 rounded-xl border border-brand-orange/40 bg-[var(--warn-soft)] p-3 text-[13px] text-ink">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-brand-orange" aria-hidden />
            <span>
              In an immediate emergency in India, call 112 and follow the current
              instructions of your district administration and local authorities.
            </span>
          </div>
        </div>
        <nav aria-label="Platform">
          <h3 className="text-sm font-semibold text-ink">Platform</h3>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><Link className="hover:text-accent" href="/dashboard">Dashboard</Link></li>
            <li><Link className="hover:text-accent" href="/planner">Preparedness Planner</Link></li>
            <li><Link className="hover:text-accent" href="/kit">Emergency Kit</Link></li>
            <li><Link className="hover:text-accent" href="/assistant">AI Assistant</Link></li>
          </ul>
        </nav>
        <nav aria-label="Resources">
          <h3 className="text-sm font-semibold text-ink">Resources</h3>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li><Link className="hover:text-accent" href="/guides">Safety Guides</Link></li>
            <li><Link className="hover:text-accent" href="/map">Resource Map</Link></li>
            <li><Link className="hover:text-accent" href="/alerts">Alert Centre</Link></li>
            <li><Link className="hover:text-accent" href="/status">System status</Link></li>
            <li>
              <a className="inline-flex items-center gap-1 hover:text-accent" href="https://ndma.gov.in/" target="_blank" rel="noopener noreferrer">
                NDMA <ExternalLink size={12} aria-hidden />
              </a>
            </li>
            <li>
              <a className="inline-flex items-center gap-1 hover:text-accent" href="https://sachet.ndma.gov.in/" target="_blank" rel="noopener noreferrer">
                NDMA SACHET alerts <ExternalLink size={12} aria-hidden />
              </a>
            </li>
            <li>
              <a className="inline-flex items-center gap-1 hover:text-accent" href="https://mausam.imd.gov.in/" target="_blank" rel="noopener noreferrer">
                IMD weather warnings <ExternalLink size={12} aria-hidden />
              </a>
            </li>
            <li>
              <a className="inline-flex items-center gap-1 hover:text-accent" href="https://punjab.gov.in/" target="_blank" rel="noopener noreferrer">
                Government of Punjab <ExternalLink size={12} aria-hidden />
              </a>
            </li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-[12px] text-muted sm:px-6">
          <span>© {new Date().getFullYear()} DisasterReady. Educational platform — not a substitute for official emergency guidance.</span>
          <span>Demonstration statistics are labelled as such throughout the app.</span>
        </div>
      </div>
    </footer>
  );
}
