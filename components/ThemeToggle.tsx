"use client";

import { useState } from "react";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useTheme, type ThemeMode } from "@/lib/theme";

const OPTIONS: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export function ThemeToggle() {
  const { mode, resolved, setMode } = useTheme();
  const [open, setOpen] = useState(false);
  const Icon = resolved === "dark" ? Moon : Sun;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Change theme"
        className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-ink shadow-card transition hover:bg-surface2"
      >
        <Icon size={18} aria-hidden />
      </button>
      {open && (
        <>
          <button
            type="button"
            aria-label="Close theme menu"
            className="fixed inset-0 z-10 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div
            role="menu"
            className="absolute right-0 z-20 mt-2 w-44 rounded-xl border border-line bg-surface p-1.5 shadow-pop"
          >
            {OPTIONS.map(({ value, label, icon: I }) => (
              <button
                key={value}
                type="button"
                role="menuitemradio"
                aria-checked={mode === value}
                onClick={() => {
                  setMode(value);
                  setOpen(false);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink transition hover:bg-surface2"
              >
                <I size={16} aria-hidden />
                <span className="flex-1 text-left">{label}</span>
                {mode === value && <Check size={15} className="text-accent" aria-hidden />}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
