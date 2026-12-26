import type {
  DemoAlert,
  DemoResource,
  Guide,
  KitItem,
  PreparednessTask,
} from "./types";

/* ── Default preparedness tasks (seeded in demo mode) ─────────────────── */

export const DEFAULT_TASKS: PreparednessTask[] = [
  { id: "t1", title: "Create a household emergency contact list", category: "communication", priority: "high", completed: true, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
  { id: "t2", title: "Agree on an out-of-area meeting point", category: "communication", priority: "high", completed: true, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
  { id: "t3", title: "Store at least 3 days of drinking water", category: "supplies", priority: "high", completed: false, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
  { id: "t4", title: "Pack non-perishable food for 3 days", category: "supplies", priority: "high", completed: false, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
  { id: "t5", title: "Copy important documents (ID, insurance, medical)", category: "documents", priority: "high", completed: false, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
  { id: "t6", title: "Keep a waterproof document pouch ready", category: "documents", priority: "medium", completed: false, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
  { id: "t7", title: "Secure heavy furniture and shelves to walls", category: "household", priority: "medium", completed: false, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
  { id: "t8", title: "Know how to shut off gas, water and electricity", category: "household", priority: "high", completed: true, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
  { id: "t9", title: "Prepare a basic first-aid kit and learn CPR basics", category: "medical", priority: "high", completed: false, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
  { id: "t10", title: "List current medications and allergies for responders", category: "medical", priority: "medium", completed: false, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
  { id: "t11", title: "Keep a full fuel tank and know two evacuation routes", category: "transport", priority: "medium", completed: false, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
  { id: "t12", title: "Charge a power bank and keep a battery radio", category: "communication", priority: "medium", completed: false, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
];

export const DEFAULT_KIT: KitItem[] = [
  { id: "k1", name: "Drinking water (1 gallon per person/day)", category: "food-water", quantity: 3, ready: false, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
  { id: "k2", name: "Non-perishable food (3-day supply)", category: "food-water", quantity: 1, ready: false, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
  { id: "k3", name: "Manual can opener", category: "food-water", quantity: 1, ready: true, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
  { id: "k4", name: "Adhesive bandages & sterile dressings", category: "first-aid", quantity: 1, ready: true, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
  { id: "k5", name: "Antiseptic wipes & pain relievers", category: "first-aid", quantity: 1, ready: false, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
  { id: "k6", name: "Flashlight + extra batteries", category: "lighting", quantity: 1, ready: true, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
  { id: "k7", name: "Battery-powered radio", category: "lighting", quantity: 1, ready: false, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
  { id: "k8", name: "Copies of ID, insurance & medical records", category: "documents", quantity: 1, ready: false, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
  { id: "k9", name: "Whistle for signalling", category: "communication", quantity: 1, ready: false, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
  { id: "k10", name: "Power bank (fully charged)", category: "communication", quantity: 1, ready: false, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
  { id: "k11", name: "Hand sanitiser & wet wipes", category: "hygiene", quantity: 1, ready: true, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
  { id: "k12", name: "Dust masks & plastic sheeting", category: "hygiene", quantity: 1, ready: false, createdAt: "2026-11-02T09:00:00Z", updatedAt: "2026-11-02T09:00:00Z" },
];

/* ── Demonstration alerts (NEVER presented as real-time alerts) ───────── */

export const DEMO_ALERTS: DemoAlert[] = [
  {
    id: "a1",
    title: "Demonstration: Heavy rain advisory — riverine areas",
    description:
      "DEMO DATA. In a live deployment this card would carry a verified official warning. As a demonstration, it shows how DisasterReady presents severity, timestamps and source attribution.",
    severity: "advisory",
    category: "Flood",
    issuedAt: "2026-12-25T08:30:00Z",
    source: "DisasterReady demo feed",
    isDemo: true,
    read: false,
  },
  {
    id: "a2",
    title: "Demonstration: Heatwave preparedness reminder",
    description:
      "DEMO DATA. Seasonal preparedness reminders would appear here once connected to official feeds. Use this period to review your emergency kit and check on vulnerable neighbours.",
    severity: "informational",
    category: "Preparedness",
    issuedAt: "2026-12-24T10:00:00Z",
    source: "DisasterReady demo feed",
    isDemo: true,
    read: false,
  },
  {
    id: "a3",
    title: "Demonstration: Severe thunderstorm watch — coastal districts",
    description:
      "DEMO DATA. A watch means conditions are favourable for severe weather. In production, this would link directly to the issuing authority's alert with an official reference number.",
    severity: "warning",
    category: "Storm",
    issuedAt: "2026-12-23T14:15:00Z",
    source: "DisasterReady demo feed",
    isDemo: true,
    read: true,
  },
  {
    id: "a4",
    title: "Demonstration: Air quality advisory — smoke haze",
    description:
      "DEMO DATA. Air-quality advisories would be sourced from the national environmental agency. Sensitive groups are advised to limit outdoor exertion during such events.",
    severity: "advisory",
    category: "Wildfire",
    issuedAt: "2026-12-22T07:45:00Z",
    source: "DisasterReady demo feed",
    isDemo: true,
    read: true,
  },
  {
    id: "a5",
    title: "Demonstration: Earthquake drill scheduled",
    description:
      "DEMO DATA. Community drills are announced here in production. Practising Drop, Cover and Hold On takes under a minute and can be life-saving.",
    severity: "informational",
    category: "Earthquake",
    issuedAt: "2026-12-20T09:00:00Z",
    source: "DisasterReady demo feed",
    isDemo: true,
    read: true,
  },
];

/* ── Demonstration map resources (fictional, clearly labelled) ────────── */

export const DEMO_RESOURCES: DemoResource[] = [
  { id: "r1", name: "Demo Community Shelter — Northgate Hall", type: "shelter", lat: 28.6139, lng: 77.209, area: "Central District (demo)", note: "Demonstration location — not a verified facility.", isDemo: true },
  { id: "r2", name: "Demo Relief Shelter — Riverside School", type: "shelter", lat: 28.598, lng: 77.235, area: "East District (demo)", note: "Demonstration location — not a verified facility.", isDemo: true },
  { id: "r3", name: "Demo General Hospital — City Care", type: "hospital", lat: 28.625, lng: 77.19, area: "West District (demo)", note: "Demonstration location — not a verified facility.", isDemo: true },
  { id: "r4", name: "Demo Clinic — Lakeside Medical", type: "hospital", lat: 28.58, lng: 77.21, area: "South District (demo)", note: "Demonstration location — not a verified facility.", isDemo: true },
  { id: "r5", name: "Demo Fire Station — Station 4", type: "fire", lat: 28.61, lng: 77.24, area: "Central District (demo)", note: "Demonstration location — not a verified facility.", isDemo: true },
  { id: "r6", name: "Demo Fire Station — Station 9", type: "fire", lat: 28.595, lng: 77.175, area: "West District (demo)", note: "Demonstration location — not a verified facility.", isDemo: true },
  { id: "r7", name: "Demo Police Post — Market Square", type: "public", lat: 28.632, lng: 77.22, area: "North District (demo)", note: "Demonstration location — not a verified facility.", isDemo: true },
  { id: "r8", name: "Demo Water Point — Community Tap", type: "public", lat: 28.575, lng: 77.245, area: "East District (demo)", note: "Demonstration location — not a verified facility.", isDemo: true },
];

/* ── Safety guides (guidance aligned with public official sources) ────── */

export const GUIDES: Guide[] = [
  {
    slug: "floods",
    title: "Floods: Prepare, Respond, Recover",
    category: "flood",
    summary:
      "Floods are among the most common and destructive natural disasters. Learn how to assess flood risk, protect your home, and stay safe during and after flooding.",
    readMinutes: 8,
    featured: true,
    updatedAt: "2026-12-01",
    overview:
      "Flooding occurs when water overflows onto normally dry land. It can develop slowly over days or arrive as a dangerous flash flood within minutes. Floodwater is rarely clean: it can carry sewage, chemicals and debris, and even shallow moving water can knock a person down or sweep away a vehicle.",
    causes: [
      "Prolonged heavy rainfall overwhelming rivers and drainage systems",
      "Storm surge pushing coastal water inland during cyclones",
      "Rapid snowmelt or dam/levee failure",
      "Flash flooding from intense short-duration rainfall, especially in urban areas with paved surfaces",
    ],
    preparation: [
      "Know your flood risk: check official flood maps for your area and sign up for local alerts.",
      "Keep important documents in a waterproof container, with digital copies stored securely.",
      "Prepare a go-bag with water, food, medication, torch and phone charger.",
      "Know how to turn off electricity and gas at the mains.",
      "Consider flood barriers or sandbags if your property has flooded before.",
    ],
    safety: [
      "Never walk, swim or drive through floodwater — 15 cm of moving water can knock you off your feet, and 60 cm can float a car.",
      "Move to higher ground immediately when advised; do not wait for water to arrive.",
      "Avoid contact with floodwater; it may be contaminated. Wear boots and gloves if you must wade.",
      "Stay away from damaged buildings and downed power lines.",
      "If trapped, move to the highest point available and signal for help rather than attempting to swim.",
    ],
    recovery: [
      "Wait for official clearance before returning home.",
      "Photograph damage for insurance before cleaning up.",
      "Discard food and medicines that have contacted floodwater.",
      "Dry and ventilate the property quickly to prevent mould; seek professional help for structural damage.",
      "Check on neighbours, especially older people and those with disabilities.",
    ],
    misconceptions: [
      { claim: "Floodwater is just rainwater and is safe to walk through.", reality: "Floodwater often contains sewage, chemicals and sharp debris. Treat all floodwater as contaminated." },
      { claim: "A car can safely drive through a flooded road.", reality: "Just 60 cm of moving water can float most cars. Turn around — do not drown." },
      { claim: "Floods only happen near rivers.", reality: "Flash floods can occur anywhere after intense rain, including urban areas far from rivers." },
    ],
    sources: [
      { name: "Ready.gov — Floods", url: "https://www.ready.gov/floods" },
      { name: "FEMA — Flood Safety", url: "https://www.fema.gov/disasters/floods" },
      { name: "Red Cross — Flood Safety", url: "https://www.redcross.org/get-help/how-to-prepare-for-emergencies/types-of-emergencies/flood.html" },
    ],
  },
  {
    slug: "earthquakes",
    title: "Earthquakes: Drop, Cover, Hold On",
    category: "earthquake",
    summary:
      "Earthquakes strike without warning. The safest response is Drop, Cover and Hold On. Learn how to secure your home and protect yourself during shaking.",
    readMinutes: 7,
    featured: true,
    updatedAt: "2026-12-01",
    overview:
      "An earthquake is a sudden shaking of the ground caused by movement of rock below the Earth's surface. Most earthquake injuries are caused by falling objects and debris rather than collapsing buildings. Shaking can last from seconds to minutes, and aftershocks may follow.",
    causes: [
      "Movement along faults in the Earth's crust releasing accumulated stress",
      "Volcanic activity and underground explosions (less common)",
      "Secondary effects such as landslides, liquefaction and tsunamis",
    ],
    preparation: [
      "Secure heavy furniture, shelves and water heaters to walls.",
      "Store heavy or breakable items on low shelves.",
      "Keep a torch, shoes and a whistle by your bed.",
      "Agree on a family communication plan and out-of-area contact.",
      "Know where to shut off gas and water.",
    ],
    safety: [
      "Drop to the ground, take cover under a sturdy table or desk, and hold on until shaking stops.",
      "Stay indoors during shaking; do not run outside — falling debris is a major risk.",
      "If in bed, stay there and protect your head with a pillow.",
      "If outdoors, move to an open area away from buildings, trees and power lines.",
      "If in a vehicle, stop in a clear area and stay inside until shaking ends.",
    ],
    recovery: [
      "Expect aftershocks; be ready to Drop, Cover and Hold On again.",
      "Check yourself and others for injuries; give first aid where needed.",
      "Inspect your home for damage, gas leaks and electrical hazards before using utilities.",
      "Listen to official broadcasts for safety information and shelter locations.",
      "Be cautious of damaged buildings and unstable debris during clean-up.",
    ],
    misconceptions: [
      { claim: "Standing in a doorway is the safest place during an earthquake.", reality: "Doorways offer no extra protection in modern buildings. Drop, Cover and Hold On under sturdy furniture is the recommended action." },
      { claim: "You should run outside as soon as shaking starts.", reality: "Most injuries happen from falling debris outside. Stay inside and take cover until shaking stops." },
      { claim: "Earthquakes can be predicted to the day.", reality: "Scientists can estimate long-term probabilities but cannot predict the exact time or place of an earthquake." },
    ],
    sources: [
      { name: "Ready.gov — Earthquakes", url: "https://www.ready.gov/earthquakes" },
      { name: "USGS Earthquake Hazards", url: "https://www.usgs.gov/programs/earthquake-hazards" },
      { name: "Red Cross — Earthquake Safety", url: "https://www.redcross.org/get-help/how-to-prepare-for-emergencies/types-of-emergencies/earthquake.html" },
    ],
  },
  {
    slug: "wildfires",
    title: "Wildfires: Protect Your Home and Family",
    category: "wildfire",
    summary:
      "Wildfires spread fast and produce dangerous smoke. Learn how to create defensible space, prepare an evacuation plan, and protect your health from smoke.",
    readMinutes: 8,
    featured: true,
    updatedAt: "2026-12-01",
    overview:
      "A wildfire is an uncontrolled fire burning in vegetation. Wildfires can spread rapidly under hot, dry and windy conditions, and embers can ignite new fires far ahead of the main front. Smoke can travel long distances and degrade air quality for people far from the fire itself.",
    causes: [
      "Lightning strikes igniting dry vegetation",
      "Human causes: discarded cigarettes, campfires, fireworks, arson",
      "Extreme heat, drought and strong winds accelerating spread",
    ],
    preparation: [
      "Create defensible space: clear dry leaves, brush and overhanging branches near your home.",
      "Keep gutters clean and store firewood away from the house.",
      "Prepare a go-bag and know at least two evacuation routes.",
      "Photograph your home and belongings for insurance records.",
      "Know your local alert systems and evacuation zones.",
    ],
    safety: [
      "Follow evacuation orders immediately — do not wait to see the fire.",
      "If you must stay, close windows and doors, and move to a room with the fewest openings.",
      "Reduce smoke exposure: wear a well-fitting mask outdoors and limit exertion on smoky days.",
      "Never drive through smoke or flames; choose an alternate route.",
      "Keep children, older people and those with breathing conditions indoors during smoke events.",
    ],
    recovery: [
      "Return only when authorities say it is safe; roads and structures may be damaged.",
      "Check for smouldering hotspots before re-entering buildings.",
      "Discard food that may have been exposed to smoke or heat.",
      "Clean ash from surfaces carefully, wearing gloves and a mask.",
      "Seek support services — recovery after a wildfire can be emotionally difficult.",
    ],
    misconceptions: [
      { claim: "Wildfires only threaten rural areas.", reality: "Wildland-urban interface fires regularly threaten suburbs and towns, especially under extreme wind conditions." },
      { claim: "Smoke is just a nuisance.", reality: "Wildfire smoke contains fine particles that can cause serious respiratory and cardiovascular harm." },
      { claim: "A garden hose can stop a wildfire.", reality: "Under extreme conditions, wildfires overwhelm household defences. Early evacuation is the safest strategy." },
    ],
    sources: [
      { name: "Ready.gov — Wildfires", url: "https://www.ready.gov/wildfires" },
      { name: "US Fire Administration — Wildfire Safety", url: "https://www.usfa.fema.gov/prevention/wildfire-safety.html" },
      { name: "Red Cross — Wildfire Safety", url: "https://www.redcross.org/get-help/how-to-prepare-for-emergencies/types-of-emergencies/wildfire.html" },
    ],
  },
  {
    slug: "storms-cyclones",
    title: "Storms & Cyclones: Stay Safe in Severe Weather",
    category: "storm",
    summary:
      "Severe storms and tropical cyclones bring destructive winds, heavy rain and storm surge. Learn how to prepare your home and respond to warnings.",
    readMinutes: 9,
    featured: true,
    updatedAt: "2026-12-01",
    overview:
      "Tropical cyclones (also called hurricanes or typhoons) are powerful rotating storm systems that form over warm ocean water. They bring sustained high winds, torrential rain and coastal storm surge. Severe thunderstorms can also produce damaging winds, hail and tornadoes.",
    causes: [
      "Warm ocean temperatures fuelling tropical cyclone formation",
      "Atmospheric instability producing severe thunderstorms",
      "Storm surge driven by cyclone winds pushing water ashore",
    ],
    preparation: [
      "Know your evacuation zone and the nearest safe shelter.",
      "Trim dead branches and secure loose outdoor items that could become projectiles.",
      "Stock water, food, batteries and medication for at least 3 days.",
      "Keep a battery-powered radio for updates during power outages.",
      "Photograph your property and store documents securely.",
    ],
    safety: [
      "Follow official warnings and evacuation orders without delay.",
      "Stay indoors during the storm; keep away from windows and glass doors.",
      "If flooding occurs, move to higher ground — never drive through floodwater.",
      "After the storm, avoid downed power lines and damaged buildings.",
      "Use generators outdoors only, away from windows, to prevent carbon monoxide poisoning.",
    ],
    recovery: [
      "Wait for official clearance before returning to affected areas.",
      "Boil water advisories may apply — follow local public health guidance.",
      "Check on neighbours and offer help to those who need it.",
      "Document damage for insurance and keep receipts for repairs.",
      "Watch for hazards such as contaminated water, gas leaks and unstable structures.",
    ],
    misconceptions: [
      { claim: "Opening windows equalises pressure and protects a house in a cyclone.", reality: "Opening windows wastes time and lets wind and rain in. Keep windows closed and shelter in an interior room." },
      { claim: "The calm centre of a cyclone means the storm is over.", reality: "The eye is followed by the eyewall — the most dangerous part. Stay sheltered until official all-clear." },
      { claim: "Storm surge only affects the coast.", reality: "Surge and inland flooding can extend far from the coast, especially along rivers and low-lying areas." },
    ],
    sources: [
      { name: "Ready.gov — Hurricanes", url: "https://www.ready.gov/hurricanes" },
      { name: "NOAA — Hurricane Safety", url: "https://www.noaa.gov/hurricane-safety" },
      { name: "Red Cross — Hurricane Safety", url: "https://www.redcross.org/get-help/how-to-prepare-for-emergencies/types-of-emergencies/hurricane.html" },
    ],
  },
  {
    slug: "emergency-kit-basics",
    title: "Building Your Emergency Kit: The Essentials",
    category: "general",
    summary:
      "A well-stocked emergency kit can sustain your household for 72 hours. This guide explains what to include, how to store it, and how to maintain it.",
    readMinutes: 6,
    updatedAt: "2026-12-01",
    overview:
      "An emergency kit contains the supplies your household needs to survive independently for at least 72 hours after a disaster. Kits should be stored in an easily accessible place and reviewed every six months.",
    causes: ["Power outages, evacuations and supply disruptions can isolate households for days."],
    preparation: [
      "Water: at least 1 gallon (about 4 litres) per person per day for 3 days.",
      "Food: non-perishable items for 3 days, plus a manual can opener.",
      "First-aid kit with bandages, antiseptic, pain relievers and any prescription medicines.",
      "Torch, extra batteries and a battery-powered or hand-crank radio.",
      "Phone charger or power bank, whistle, dust masks and plastic sheeting.",
      "Copies of important documents in a waterproof pouch.",
      "Hygiene items: hand sanitiser, wet wipes, soap and toilet paper.",
    ],
    safety: [
      "Store the kit in a cool, dry place away from direct sunlight.",
      "Check expiry dates on food and medicines every six months.",
      "Tailor the kit to your household: infants, older people, pets and medical needs.",
      "Keep a smaller kit in your car and at work if possible.",
    ],
    recovery: ["After any use, restock the kit immediately so it is ready for the next emergency."],
    misconceptions: [
      { claim: "A kit only needs food and water.", reality: "Light, communication, hygiene, documents and medical supplies are equally essential." },
      { claim: "Once packed, a kit lasts forever.", reality: "Food and medicines expire. Review and rotate supplies regularly." },
    ],
    sources: [
      { name: "Ready.gov — Build a Kit", url: "https://www.ready.gov/kit" },
      { name: "Red Cross — Emergency Kit", url: "https://www.redcross.org/get-help/how-to-prepare-for-emergencies/emergency-kit.html" },
    ],
  },
  {
    slug: "family-communication-plan",
    title: "Family Emergency Communication Plan",
    category: "general",
    summary:
      "When disaster strikes, communication breaks down. A simple family plan — contacts, meeting points and check-in methods — keeps everyone connected.",
    readMinutes: 5,
    updatedAt: "2026-12-01",
    overview:
      "A family emergency communication plan ensures every household member knows how to reach each other, where to meet, and what to do if separated. It should be written down and shared with everyone, including children.",
    causes: ["Phone networks often fail or become congested during disasters."],
    preparation: [
      "Choose an out-of-area contact everyone can call or text.",
      "Agree on two meeting points: one near home, one outside the neighbourhood.",
      "Teach children how to call emergency services and the out-of-area contact.",
      "Keep contact details in everyone's phone and on paper in the kit.",
      "Practise the plan at least once a year.",
    ],
    safety: [
      "Text messages often get through when calls cannot — use texts to check in.",
      "If separated, go to the agreed meeting point and wait.",
      "Keep phones charged and carry a power bank.",
    ],
    recovery: ["After an event, update the plan with lessons learned and any changed contact details."],
    misconceptions: [
      { claim: "Everyone will just call each other.", reality: "Networks overload quickly. A pre-agreed plan with an out-of-area contact is far more reliable." },
    ],
    sources: [
      { name: "Ready.gov — Make a Plan", url: "https://www.ready.gov/plan" },
      { name: "Red Cross — Family Emergency Plan", url: "https://www.redcross.org/get-help/how-to-prepare-for-emergencies/emergency-plan.html" },
    ],
  },
];

/* ── Educational statistics (clearly labelled demonstration data) ─────── */

export const DEMO_STATS = [
  { label: "Households with a basic emergency kit", value: 46, note: "Demonstration data" },
  { label: "Households with a family communication plan", value: 38, note: "Demonstration data" },
  { label: "Households that know their nearest shelter", value: 57, note: "Demonstration data" },
  { label: "Households that have practised an evacuation drill", value: 29, note: "Demonstration data" },
];

export const CATEGORY_LABELS: Record<string, string> = {
  communication: "Emergency Communication",
  supplies: "Essential Supplies",
  documents: "Documents",
  household: "Household Preparation",
  medical: "Medical Preparedness",
  transport: "Transportation Planning",
};

export const KIT_CATEGORY_LABELS: Record<string, string> = {
  "food-water": "Food & Water",
  "first-aid": "First-Aid Essentials",
  lighting: "Lighting & Batteries",
  documents: "Important Documents",
  communication: "Communication Supplies",
  hygiene: "Hygiene & Personal Necessities",
};
