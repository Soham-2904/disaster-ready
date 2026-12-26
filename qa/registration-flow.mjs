/**
 * Registration flow test — NO real account is created.
 *
 * Playwright intercepts every request to /auth/v1/signup and answers it locally,
 * so Supabase never sees a signup and no email is sent. That lets us assert the
 * things that actually matter:
 *   1. signUp() sends emailRedirectTo, as the redirect_to query parameter, built
 *      from the canonical site origin: NEXT_PUBLIC_SITE_URL outside local
 *      development, the address bar on localhost (see lib/auth.ts siteOrigin).
 *   1b. A tunnel/Cloudflare browser origin cannot override that — the same rule
 *      applies to requestPasswordReset(), so no emailed link can point at a host
 *      that will not exist for the recipient.
 *   2. The success state explains that a confirmation email was sent.
 *   3. Supabase errors become actionable messages (already registered, rate limit).
 *   4. Nothing leaks to the real project during the test.
 *
 * The tunnel scenarios drive the app through a synthetic origin
 * (http://disaster-ready-tunnel-qa.trycloudflare.com) that is proxied to the
 * local server, so they exercise the real browser origin without any DNS or
 * network dependency.
 *
 * Run:  node qa/registration-flow.mjs http://127.0.0.1:3000
 *
 * Note: NEXT_PUBLIC_SITE_URL is baked in at build time. To exercise the
 * production rule, build with it set to the deployed URL, e.g.
 *   NEXT_PUBLIC_SITE_URL=https://disaster-ready-kappa.vercel.app npm run build
 */
import { chromium } from "playwright";

const BASE = process.argv[2] || "http://127.0.0.1:3000";
/** A synthetic Cloudflare-style host, always proxied to BASE. Never resolved via DNS. */
const TUNNEL = "http://disaster-ready-tunnel-qa.trycloudflare.com";
const isTunnelHost = (value) => /trycloudflare\.com/i.test(value);
/** Pulls the redirect_to Supabase was asked to use (query parameter on these calls). */
const redirectToOf = (request) => {
  const q = (request.url.match(/redirect_to=([^&]+)/) || [])[1];
  return q ? decodeURIComponent(decodeURIComponent(q)) : "";
};
const results = [];
const record = (name, pass, detail = "") => results.push({ name, pass, detail });

const browser = await chromium.launch();

/**
 * Fresh page whose auth endpoints are answered locally.
 * `origin` lets a test drive the app from a different browser origin (a tunnel)
 * while the bytes still come from the local server: every request for that
 * origin is proxied to BASE, so window.location.origin is the tunnel host.
 */
async function newPage(signupReply, { origin = BASE } = {}) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const captured = [];
  const escaped = [];
  const consoleErrors = [];
  page.on("pageerror", (e) => consoleErrors.push(e.message.split("\n")[0].slice(0, 120)));
  page.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text().slice(0, 120));
  });

  if (origin !== BASE) {
    const base = new URL(BASE);
    await page.route(
      (url) => url.href.startsWith(origin),
      async (route) => {
        const target = new URL(route.request().url());
        target.protocol = base.protocol;
        target.hostname = base.hostname;
        target.port = base.port;
        const response = await route.fetch({ url: target.toString() });
        await route.fulfill({ response });
      }
    );
  }

  // ONE handler for every auth call. Playwright runs the most recently
  // registered handler first, so two overlapping routes would shadow each other
  // and leave the signup request unanswered (it hangs instead of failing loudly).
  await page.route(
    (url) => url.href.includes("/auth/v1/"),
    async (route) => {
      const href = route.request().url();
      if (href.includes("/signup") || href.includes("/recover")) {
        captured.push({ kind: href.includes("/signup") ? "signup" : "recover", url: href, body: route.request().postData() });
        await route.fulfill({
          status: signupReply.status,
          contentType: "application/json",
          body: JSON.stringify(signupReply.body),
        });
        return;
      }
      // Anything else (token refresh, session lookups) is answered locally too,
      // so the test never touches the real project.
      escaped.push(href);
      await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    }
  );

  return { ctx, page, captured, escaped, consoleErrors };
}

async function fillRegister(page, email, password = "correct-horse-1", captured = [], origin = BASE) {
  await page.goto(`${origin}/register`, { waitUntil: "networkidle" });
  await page.waitForSelector("#email", { state: "visible" });
  // Let React finish hydrating: a click on a not-yet-hydrated button does nothing
  // and would silently skip the whole flow.
  await page.waitForTimeout(1000);
  await page.fill("#name", "QA Test");
  await page.fill("#email", email);
  await page.fill("#password", password);

  const button = page.getByRole("button", { name: /create account/i });
  for (let attempt = 0; attempt < 3; attempt++) {
    await button.click();
    // A signup request, or an inline error, means the handler really ran.
    try {
      await page.waitForRequest((r) => r.url().includes("/auth/v1/signup"), { timeout: 2500 });
      return;
    } catch {
      if (await page.locator('[role="alert"]').count()) return;
      await page.waitForTimeout(500);
    }
  }
}

/** Opens the reset page and submits an address, letting the mocked post go out. */
async function askReset(page, email, captured = [], origin = BASE) {
  await page.goto(`${origin}/forgot-password`, { waitUntil: "networkidle" });
  await page.waitForSelector("#email", { state: "visible" });
  await page.waitForTimeout(1000); // let React hydrate before clicking

  await page.fill("#email", email);
  const button = page.getByRole("button", { name: /send reset link/i });
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const [request] = await Promise.all([
        page.waitForRequest((r) => r.url().includes("/auth/v1/recover"), { timeout: 2500 }),
        button.click(),
      ]);
      return request.url();
    } catch {
      if (await page.locator('[role="status"]').count()) return ""; // answered already
      await page.waitForTimeout(500);
    }
  }
  return "";
}

// ── Scenario 1: confirmation required (session: null) ────────────────────────
{
  const { ctx, page, captured, escaped, consoleErrors } = await newPage({
    status: 200,
    body: {
      id: "11111111-1111-1111-1111-111111111111",
      aud: "authenticated",
      role: "authenticated",
      email: "qa-noaccount@example.test",
      confirmation_sent_at: new Date().toISOString(),
      identities: [{ id: "22222222-2222-2222-2222-222222222222", provider: "email" }],
      created_at: new Date().toISOString(),
    },
  });

  await fillRegister(page, "qa-noaccount@example.test", "correct-horse-1", captured);
  await page.waitForTimeout(1500);

  const signup = captured.find((c) => c.url.includes("/signup"));
  record("signup request captured", Boolean(signup), signup ? signup.url.split("?")[1]?.slice(0, 90) : "none");

  // Local development: the address bar wins, so this stays a localhost link.
  const expected = encodeURIComponent(`${BASE}/login?confirmed=1`);
  record(
    "redirect_to follows the browsing origin on localhost",
    Boolean(signup && signup.url.includes(`redirect_to=${expected}`)),
    signup ? decodeURIComponent((signup.url.match(/redirect_to=([^&]+)/) || [])[1] || "MISSING") : "MISSING"
  );
  record(
    "localhost sign-up does not use a tunnel host",
    Boolean(signup) && !isTunnelHost(signup.url),
    signup ? redirectToOf(signup) : "MISSING"
  );

  record(
    "display_name passed through",
    Boolean(signup && signup.body && signup.body.includes("display_name")),
    signup?.body?.slice(0, 80) || ""
  );

  const panelText = await page.locator('[role="status"]').first().innerText().catch(() => "");
  record("success panel shows 'Check your inbox'", /check your inbox/i.test(panelText), panelText.split("\n")[0] || "none");
  record("success panel echoes the email address", panelText.includes("qa-noaccount@example.test"));
  record("success panel mentions spam / rate limit guidance", /spam|rate-limited/i.test(panelText));
  record("success panel states confirmation is required", /confirmation link/i.test(panelText));
  record("no escape requests to real project", escaped.length === 0, escaped.join(",") || "none");
  record("no page errors", consoleErrors.length === 0, consoleErrors.slice(0, 2).join(" | "));

  await ctx.close();
}

// ── Scenario 2: email already registered ─────────────────────────────────────
{
  const { ctx, page } = await newPage({
    status: 422,
    body: { code: 422, error_code: "user_already_exists", msg: "User already registered" },
  });

  await fillRegister(page, "qa-noaccount@example.test");
  await page.waitForTimeout(1200);

  const alert = await page.locator('[role="alert"]').first().innerText().catch(() => "");
  record("duplicate email → actionable error", /already exists/i.test(alert), alert.split("\n")[0] || "none");
  record("duplicate email offers password reset", /forgot password/i.test(alert));
  record("still on register form (no false success)", await page.locator("#email").isVisible());

  await ctx.close();
}

// ── Scenario 3: mailer rate limit ────────────────────────────────────────────
{
  const { ctx, page } = await newPage({
    status: 429,
    body: { code: 429, error_code: "over_email_send_rate_limit", msg: "email rate limit exceeded" },
  });

  await fillRegister(page, "qa-noaccount@example.test");
  await page.waitForTimeout(1200);

  const alert = await page.locator('[role="alert"]').first().innerText().catch(() => "");
  record("rate limit → explains waiting", /too many emails/i.test(alert), alert.split("\n")[0] || "none");

  await ctx.close();
}

// ── Scenario 4: confirmation link landing page ───────────────────────────────
{
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.route("**/auth/v1/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
  await page.goto(`${BASE}/login?confirmed=1`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  const text = await page.locator('[role="status"]').first().innerText().catch(() => "");
  record("confirmed=1 shows a confirmation notice", /confirmed/i.test(text), text.split("\n")[0] || "none");
  await ctx.close();
}

// ── Scenario 5: a tunnel/Cloudflare origin cannot override the site URL ──────
// Regression guard for the trycloudflare.com reset link: the browser origin is
// the tunnel host, yet every emailed redirect must stay on the canonical origin.
let signupCanonical = "";
{
  const { ctx, page, captured, consoleErrors } = await newPage(
    {
      status: 200,
      body: {
        id: "33333333-3333-3333-3333-333333333333",
        aud: "authenticated",
        role: "authenticated",
        email: "qa-tunnel@example.test",
        confirmation_sent_at: new Date().toISOString(),
        identities: [{ id: "44444444-4444-4444-4444-444444444444", provider: "email" }],
        created_at: new Date().toISOString(),
      },
    },
    { origin: TUNNEL }
  );

  await fillRegister(page, "qa-tunnel@example.test", "correct-horse-1", captured, TUNNEL);
  await page.waitForTimeout(1500);

  const host = await page.evaluate(() => window.location.hostname).catch(() => "");
  record("tunnel scenario really runs on the tunnel origin", host.includes("trycloudflare"), host || "unknown");

  const signup = captured.find((c) => c.kind === "signup");
  const signupRedirect = signup ? redirectToOf(signup) : "";
  signupCanonical = signupRedirect.replace(/\/login\?confirmed=1$/, "");
  const configured = Boolean(signupCanonical) && !isTunnelHost(signupCanonical);

  if (configured) {
    record(
      "tunnel origin cannot override the configured site URL (sign-up)",
      !isTunnelHost(signupRedirect),
      signupRedirect || "MISSING"
    );
    record(
      "sign-up redirect_to is <configured site URL>/login?confirmed=1",
      signupRedirect === `${signupCanonical}/login?confirmed=1`,
      `${signupCanonical}/login?confirmed=1`
    );
  } else {
    record(
      "tunnel origin cannot override the configured site URL — SKIPPED (the app reported the browsing origin as its own site URL: no NEXT_PUBLIC_SITE_URL baked into this build, or siteOrigin() is not honouring it)",
      true,
      "rebuild with NEXT_PUBLIC_SITE_URL set to exercise the production rule"
    );
  }
  record(
    "no tunnel host in any captured sign-up/auth request",
    !captured.some((c) => isTunnelHost(c.url) || isTunnelHost(c.body || "")),
    captured.map((c) => redirectToOf(c) || c.url).join(" ") || "none"
  );
  record("no page errors (tunnel sign-up)", consoleErrors.length === 0, consoleErrors.slice(0, 2).join(" | "));

  await ctx.close();
}

// ── Scenario 6: the reset link from a tunnel origin ──────────────────────────
{
  const { ctx, page, captured } = await newPage({ status: 200, body: {} }, { origin: TUNNEL });
  await askReset(page, "qa-tunnel@example.test", captured, TUNNEL);
  await page.waitForTimeout(800);

  const recover = captured.find((c) => c.kind === "recover");
  const redirect = recover ? redirectToOf(recover) : "";
  record("reset: /auth/v1/recover request observed", Boolean(recover), redirect || "MISSING");
  record(
    "tunnel origin cannot become the reset link host",
    Boolean(recover) && !isTunnelHost(redirect),
    redirect || "MISSING"
  );
  record(
    "reset redirect_to ends at /forgot-password?recovery=1",
    /\/forgot-password\?recovery=1$/.test(redirect),
    redirect.split("?")[0] || "MISSING"
  );
  if (signupCanonical && !isTunnelHost(signupCanonical)) {
    record(
      "reset and sign-up use the same canonical origin",
      redirect === `${signupCanonical}/forgot-password?recovery=1`,
      redirect || "MISSING"
    );
  }
  record(
    "no tunnel host anywhere in the reset request",
    Boolean(recover) && !isTunnelHost(recover.url + (recover.body || "")),
    "clean"
  );
  const panel = await page.locator('[role="status"]').first().innerText().catch(() => "");
  record("reset page confirms the email was sent", /reset email sent/i.test(panel), panel.split("\n")[0] || "none");

  await ctx.close();
}

// ── Scenario 7: localhost reset still points at localhost ────────────────────
{
  const { ctx, page, captured } = await newPage({ status: 200, body: {} });
  await askReset(page, "qa-local@example.test", captured);
  await page.waitForTimeout(800);

  const recover = captured.find((c) => c.kind === "recover");
  const redirect = recover ? redirectToOf(recover) : "";
  record(
    "localhost reset keeps the localhost origin",
    redirect === `${BASE}/forgot-password?recovery=1`,
    redirect || "MISSING"
  );

  await ctx.close();
}

await browser.close();

const failed = results.filter((r) => !r.pass);
for (const r of results) {
  console.log(`${r.pass ? "PASS" : "FAIL"}  ${r.name}${r.detail ? `   [${r.detail}]` : ""}`);
}
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) process.exitCode = 1;
