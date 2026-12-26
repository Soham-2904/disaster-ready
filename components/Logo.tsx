import Link from "next/link";

/**
 * DisasterReady logo — an original mark: a shield (protection) containing
 * a house roofline and a pulse line (readiness + emergency response).
 */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role="img"
      aria-label="DisasterReady logo"
      className="shrink-0"
    >
      <defs>
        <linearGradient id="dr-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#14B8A6" />
          <stop offset="100%" stopColor="#3B82F6" />
        </linearGradient>
      </defs>
      <path
        d="M24 3 L41 9 V24 C41 34 33.5 41.5 24 45 C14.5 41.5 7 34 7 24 V9 Z"
        fill="url(#dr-grad)"
      />
      <path
        d="M24 7.5 L37 12 V24 C37 31.5 31.5 37.5 24 40.5 C16.5 37.5 11 31.5 11 24 V12 Z"
        fill="#101B2D"
        opacity="0.92"
      />
      {/* roofline */}
      <path
        d="M15 24 L24 15.5 L33 24"
        fill="none"
        stroke="#2DD4BF"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* pulse line */}
      <path
        d="M14 29 H20 L22.5 24.5 L26 32.5 L28.5 29 H34"
        fill="none"
        stroke="#F59E0B"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="DisasterReady home">
      <LogoMark size={compact ? 30 : 36} />
      {!compact && (
        <span className="leading-tight">
          <span className="block text-[17px] font-bold tracking-tight text-ink">
            Disaster<span className="text-accent">Ready</span>
          </span>
          <span className="block text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
            Emergency Intelligence
          </span>
        </span>
      )}
    </Link>
  );
}
