import { chromium } from "playwright";
const BASE = process.argv[2] || "http://127.0.0.1:3000";
const b = await chromium.launch();
const c = await b.newContext();
const p = await c.newPage();
const errs = [];
p.on("pageerror", (e) => errs.push(e.message.split("\n")[0].slice(0, 120)));

const out = {};
// Protected route without a session must redirect to /login
for (const path of ["/dashboard", "/profile"]) {
  await p.goto(BASE + path, { waitUntil: "networkidle" });
  await p.waitForTimeout(1200);
  out[`${path} (no session)`] = new URL(p.url()).pathname;
}
// Login page in connected mode
await p.goto(BASE + "/login", { waitUntil: "networkidle" });
await p.waitForTimeout(500);
const submit = p.getByRole("button", { name: /^login$/i }).first();
out["login submit enabled"] = !(await submit.isDisabled());
out["demo setup notice shown"] = (await p.getByText(/Supabase is not configured/i).count()) > 0;
out["local demo session offered"] = (await p.getByText(/demo session|start demo/i).count()) > 0;

// Settings integration panel reflects the real check
await p.goto(BASE + "/settings", { waitUntil: "networkidle" });
await p.waitForTimeout(2500);
out["settings statuses"] = (await p.locator("text=/Not configured|Connected|Connection failed/").allTextContents()).map((s) => s.trim());
out["settings detail"] = (await p.getByText(/schema is missing|Run supabase\/migrations/i).count()) > 0 ? "schema-missing guidance shown" : "no detail found";
out["redirected from settings"] = new URL(p.url()).pathname;
out["page errors"] = errs.length ? errs.slice(0, 3) : "none";
await b.close();
console.log(JSON.stringify(out, null, 2));
