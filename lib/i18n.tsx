"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

/**
 * Lightweight multilingual architecture.
 * English is complete; Hindi covers core navigation/UI strings and the
 * dictionary structure makes additional languages a drop-in addition.
 */

export type Lang = "en" | "hi";

const en = {
  dashboard: "Dashboard",
  planner: "Preparedness Planner",
  kit: "Emergency Kit",
  guides: "Safety Guides",
  map: "Resource Map",
  alerts: "Alerts",
  assistant: "AI Assistant",
  profile: "Profile",
  settings: "Settings",
  logout: "Sign out",
  welcome: "Welcome back",
  demoMode: "Demo mode",
  getStarted: "Get Started",
  login: "Login",
  tagline: "Be Prepared. Stay Informed. Stay Safe.",
} as const;

const hi: Record<keyof typeof en, string> = {
  dashboard: "डैशबोर्ड",
  planner: "तैयारी योजनाकार",
  kit: "आपातकालीन किट",
  guides: "सुरक्षा मार्गदर्शिकाएँ",
  map: "संसाधन मानचित्र",
  alerts: "अलर्ट",
  assistant: "AI सहायक",
  profile: "प्रोफ़ाइल",
  settings: "सेटिंग्स",
  logout: "साइन आउट",
  welcome: "वापस स्वागत है",
  demoMode: "डेमो मोड",
  getStarted: "शुरू करें",
  login: "लॉगिन",
  tagline: "तैयार रहें। सूचित रहें। सुरक्षित रहें।",
};

type Dict = Record<keyof typeof en, string>;

const dicts: Record<Lang, Dict> = { en, hi };

interface LangContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: keyof typeof en) => string;
}

const LangContext = createContext<LangContextValue>({
  lang: "en",
  setLang: () => {},
  t: (k) => en[k],
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>("en");

  useEffect(() => {
    const stored = window.localStorage.getItem("dr-lang") as Lang | null;
    if (stored === "hi" || stored === "en") setLang(stored);
  }, []);

  const set = (l: Lang) => {
    window.localStorage.setItem("dr-lang", l);
    setLang(l);
  };

  return (
    <LangContext.Provider
      value={{ lang, setLang: set, t: (k) => dicts[lang][k] ?? en[k] }}
    >
      {children}
    </LangContext.Provider>
  );
}

export function useLang() {
  return useContext(LangContext);
}
