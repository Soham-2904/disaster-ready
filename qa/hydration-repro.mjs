import { chromium } from "playwright";
const BASE = process.argv[2] || "http://127.0.0.1:3200";
const b = await chromium.launch();
const c = await b.newContext();
const p = await c.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push(`${new URL(p.url()).pathname}: ${e.message.split("\n")[0].slice(0, 100)}`));
p.on("console", (m) => { if (m.type() === "error") errs.push(`${new URL(p.url()).pathname}: ${m.text().slice(0, 100)}`); });

// first visit (populates SW cache)
await p.goto(BASE + "/kit", { waitUntil: "networkidle" });
await p.evaluate(() => navigator.serviceWorker?.ready);
await p.waitForTimeout(1500);

// mutate data through the UI, then revisit pages (the old bug scenario)
await p.getByRole("button", { name: /add supply|add item|new item/i }).first().click();
await p.locator("#kit-name").fill("Hydration repro supply");
await p.getByRole("dialog").getByRole("button", { name: /add supply|save/i }).last().click();
await p.waitForTimeout(600);

for (const path of ["/kit", "/assistant", "/profile", "/planner", "/dashboard", "/settings"]) {
  await p.goto(BASE + path, { waitUntil: "networkidle" });
  await p.waitForTimeout(900);
}
console.log("console/page errors:", errs.length ? errs.slice(0, 6) : "none");
await b.close();
