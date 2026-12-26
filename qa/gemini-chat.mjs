/**
 * Gemini integration tests — fully mocked. No request ever reaches Google.
 *
 * A local HTTPS stub impersonates generativelanguage.googleapis.com and the app
 * is started with GEMINI_API_BASE_URL pointed at it, so every branch of
 * /api/chat can be exercised: missing key, invalid key, forbidden, model not
 * found, rate limit, configuration error, upstream 5xx, empty answer, safety
 * block, network failure — plus a successful answer.
 *
 * Run:  node qa/gemini-chat.mjs
 * Requires a production build (npm run build) because it runs `next start`.
 */
import { execSync, spawn } from "node:child_process";
import fs from "node:fs";
import https from "node:https";
import path from "node:path";

const ROOT = process.cwd();
const STUB_PORT = 3443;
const APP_WITH_KEY = 3445;
const APP_NO_KEY = 3446;
const FAKE_KEY = "test-key-do-not-use-12345";
const MODE_FILE = "/tmp/gemini-stub-mode";
const requests = [];
const results = [];

const record = (name, pass, detail = "") => results.push({ name, pass, detail });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ── Stub that impersonates the Gemini endpoint ─────────────────────────── */
const CORS = { "content-type": "application/json" };
function stubReply() {
  const mode = (fs.existsSync(MODE_FILE) ? fs.readFileSync(MODE_FILE, "utf8") : "ok").trim();
  switch (mode) {
    case "ok":
      return { status: 200, body: { candidates: [{ content: { parts: [{ text: "Boil or treat water for 10 minutes, and store it in clean covered containers." }] }, finishReason: "STOP" }] } };
    case "empty":
      return { status: 200, body: { candidates: [{ content: { parts: [] }, finishReason: "STOP" }] } };
    case "maxtokens":
      return { status: 200, body: { candidates: [{ content: { parts: [] }, finishReason: "MAX_TOKENS" }] } };
    case "safety_prompt":
      return { status: 200, body: { promptFeedback: { blockReason: "SAFETY" } } };
    case "safety_candidate":
      return { status: 200, body: { candidates: [{ content: { parts: [] }, finishReason: "SAFETY" }] } };
    case "invalid_key":
      return { status: 400, body: { error: { code: 400, status: "INVALID_ARGUMENT", message: "API key not valid. Please pass a valid API key.", details: [{ reason: "API_KEY_INVALID" }] } } };
    case "forbidden":
      return { status: 403, body: { error: { code: 403, status: "PERMISSION_DENIED", message: "Generative Language API has not been used in project 123 before or it is disabled.", details: [{ reason: "SERVICE_DISABLED" }] } } };
    case "notfound":
      return { status: 404, body: { error: { code: 404, status: "NOT_FOUND", message: "models/gemini-9.9-flash is not found for API version v1beta" } } };
    case "rate":
      return { status: 429, body: { error: { code: 429, status: "RESOURCE_EXHAUSTED", message: "Quota exceeded for quota metric 'Generate requests'", details: [{ reason: "RATE_LIMIT_EXCEEDED", retryDelay: "17s" }] } } };
    case "config":
      return { status: 400, body: { error: { code: 400, status: "INVALID_ARGUMENT", message: 'Invalid JSON payload received. Unknown name "temperature" at \'generation_config\'' } } };
    case "server_error":
      return { status: 500, body: { error: { code: 500, status: "INTERNAL", message: "Internal error encountered." } } };
    default:
      return { status: 200, body: {} };
  }
}

async function startStub(certDir) {
  const server = https.createServer(
    { key: fs.readFileSync(path.join(certDir, "key.pem")), cert: fs.readFileSync(path.join(certDir, "cert.pem")) },
    (req, res) => {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        requests.push({ url: req.url, body });
        const { status, body: payload } = stubReply();
        res.writeHead(status, CORS);
        res.end(JSON.stringify(payload));
      });
    }
  );
  await new Promise((resolve) => server.listen(STUB_PORT, "127.0.0.1", resolve));
  return server;
}

/* ── App instances ─────────────────────────────────────────────────────── */
async function startApp(port, env) {
  const child = spawn("npx", ["next", "start", "-H", "127.0.0.1", "-p", String(port)], {
    cwd: ROOT,
    env: { ...process.env, ...env },
    stdio: "ignore",
  });
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/api/status`);
      if (r.status < 500) return child;
    } catch {
      /* not up yet */
    }
    await sleep(500);
  }
  throw new Error(`app on ${port} did not start`);
}

async function ask(port, messages = [{ role: "user", content: "How do I store drinking water before a flood?" }]) {
  const res = await fetch(`http://127.0.0.1:${port}/api/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages }),
  });
  const text = await res.text();
  let json = {};
  try {
    json = JSON.parse(text);
  } catch {
    /* leave empty */
  }
  return { status: res.status, json, raw: text, headers: res.headers };
}

const setMode = (mode) => fs.writeFileSync(MODE_FILE, mode);

/* ── Run ───────────────────────────────────────────────────────────────── */
const certDir = "/tmp/gemini-test-cert";
fs.mkdirSync(certDir, { recursive: true });
execSync(
  `openssl req -x509 -newkey rsa:2048 -nodes -keyout ${certDir}/key.pem -out ${certDir}/cert.pem -days 1 -subj "/CN=127.0.0.1" 2>/dev/null`
);
fs.writeFileSync(MODE_FILE, "ok");

const stub = await startStub(certDir);
console.log("stub listening on", STUB_PORT);

const envWithKey = {
  GEMINI_API_KEY: FAKE_KEY,
  GEMINI_MODEL: "gemini-3.8-flash",
  GEMINI_API_BASE_URL: `https://127.0.0.1:${STUB_PORT}`,
  NODE_TLS_REJECT_UNAUTHORIZED: "0",
};

const appWithKey = await startApp(APP_WITH_KEY, envWithKey);
const appNoKey = await startApp(APP_NO_KEY, { GEMINI_API_KEY: "", GEMINI_API_BASE_URL: `https://127.0.0.1:${STUB_PORT}` });
console.log("apps ready");

try {
  /* 1. Missing API key */
  {
    const r = await ask(APP_NO_KEY);
    record("missing key → 503 + setup message", r.status === 503 && r.json.code === "missing_key", `${r.status} ${r.json.code}`);
    record("missing key names the env var", /GEMINI_API_KEY/.test(r.json.error ?? ""));
  }

  /* 2. Success */
  setMode("ok");
  {
    requests.length = 0;
    const r = await ask(APP_WITH_KEY);
    record("success → 200 with reply text", r.status === 200 && /Boil or treat water/.test(r.json.reply ?? ""), `${r.status} ${(r.json.reply ?? "").slice(0, 40)}`);

    const sent = requests[0] ?? { url: "", body: "{}" };
    const parsed = JSON.parse(sent.body || "{}");
    const gc = parsed.generationConfig ?? {};

    record("model 3.8-flash requested via :generateContent", sent.url.includes("gemini-3.8-flash:generateContent"), sent.url.split("?")[0]);
    record(
      "NO temperature/top_p/top_k/candidate_count (Gemini 3 requirement)",
      !("temperature" in gc) && !("topP" in gc) && !("topK" in gc) && !("candidateCount" in gc),
      JSON.stringify(gc)
    );
    record("system instruction carries the 112 / no-invention guardrails", /112/.test(parsed.systemInstruction?.parts?.[0]?.text ?? "") && /NEVER invent live emergency alerts/.test(parsed.systemInstruction?.parts?.[0]?.text ?? ""));
    record("conversation history forwarded as contents[]", Array.isArray(parsed.contents) && parsed.contents.length === 1 && parsed.contents[0].role === "user");
    record("API key never appears in the response body", !r.raw.includes(FAKE_KEY));
  }

  /* 3. History is forwarded (multi-turn) */
  {
    requests.length = 0;
    await ask(APP_WITH_KEY, [
      { role: "user", content: "I live in Punjab." },
      { role: "assistant", content: "Understood." },
      { role: "user", content: "What about floods?" },
    ]);
    const parsed = JSON.parse(requests[0]?.body ?? "{}");
    const roles = (parsed.contents ?? []).map((c) => c.role).join(",");
    record("multi-turn history mapped to user/model roles", roles === "user,model,user", roles);
  }

  /* 4. Invalid API key */
  setMode("invalid_key");
  {
    const r = await ask(APP_WITH_KEY);
    record("invalid key → 502 invalid_key", r.status === 502 && r.json.code === "invalid_key", `${r.status} ${r.json.code}`);
    record("invalid key message is actionable", /rejected/i.test(r.json.error ?? "") && /AI Studio/i.test(r.json.error ?? ""));
  }

  /* 5. Forbidden / API disabled */
  setMode("forbidden");
  {
    const r = await ask(APP_WITH_KEY);
    record("403 → 502 forbidden", r.status === 502 && r.json.code === "forbidden", `${r.status} ${r.json.code}`);
    record("403 SERVICE_DISABLED explained", /not enabled/i.test(r.json.error ?? ""));
  }

  /* 6. Model not found */
  setMode("notfound");
  {
    const r = await ask(APP_WITH_KEY);
    record("404 → 502 model_not_found", r.status === 502 && r.json.code === "model_not_found", `${r.status} ${r.json.code}`);
  }

  /* 7. Rate limit with retryDelay */
  setMode("rate");
  {
    const r = await ask(APP_WITH_KEY);
    record("429 → rate_limited with Retry-After", r.status === 429 && r.json.code === "rate_limited" && r.headers.get("retry-after") === "17", `${r.status} retry-after=${r.headers.get("retry-after")}`);
    record("429 message states the wait", /17 second/.test(r.json.error ?? ""), (r.json.error ?? "").slice(0, 60));
  }

  /* 8. Configuration error must NOT blame the key */
  setMode("config");
  {
    const r = await ask(APP_WITH_KEY);
    record("bad parameter → 502 config_error (not invalid_key)", r.status === 502 && r.json.code === "config_error", `${r.status} ${r.json.code}`);
    record("config error says it is configuration, not the key", /configuration issue, not a key problem/i.test(r.json.error ?? ""));
  }

  /* 9. Upstream 5xx */
  setMode("server_error");
  {
    const r = await ask(APP_WITH_KEY);
    record("500 → 502 upstream_error", r.status === 502 && r.json.code === "upstream_error", `${r.status} ${r.json.code}`);
  }

  /* 10. Empty answer */
  setMode("empty");
  {
    const r = await ask(APP_WITH_KEY);
    record("empty answer → friendly reply", r.status === 200 && r.json.code === "empty_response" && /empty answer/i.test(r.json.reply ?? ""), `${r.status} ${r.json.code}`);
  }

  /* 11. Truncated before any text */
  setMode("maxtokens");
  {
    const r = await ask(APP_WITH_KEY);
    record("MAX_TOKENS with no text → narrowing hint", r.status === 200 && /narrower question/i.test(r.json.reply ?? ""), r.json.code);
  }

  /* 12. Safety block (prompt level) */
  setMode("safety_prompt");
  {
    const r = await ask(APP_WITH_KEY);
    record("prompt blocked → safety reply mentioning 112", r.status === 200 && r.json.code === "blocked" && /112/.test(r.json.reply ?? ""), r.json.code);
  }

  /* 13. Safety block (candidate level) */
  setMode("safety_candidate");
  {
    const r = await ask(APP_WITH_KEY);
    record("candidate SAFETY → distinct safety reply", r.status === 200 && r.json.code === "safety_blocked" && /safety filter/i.test(r.json.reply ?? ""), r.json.code);
  }

  /* 14. Network failure (stub down) */
  await new Promise((resolve) => stub.close(resolve));
  {
    const r = await ask(APP_WITH_KEY);
    record("unreachable upstream → 502 network_error", r.status === 502 && r.json.code === "network_error", `${r.status} ${r.json.code}`);
  }
} finally {
  for (const child of [appWithKey, appNoKey]) {
    try {
      child.kill("SIGKILL");
    } catch {
      /* already gone */
    }
  }
  try {
    stub.close();
  } catch {
    /* already closed */
  }
}

const failed = results.filter((r) => !r.pass);
for (const r of results) {
  console.log(`${r.pass ? "PASS" : "FAIL"}  ${r.name}${r.detail ? `   [${r.detail}]` : ""}`);
}
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) process.exitCode = 1;
