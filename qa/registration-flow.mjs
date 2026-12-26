/**
 * Registration flow test — NO real account is created.
 *
 * Playwright intercepts every request to /auth/v1/signup and answers it locally,
 * so Supabase never sees a signup and no email is sent. That lets us assert the
 * things that actually matter:
 *   1. signUp() sends emailRedirectTo, as the redirect_to query parameter, built
 *      from the origin the user is browsing on.
 *   2. The success state explains that a confirmation email was sent.
 *   3. Supabase errors become actionable messages (already registered, rate limit).
 *   4. Nothing leaks to the real project during the test.
 *
 * Run:  node qa/registration-flow.mjs http://127.0.0.1:3000
 */
import { chromium } from "playwright";

const BASE = process.argv[2] || "http://127.0.0.1:3000";
const results = [];
const record = (name, pass, detail = "") => results.push({ name, pass, detail });

const browser = await chromium.launch();

/** Fresh page whose signup endpoint is answered locally. */
async function newPage(signupReply) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const captured = [];
  const escaped = [];
  const consoleErrors = [];
  page.on("pageerror", (e) => consoleErrors.push(e.message.split("\n")[0].slice(0, 120)));
  page.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text().slice(0, 120));
  });

  // ONE handler for every auth call. Playwright runs the most recently
  // registered handler first, so two overlapping routes would shadow each other
  // and leave the signup request unanswered (it hangs instead of failing loudly).
  await page.route(
    (url) => url.href.includes("/auth/v1/"),
    async (route) => {
      const href = route.request().url();
      if (href.includes("/signup")) {
        captured.push({ url: href, body: route.request().postData() });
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

async function fillRegister(page, email, password = "correct-horse-1", captured = []) {
  await page.goto(`${BASE}/register`, { waitUntil: "networkidle" });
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

  const expected = encodeURIComponent(`${BASE}/login?confirmed=1`);
  record(
    "emailRedirectTo sent as redirect_to with current origin",
    Boolean(signup && signup.url.includes(`redirect_to=${expected}`)),
    signup ? decodeURIComponent((signup.url.match(/redirect_to=([^&]+)/) || [])[1] || "MISSING") : "MISSING"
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

await browser.close();

const failed = results.filter((r) => !r.pass);
for (const r of results) {
  console.log(`${r.pass ? "PASS" : "FAIL"}  ${r.name}${r.detail ? `   [${r.detail}]` : ""}`);
}
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) process.exitCode = 1;
