/** DisasterReady QA — PWA, offline guide access, error routes. */
import { chromium } from "playwright";

const BASE = process.argv[2] || "http://127.0.0.1:3200";
const out = {};
const consoleIssues = [];

const browser = await chromium.launch();

async function ctx() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.on("console", (m) => {
    if (m.type() === "error") consoleIssues.push(`${page.url()} :: ${m.text().slice(0, 160)}`);
  });
  return { context, page };
}

/* Manifest + icons + service worker registration */
{
  const { context, page } = await ctx();
  const res = await page.goto(BASE + "/manifest.webmanifest", { waitUntil: "networkidle" });
  const manifest = await res.json();
  out.manifest = {
    status: res.status(),
    name: manifest.name,
    display: manifest.display,
    icons: manifest.icons?.map((i) => `${i.src} (${i.sizes})`),
  };
  for (const icon of manifest.icons ?? []) {
    const r = await page.request.get(new URL(icon.src, BASE).toString());
    out.manifest[`icon ${icon.src}`] = r.status();
  }

  await page.goto(BASE + "/guides/floods", { waitUntil: "networkidle" });
  const swState = await page.evaluate(async () => {
    if (!("serviceWorker" in navigator)) return "unsupported";
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return "not registered";
    await navigator.serviceWorker.ready;
    return reg.active ? "active" : "registered but inactive";
  });
  out.serviceWorker = swState;
  const reg = await page.request.get(BASE + "/sw.js");
  out["sw.js status"] = reg.status();
  await context.close();
}

/* Offline access to a previously visited guide */
{
  const { context, page } = await ctx();
  await page.goto(BASE + "/guides/floods", { waitUntil: "networkidle" });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload({ waitUntil: "networkidle" }); // ensure SW controls the page
  const controlled = await page.evaluate(() => Boolean(navigator.serviceWorker.controller));

  await context.setOffline(true);
  let offlineResult;
  try {
    await page.goto(BASE + "/guides/floods", { waitUntil: "domcontentloaded", timeout: 15000 });
    const heading = await page.locator("h1").first().textContent({ timeout: 5000 });
    offlineResult = `rendered offline: ${heading?.trim()}`;
  } catch (err) {
    offlineResult = `failed offline: ${String(err).slice(0, 120)}`;
  }
  out.offlineGuide = { pageControlledBySW: controlled, result: offlineResult };
  await context.setOffline(false);
  await context.close();
}

/* 404 route + unknown guide slug + API method guard */
{
  const { context, page } = await ctx();
  const missing = await page.goto(BASE + "/this-page-does-not-exist", { waitUntil: "domcontentloaded" });
  out["404 route"] = { status: missing?.status(), hasNotFoundText: (await page.getByText(/404|could not be found|not found/i).count()) > 0 };

  const unknownGuide = await page.goto(BASE + "/guides/not-a-real-guide", { waitUntil: "domcontentloaded" });
  out["unknown guide slug"] = { status: unknownGuide?.status(), body: (await page.locator("body").innerText()).slice(0, 120).replace(/\n/g, " ") };
  await context.close();
}

/* Protected routes in demo mode (no Supabase configured) */
{
  const { context, page } = await ctx();
  for (const path of ["/dashboard", "/profile", "/settings"]) {
    const r = await page.goto(BASE + path, { waitUntil: "networkidle" });
    out[`demo ${path}`] = { status: r?.status(), url: new URL(page.url()).pathname };
  }
  await context.close();
}

await browser.close();
console.log(JSON.stringify({ out, consoleIssues }, null, 2));
