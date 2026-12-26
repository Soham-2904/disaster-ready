export type Priority = "high" | "medium" | "low";

export interface PreparednessTask {
  id: string;
  title: string;
  category: TaskCategory;
  priority: Priority;
  completed: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type TaskCategory =
  | "communication"
  | "supplies"
  | "documents"
  | "household"
  | "medical"
  | "transport";

export type KitCategory =
  | "food-water"
  | "first-aid"
  | "lighting"
  | "documents"
  | "communication"
  | "hygiene";

export interface KitItem {
  id: string;
  name: string;
  category: KitCategory;
  quantity: number;
  ready: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type Severity = "informational" | "advisory" | "warning" | "critical";

export interface DemoAlert {
  id: string;
  title: string;
  description: string;
  severity: Severity;
  category: string;
  issuedAt: string;
  source: string;
  isDemo: true;
  read: boolean;
}

/** An official information source cited at the end of a safety guide. */
export interface GuideSource {
  /** Publishing organisation, e.g. "India Meteorological Department (IMD)" */
  org: string;
  /** Page or resource title */
  title: string;
  url: string;
  /** Short explanation of why this source is useful to the reader */
  why: string;
  /** National (all-India) guidance vs Punjab-specific guidance */
  scope: "national" | "punjab";
}

export interface Guide {
  slug: string;
  title: string;
  category: "flood" | "earthquake" | "wildfire" | "storm" | "general";
  summary: string;
  readMinutes: number;
  featured?: boolean;
  updatedAt: string;
  overview: string;
  causes: string[];
  preparation: string[];
  safety: string[];
  recovery: string[];
  misconceptions: { claim: string; reality: string }[];
  sources: GuideSource[];
}

export type ResourceType = "shelter" | "hospital" | "fire" | "public";

export interface DemoResource {
  id: string;
  name: string;
  type: ResourceType;
  lat: number;
  lng: number;
  area: string;
  note: string;
  isDemo: true;
}

export interface UserProfile {
  displayName: string;
  email: string;
  location: string;
  householdSize: number;
  language: "en" | "hi";
  theme: "light" | "dark" | "system";
  notifications: {
    alerts: boolean;
    weeklyDigest: boolean;
    preparednessReminders: boolean;
  };
}

export interface ActivityEntry {
  id: string;
  label: string;
  at: string;
  kind: "task" | "kit" | "guide" | "alert" | "system";
}
