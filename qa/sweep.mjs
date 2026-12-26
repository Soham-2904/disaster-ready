/**
 * DisasterReady QA sweep — runs Headless Chromium against a production build.
 * Usage: node qa/sweep.mjs [baseUrl]
 */
import { chromium } from "playwright";

const BASE = process.argv[2] || "http://localhost:3000";

const PAGES = [
  "/",
  "/login",
  "/register",
  "/forgot-password",
  "/dashboard",
  "/planner",
  "/kit",
  "/guides",
  "/guides/floods",
  "/guides/earthquakes",
  "/guides/wildfires",
  "/guides/storms-cyclones",
  "/guides/emergency-kit-basics",
  "/guides/family-communication-plan",
  "/map",
  "/alerts",
  "/assistant",
  "/profile",
  "/settings",
];

const results = [];
const consoleIssues = [];
const failedRequests = [];

function record(page, messages) {
  results.push({ page, messages });
}

const browser = await chromium.launch();

async function newPage(viewport) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleIssues.push(`${page.url()} :: ${msg.text().slice(0, 200)}`);
    }
  });
  page.on("pageerror", (err) => {
    consoleIssues.push(`${page.url()} :: PAGEERROR ${err.message.slice(0, 200)}`);
  });
  page.on("requestfailed", (req) => {
    const f = req.failure()?.errorText || "";
    if (!f.includes("ERR_ABORTED")) failedRequests.push(`${req.url()} :: ${f}`);
  });
  return { context, page };
}

async function section(name, fn) { try { await fn(); } catch (e) { record(name + "/FAILED", String(e).slice(0, 300)); } }

/* ── 1. Desktop sweep: every page, console + overflow ──────────────────── */
try {
  const { context, page } = await newPage({ width: 1440, height: 900 });
  for (const path of PAGES) {
    const resp = await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 30000 });
    const status = resp?.status();
    const h1 = (await page.locator("h1, h2").first().textContent().catch(() => "")) || "";
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    record(path, { status, h1: h1.trim().slice(0, 60), horizontalOverflowPx: overflow });
  }
  await context.close();
} catch (err) {
  record("desktop-sweep/FAILED", String(err).slice(0, 300));
}

/* ── 2. Mobile drawer: every nav item opens the right page ─────────────── */
mobileDrawer: {
try {
  const { context, page } = await newPage({ width: 390, height: 844 });
  await page.goto(BASE + "/dashboard", { waitUntil: "networkidle" });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  record("mobile/dashboard", { horizontalOverflowPx: overflow });

  const items = [
    ["Preparedness Planner", "/planner"],
    ["Emergency Kit", "/kit"],
    ["Safety Guides", "/guides"],
    ["Resource Map", "/map"],
    ["Alerts", "/alerts"],
    ["AI Assistant", "/assistant"],
    ["Profile", "/profile"],
    ["Settings", "/settings"],
    ["Dashboard", "/dashboard"],
  ];

  // With Supabase connected, dashboard routes require a real session; without one
  // every nav target redirects to /login and the drawer never renders. Report that
  // as skipped instead of failing with a 30s timeout.
  if (new URL(page.url()).pathname === "/login") {
    record("mobile/drawer", "SKIPPED — no authenticated session (dashboard routes redirect to /login)");
    await context.close();
    break mobileDrawer;
  }

  const drawerChecks = [];
  for (const [label, expected] of items) {
    await page.getByRole("button", { name: "Open navigation" }).click();
    const dialog = page.getByRole("dialog", { name: "Dashboard navigation" });
    await dialog.waitFor({ state: "visible", timeout: 5000 });
    const expanded = await page
      .getByRole("button", { name: /navigation/i })
      .first()
      .getAttribute("aria-expanded");
    await page.getByRole("link", { name: label, exact: true }).click();
    await page.waitForURL(`**${expected}`, { timeout: 10000 });
    const drawerGone = (await page.getByRole("dialog").count()) === 0;
    drawerChecks.push(`${label} → ${new URL(page.url()).pathname} drawerClosed=${drawerGone} aria-expanded=${expanded}`);
  }
  record("mobile/drawer", drawerChecks);

  // Escape closes the drawer
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("dialog").waitFor({ state: "visible" });
  await page.keyboard.press("Escape");
  const escaped = (await page.getByRole("dialog").count()) === 0;
  record("mobile/escape-closes-drawer", escaped);

  // Active item highlight
  await page.goto(BASE + "/planner", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Open navigation" }).click();
  const activeLabel = await page
    .locator('[role="dialog"] a[aria-current="page"]')
    .textContent()
    .catch(() => "none");
  record("mobile/active-item", activeLabel?.trim());
  await context.close();
} catch (err) {
  record("mobile-drawer/FAILED", String(err).slice(0, 300));
}
}

/* ── 3. Desktop sidebar: nav links + active highlight ──────────────────── */
desktopSidebar: {
try {
  const { context, page } = await newPage({ width: 1440, height: 900 });
  await page.goto(BASE + "/dashboard", { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  if (new URL(page.url()).pathname === "/login") {
    record("desktop/sidebar-items", "SKIPPED — no authenticated session (dashboard routes redirect to /login)");
    await context.close();
    break desktopSidebar;
  }
  const navLabels = await page.locator('aside nav[aria-label="Dashboard"] a').allTextContents();
  record("desktop/sidebar-items", navLabels.map((s) => s.trim()));
  const current = await page
    .locator('aside nav a[aria-current="page"]')
    .first()
    .textContent();
  record("desktop/active-item", current?.trim());
  await context.close();
} catch (err) {
  record("desktop-sidebar/FAILED", String(err).slice(0, 300));
}
}

/* ── 4. Theme switching + persistence ──────────────────────────────────── */
try {
  const { context, page } = await newPage({ width: 1440, height: 900 });
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  const initialTheme = await page.getAttribute("html", "data-theme");
  // The theme control is a menu button in the navbar
  const menu = page.getByRole("button", { name: "Change theme" }).first();
  await menu.click();
  await page.getByRole("menuitemradio", { name: /dark/i }).click();
  await page.waitForTimeout(300);
  const darkTheme = await page.getAttribute("html", "data-theme");
  await page.reload({ waitUntil: "networkidle" });
  const persisted = await page.getAttribute("html", "data-theme");
  await menu.click();
  await page.getByRole("menuitemradio", { name: /light/i }).click();
  await page.waitForTimeout(300);
  const lightTheme = await page.getAttribute("html", "data-theme");
  record("theme", { initialTheme, darkTheme, persistedAfterReload: persisted, lightTheme });
  await context.close();
} catch (err) {
  record("theme/FAILED", String(err).slice(0, 300));
}

/* ── 5. Planner CRUD + kit toggle + guide bookmark + search ────────────── */
try {
  const { context, page } = await newPage({ width: 1440, height: 900 });

  // Planner: add a task
  await page.goto(BASE + "/planner", { waitUntil: "networkidle" });
  const beforeTasks = await page.locator("[data-task-id], li, article").count();
  const addBtn = page.getByRole("button", { name: /add task|new task/i }).first();
  let plannerAdd = "button not found";
  if (await addBtn.count()) {
    await addBtn.click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible", timeout: 5000 });
    await page.getByLabel("Task", { exact: true }).fill("QA task — house drill");
    const save = page.getByRole("button", { name: /save|add task|create/i }).last();
    await save.click();
    await page.waitForTimeout(600);
    plannerAdd = (await page.getByText("QA task — house drill").count()) > 0 ? "task appears in list" : "task NOT visible";
  }
  record("planner/add-task", { beforeTasks, plannerAdd });

  // Planner: search filter
  const search = page.getByPlaceholder(/search/i).first();
  let searchResult = "no search input";
  if (await search.count()) {
    await search.fill("water");
    await page.waitForTimeout(400);
    searchResult = `${await page.locator("body").getByText(/water/i).count()} matches for 'water'`;
    await search.fill("");
  }
  record("planner/search", searchResult);

  // Kit: toggle a supply's ready state and confirm it persists on reload
  await page.goto(BASE + "/kit", { waitUntil: "networkidle" });
  const readyBtn = page.getByRole("button", { name: /^Mark ".*" as ready$/ }).first();
  let kitResult = "no ready toggle found";
  if (await readyBtn.count()) {
    const label = await readyBtn.getAttribute("aria-label");
    await readyBtn.click();
    await page.waitForTimeout(400);
    const nowNotReady = page.getByRole("button", { name: /as not ready$/ }).first();
    const flipped = (await nowNotReady.count()) > 0;
    await page.reload({ waitUntil: "networkidle" });
    const persistedAfterReload = (await page.getByRole("button", { name: /as not ready$/ }).count()) > 0;
    kitResult = `${label} → flipped=${flipped} persistedAfterReload=${persistedAfterReload}`;
  }
  record("kit/toggle-ready", kitResult);

  // Kit: add a custom supply
  const kitAdd = page.getByRole("button", { name: /add supply|add item|new item/i }).first();
  let kitAddResult = "no add button";
  if (await kitAdd.count()) {
    await kitAdd.click();
    const dlg = page.getByRole("dialog");
    await dlg.waitFor({ state: "visible", timeout: 5000 });
    const nameField = dlg.locator("#kit-name");
    await nameField.fill("QA kit item — ORS sachets");
    await dlg.getByRole("button", { name: /add supply|save|add item/i }).last().click();
    await page.waitForTimeout(600);
    kitAddResult = (await page.getByText("QA kit item — ORS sachets").count()) > 0 ? "supply added and visible" : "supply NOT visible";
  }
  record("kit/add-supply", kitAddResult);

  // Guides: bookmark + search
  await page.goto(BASE + "/guides", { waitUntil: "networkidle" });
  const guideSearch = page.getByPlaceholder(/search/i).first();
  let guideSearchResult = "no search input";
  if (await guideSearch.count()) {
    await guideSearch.fill("flood");
    await page.waitForTimeout(500);
    guideSearchResult = `${await page.locator("a[href^='/guides/']").count()} guide links after 'flood'`;
    await guideSearch.fill("");
  }
  record("guides/search", guideSearchResult);

  // Alerts: mark read
  await page.goto(BASE + "/alerts", { waitUntil: "networkidle" });
  const markAll = page.getByRole("button", { name: /mark all/i }).first();
  let alertsResult = "no mark-all button";
  if (await markAll.count()) {
    await markAll.click();
    await page.waitForTimeout(500);
    alertsResult = "mark-all clicked without error";
  }
  record("alerts/mark-all", alertsResult);

  // Assistant: send a message (expected to fail gracefully without a key)
  await page.goto(BASE + "/assistant", { waitUntil: "networkidle" });
  const input = page.getByRole("textbox").first();
  let assistantResult = "no input";
  if (await input.count()) {
    await input.fill("How do I prepare for a flood in Punjab?");
    await input.press("Enter");
    await page.waitForTimeout(2500);
    const err = await page.getByText(/not configured|setup|unavailable|error/i).count();
    assistantResult = err > 0 ? "clear setup/error message shown (no key)" : "no visible response";
  }
  record("assistant/send", assistantResult);

  // Settings: integration statuses present
  await page.goto(BASE + "/settings", { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  const statuses = await page
    .locator("text=/Not configured|Connected|Connection failed/")
    .allTextContents()
    .catch(() => []);
  record("settings/integration-status", statuses.map((s) => s.trim()));

  // Profile: PDF export button exists & responds
  await page.goto(BASE + "/profile", { waitUntil: "networkidle" });
  const pdf = page.getByRole("button", { name: /pdf/i }).first();
  let pdfResult = "no pdf button";
  if (await pdf.count()) {
    const downloadPromise = page.waitForEvent("download", { timeout: 15000 }).catch(() => null);
    await pdf.click();
    const dl = await downloadPromise;
    pdfResult = dl ? `download started: ${dl.suggestedFilename()}` : "no download event (jsPDF may save inline)";
  }
  record("profile/pdf-export", pdfResult);

  // Login form validation (empty submit should be blocked by required fields)
  await page.goto(BASE + "/login", { waitUntil: "networkidle" });
  const submit = page.getByRole("button", { name: /^sign in|log in|login/i }).first();
  let loginValidation = "no submit button";
  if (await submit.count()) {
    const disabled = await submit.isDisabled();
    const notice = (await page.getByText(/Supabase is not configured|demo mode|not configured/i).count()) > 0;
    loginValidation = `submitDisabledWithoutSupabase=${disabled} setupNoticeShown=${notice} url=${new URL(page.url()).pathname}`;
  }
  record("login/no-fake-auth", loginValidation);

  // Demo session: explicitly labelled fallback should still work
  const demoBtn = page.getByRole("button", { name: /demo/i }).first();
  let demoResult = "no demo control";
  if (await demoBtn.count()) {
    await page.goto(BASE + "/login", { waitUntil: "networkidle" });
    const startDemo = page.getByRole("button", { name: /start demo|continue in demo|demo session/i }).first();
    if (await startDemo.count()) {
      await startDemo.click();
      await page.waitForTimeout(1200);
      demoResult = `after demo click → ${new URL(page.url()).pathname}`;
    }
  }
  record("login/demo-fallback", demoResult);

  await context.close();
} catch (err) {
  record("crud-interactions/FAILED", String(err).slice(0, 300));
}

/* ── 6. Keyboard navigation on landing page ───────────────────────────── */
try {
  const { context, page } = await newPage({ width: 1440, height: 900 });
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  const order = [];
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("Tab");
    order.push(
      await page.evaluate(() => {
        const el = document.activeElement;
        return el
          ? `${el.tagName.toLowerCase()}:${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 28)}`
          : "none";
      })
    );
  }
  record("a11y/tab-order", order);
  await context.close();
} catch (err) {
  record("a11y-keyboard/FAILED", String(err).slice(0, 300));
}

await browser.close();

console.log(JSON.stringify({ results, consoleIssues, failedRequests }, null, 2));
