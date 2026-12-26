/**
 * Gemini integration tests — fully mocked. No request ever reaches Google.
 *
 * A local HTTPS stub impersonates generativelanguage.googleapis.com and the app
 * is started with GEMINI_API_BASE_URL pointed at it, so every branch of
 * /api/chat can be exercised: missing key, invalid key, forbidden, model not
 * found, rate limit, configuration error, upstream 5xx, empty answer, safety
 * block, network failure — plus a successful answer.
 *
 * Also covers the latency/robustness work:
 *  - thinkingConfig.thinkingLevel is sent, output budget is sane
 *  - the API key travels in a header, never in the URL
 *  - conversation history is windowed and truncated
 *  - a hanging upstream produces a real `timeout` (504) inside the deadline
 *  - SSE streaming returns incremental deltas, skips thought parts, and maps
 *    upstream errors into an error frame
 *  - diagnostics are structured, and contain neither the key nor user text
 *
 * Run:  node qa/gemini-chat.mjs
 * Requires a production build (npm run build) because it runs `next start`.
 */
import { execSync, spawn } from "node:child_process";
import net from "node:net";
import fs from "node:fs";
import https from "node:https";
import path from "node:path";

const ROOT = process.cwd();
const STUB_PORT = 3443;
const APP_WITH_KEY = 3445;
const APP_NO_KEY = 3446;
const APP_SHORT_TIMEOUT = 3447;
const SHORT_TIMEOUT_MS = 2000;
const FAKE_KEY = "test-key-do-not-use-12345";
const MODE_FILE = "/tmp/gemini-stub-mode";
const LOG_FILE = "/tmp/gemini-app.log";
const requests = [];
const results = [];

const record = (name, pass, detail = "") => results.push({ name, pass, detail });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Diagnostics assertions read only what was appended since a marker. */
const logLen = () => (fs.existsSync(LOG_FILE) ? fs.readFileSync(LOG_FILE, "utf8").length : 0);
const logSince = (offset) => (fs.existsSync(LOG_FILE) ? fs.readFileSync(LOG_FILE, "utf8").slice(offset) : "");

/* ── Stub that impersonates the Gemini endpoint ─────────────────────────── */
const CORS = { "content-type": "application/json" };
const THOUGHT_TEXT = "INTERNAL-THOUGHT-MUST-NOT-LEAK";

function stubReply() {
  const mode = (fs.existsSync(MODE_FILE) ? fs.readFileSync(MODE_FILE, "utf8") : "ok").trim();
  switch (mode) {
    case "ok":
      return {
        status: 200,
        body: {
          candidates: [
            {
              content: {
                parts: [
                  { text: "Boil or treat water for 10 minutes, and store it in clean covered containers." },
                  { text: THOUGHT_TEXT, thought: true },
                ],
              },
              finishReason: "STOP",
            },
          ],
          usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 18, thoughtsTokenCount: 4, totalTokenCount: 42 },
        },
      };
    case "empty":
      return { status: 200, body: { candidates: [{ content: { parts: [] }, finishReason: "STOP" }] } };
    case "maxtokens":
      return { status: 200, body: { candidates: [{ content: { parts: [] }, finishReason: "MAX_TOKENS" }] } };
    case "safety_prompt":
      return { status: 200, body: { promptFeedback: { blockReason: "SAFETY" } } };
    case "safety_candidate":
      return { status: 200, body: { candidates: [{ content: { parts: [] }, finishReason: "SAFETY" }] } };
    case "invalid_key":
      return {
        status: 400,
        body: {
          error: {
            code: 400,
            status: "INVALID_ARGUMENT",
            message: "API key not valid. Please pass a valid API key.",
            details: [{ reason: "API_KEY_INVALID" }],
          },
        },
      };
    case "forbidden":
      return {
        status: 403,
        body: {
          error: {
            code: 403,
            status: "PERMISSION_DENIED",
            message: "Generative Language API has not been used in project 123 before or it is disabled.",
            details: [{ reason: "SERVICE_DISABLED" }],
          },
        },
      };
    case "notfound":
      return {
        status: 404,
        body: {
          error: {
            code: 404,
            status: "NOT_FOUND",
            message: "models/gemini-9.9-flash is not found for API version v1beta",
          },
        },
      };
    case "rate":
      return {
        status: 429,
        body: {
          error: {
            code: 429,
            status: "RESOURCE_EXHAUSTED",
            message: "Quota exceeded for quota metric 'Generate requests'",
            details: [{ reason: "RATE_LIMIT_EXCEEDED", retryDelay: "17s" }],
          },
        },
      };
    case "config":
      return {
        status: 400,
        body: {
          error: {
            code: 400,
            status: "INVALID_ARGUMENT",
            message: 'Invalid JSON payload received. Unknown name "temperature" at \'generation_config\'',
          },
        },
      };
    case "server_error":
      return {
        status: 500,
        body: { error: { code: 500, status: "INTERNAL", message: "Internal error encountered." } },
      };
    default:
      return { status: 200, body: {} };
  }
}

function streamFrames() {
  return [
    { candidates: [{ content: { parts: [{ text: "Boil " }] } }] },
    { candidates: [{ content: { parts: [{ text: "or treat water. " }] } }] },
    { candidates: [{ content: { parts: [{ text: THOUGHT_TEXT, thought: true }] } }] },
    {
      candidates: [
        { content: { parts: [{ text: "Store it covered." }] }, finishReason: "STOP" },
      ],
      usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 12, thoughtsTokenCount: 3, totalTokenCount: 35 },
    },
  ];
}

const SSE_HEAD = { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store" };

function sendSse(res, separator = "\n\n") {
  res.writeHead(200, SSE_HEAD);
  for (const frame of streamFrames()) res.write(`data: ${JSON.stringify(frame)}${separator}`);
  res.end();
}

/**
 * Every framing variant a real upstream may legitimately produce, plus the
 * malformed ones. Returns true when the mode was handled here.
 */
async function sendStreamVariant(res, mode) {
  const frames = streamFrames();
  switch (mode) {
    case "stream":
      return sendSse(res, "\n\n"), true;
    case "stream_crlf":
      return sendSse(res, "\r\n\r\n"), true;
    case "stream_cr":
      // CR-only line endings: legal in SSE, and previously unparseable here.
      return sendSse(res, "\r\r"), true;
    case "stream_no_trailing_blank": {
      // Final frame ends with a single newline: no blank line, then EOF.
      const body = frames.map((f) => `data: ${JSON.stringify(f)}\n\n`).join("");
      res.writeHead(200, SSE_HEAD);
      res.end(body.replace(/\n\n$/, "\n"));
      return true;
    }
    case "stream_split": {
      // Cuts mid-JSON and between the CR and LF of a frame separator.
      const body = frames.map((f) => `data: ${JSON.stringify(f)}\r\n\r\n`).join("");
      const sep = body.indexOf("\r\n\r\n");
      const cuts = [body.indexOf("{") + 9, body.indexOf("{") + 16, sep + 1, sep + 2, sep + 5].sort((a, b) => a - b);
      res.writeHead(200, SSE_HEAD);
      let prev = 0;
      for (const cut of cuts) {
        if (cut <= prev || cut >= body.length) continue;
        res.write(body.slice(prev, cut));
        prev = cut;
        await sleep(12);
      }
      res.write(body.slice(prev));
      res.end();
      return true;
    }
    case "stream_multidata": {
      // One frame whose pretty-printed JSON spans several data: lines (the SSE
      // spec joins them with "\n", so the payload must be assembled, not per-line).
      const pretty = JSON.stringify(frames[0], null, 2).split("\n");
      const body =
        pretty.map((line) => `data: ${line}`).join("\n") +
        "\n\n" +
        `data: ${JSON.stringify(frames[3])}\n\n`;
      res.writeHead(200, SSE_HEAD);
      res.end(body);
      return true;
    }
    case "stream_two_objects": {
      // One frame carrying two complete JSON objects (non-spec, seen in the wild).
      res.writeHead(200, SSE_HEAD);
      res.end(`data: ${JSON.stringify(frames[0])}\ndata: ${JSON.stringify(frames[3])}\n\n`);
      return true;
    }
    case "stream_json_array":
      // Documented shape of :streamGenerateContent when ?alt=sse is not honoured.
      res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify([frames[0], frames[3]]));
      return true;
    case "stream_garbage":
      // A 200 that is not a Gemini response at all (edge/proxy page).
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end("<html><body><h1>502 Proxy Error</h1></body></html>");
      return true;
    case "stream_empty_true": {
      // Genuinely empty answer: real frame, STOP, real usage metadata.
      res.writeHead(200, SSE_HEAD);
      res.end(
        `data: ${JSON.stringify({
          candidates: [{ content: { parts: [] }, finishReason: "STOP" }],
          usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 0, totalTokenCount: 20 },
        })}\n\n`
      );
      return true;
    }
    default:
      return false;
  }
}

async function startStub(certDir) {
  const server = https.createServer(
    { key: fs.readFileSync(path.join(certDir, "key.pem")), cert: fs.readFileSync(path.join(certDir, "cert.pem")) },
    (req, res) => {
      res.on("error", () => {});
      req.on("error", () => {});

      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        requests.push({ url: req.url ?? "", body, headers: req.headers });
        const mode = (fs.existsSync(MODE_FILE) ? fs.readFileSync(MODE_FILE, "utf8") : "ok").trim();

        // Never answer: used to prove the deadline fires.
        if (mode === "hang") return;

        const isStream = (req.url ?? "").includes("streamGenerateContent");
        if (isStream) {
          void sendStreamVariant(res, mode).then((handled) => {
            if (!handled) {
              const { status, body: payload } = stubReply();
              res.writeHead(status, CORS);
              res.end(JSON.stringify(payload));
            }
          });
          return;
        }

        const { status, body: payload } = stubReply();
        res.writeHead(status, CORS);
        res.end(JSON.stringify(payload));
      });
    }
  );
  server.on("clientError", () => {});
  await new Promise((resolve) => server.listen(STUB_PORT, "127.0.0.1", resolve));
  return server;
}

/**
 * A server left behind by an earlier run would answer for a build we did not
 * make, which silently turns real failures into passes (and vice versa).
 */
function assertPortFree(port) {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", (err) =>
      reject(
        new Error(
          `port ${port} is already in use (${err.code}) — stop the leftover server and rerun; results would otherwise be untrue`
        )
      )
    );
    probe.once("listening", () => probe.close(() => resolve()));
    probe.listen(port, "127.0.0.1");
  });
}

/* ── App instances ─────────────────────────────────────────────────────── */
async function startApp(port, env) {
  await assertPortFree(port);
  const logFd = fs.openSync(LOG_FILE, "a");
  // detached: npx spawns next-server as a grandchild, so the whole process group
  // has to be killable — otherwise a leftover server keeps the port and later
  // runs silently test a stale build.
  const child = spawn("npx", ["next", "start", "-H", "127.0.0.1", "-p", String(port)], {
    cwd: ROOT,
    env: { ...process.env, ...env },
    stdio: ["ignore", logFd, logFd],
    detached: true,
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

const FIRST_QUESTION = "How do I store drinking water before a flood?";

function askBody(messages) {
  return {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ messages }),
  };
}

async function ask(port, messages = [{ role: "user", content: FIRST_QUESTION }]) {
  const res = await fetch(`http://127.0.0.1:${port}/api/chat`, askBody(messages));
  const text = await res.text();
  let json = {};
  try {
    json = JSON.parse(text);
  } catch {
    /* leave empty */
  }
  return { status: res.status, json, raw: text, headers: res.headers };
}

/** Consumes the SSE response and returns the parsed frames. */
async function askStream(port, messages = [{ role: "user", content: FIRST_QUESTION }]) {
  const res = await fetch(`http://127.0.0.1:${port}/api/chat`, {
    ...askBody(messages),
    headers: { "content-type": "application/json", accept: "text/event-stream" },
  });
  const frames = [];
  let raw = "";
  if ((res.headers.get("content-type") ?? "").includes("text/event-stream") && res.body) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    // `buffer` holds only not-yet-parsed bytes, so each frame is counted once.
    let buffer = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      raw += chunk;
      buffer += chunk;
      let boundary = buffer.indexOf("\n\n");
      while (boundary !== -1) {
        const frame = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        boundary = buffer.indexOf("\n\n");
        for (const line of frame.split("\n")) {
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload) continue;
          try {
            frames.push(JSON.parse(payload));
          } catch {
            /* ignore malformed frame */
          }
        }
      }
    }
  } else {
    raw = await res.text();
  }
  return { status: res.status, frames, raw, headers: res.headers };
}

const setMode = (mode) => fs.writeFileSync(MODE_FILE, mode);

/* ── Run ───────────────────────────────────────────────────────────────── */
const certDir = "/tmp/gemini-test-cert";
fs.mkdirSync(certDir, { recursive: true });
execSync(
  `openssl req -x509 -newkey rsa:2048 -nodes -keyout ${certDir}/key.pem -out ${certDir}/cert.pem -days 1 -subj "/CN=127.0.0.1" 2>/dev/null`
);
fs.writeFileSync(MODE_FILE, "ok");
fs.writeFileSync(LOG_FILE, "");

const stub = await startStub(certDir);
console.log("stub listening on", STUB_PORT);

const envWithKey = {
  GEMINI_API_KEY: FAKE_KEY,
  GEMINI_MODEL: "gemini-3.8-flash",
  GEMINI_API_BASE_URL: `https://127.0.0.1:${STUB_PORT}`,
  NODE_TLS_REJECT_UNAUTHORIZED: "0",
};

const appWithKey = await startApp(APP_WITH_KEY, envWithKey);
const appNoKey = await startApp(APP_NO_KEY, {
  GEMINI_API_KEY: "",
  GEMINI_API_BASE_URL: `https://127.0.0.1:${STUB_PORT}`,
});
const appShortTimeout = await startApp(APP_SHORT_TIMEOUT, { ...envWithKey, GEMINI_TIMEOUT_MS: String(SHORT_TIMEOUT_MS) });
console.log("apps ready");

try {
  /* 1. Missing API key */
  {
    const r = await ask(APP_NO_KEY);
    record(
      "missing key → 503 + setup message",
      r.status === 503 && r.json.code === "missing_key",
      `${r.status} ${r.json.code}`
    );
    record("missing key names the env var", /GEMINI_API_KEY/.test(r.json.error ?? ""));
  }

  /* 2. Success */
  setMode("ok");
  let successRequest = null;
  {
    requests.length = 0;
    const r = await ask(APP_WITH_KEY);
    record(
      "success → 200 with reply text",
      r.status === 200 && /Boil or treat water/.test(r.json.reply ?? ""),
      `${r.status} ${(r.json.reply ?? "").slice(0, 40)}`
    );

    const sent = requests[0] ?? { url: "", body: "{}", headers: {} };
    successRequest = sent;
    const parsed = JSON.parse(sent.body || "{}");
    const gc = parsed.generationConfig ?? {};

    record(
      "model 3.8-flash requested via :generateContent",
      sent.url.includes("gemini-3.8-flash:generateContent"),
      sent.url.split("?")[0]
    );
    record(
      "NO temperature/top_p/top_k/candidate_count (Gemini 3 requirement)",
      !("temperature" in gc) && !("topP" in gc) && !("topK" in gc) && !("candidateCount" in gc),
      JSON.stringify(gc)
    );
    record(
      "system instruction carries the 112 / no-invention guardrails",
      /112/.test(parsed.systemInstruction?.parts?.[0]?.text ?? "") &&
        /NEVER invent live emergency alerts/.test(parsed.systemInstruction?.parts?.[0]?.text ?? "")
    );
    record(
      "conversation history forwarded as contents[]",
      Array.isArray(parsed.contents) && parsed.contents.length === 1 && parsed.contents[0].role === "user"
    );
    record("API key never appears in the response body", !r.raw.includes(FAKE_KEY));
    record("thought parts are never shown to the user", !(r.json.reply ?? "").includes(THOUGHT_TEXT));
  }

  /* 2b. Latency configuration actually sent */
  {
    const parsed = JSON.parse(successRequest?.body ?? "{}");
    const gc = parsed.generationConfig ?? {};
    record(
      "thinkingConfig.thinkingLevel = low (supported on 3.8 Flash; 'minimal' errors)",
      gc.thinkingConfig?.thinkingLevel === "low",
      JSON.stringify(gc.thinkingConfig)
    );
    record(
      "maxOutputTokens leaves room for thinking + answer",
      typeof gc.maxOutputTokens === "number" && gc.maxOutputTokens >= 1024 && gc.maxOutputTokens <= 4096,
      String(gc.maxOutputTokens)
    );
  }

  /* 2c. Key transport */
  {
    const sent = successRequest ?? { url: "", headers: {} };
    record("API key is NOT in the request URL", !sent.url.includes("key="), sent.url.split("?")[1] ?? "(no query)");
    record(
      "API key is sent in the x-goog-api-key header",
      sent.headers?.["x-goog-api-key"] === FAKE_KEY,
      sent.headers?.["x-goog-api-key"] ? "header present" : "header missing"
    );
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

  /* 3b. History windowing */
  {
    requests.length = 0;
    const long = Array.from({ length: 20 }, (_, i) => ({
      role: i % 2 === 0 ? "user" : "assistant",
      content: `message ${i} about flood kits`,
    }));
    await ask(APP_WITH_KEY, long);
    const parsed = JSON.parse(requests[0]?.body ?? "{}");
    const sent = parsed.contents ?? [];
    record("only the last 8 messages are resent", sent.length === 8, `${sent.length} messages`);
    record(
      "the newest message is kept",
      JSON.stringify(sent[sent.length - 1] ?? {}).includes("message 19"),
      JSON.stringify(sent[sent.length - 1] ?? {}).slice(0, 60)
    );
  }

  /* 3c. Oversized single message is truncated */
  {
    requests.length = 0;
    await ask(APP_WITH_KEY, [{ role: "user", content: "x".repeat(9000) }]);
    const parsed = JSON.parse(requests[0]?.body ?? "{}");
    const len = (parsed.contents?.[0]?.parts?.[0]?.text ?? "").length;
    record("a 9000-char message is truncated to 4000", len === 4000, `${len} chars`);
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
    record(
      "429 → rate_limited with Retry-After",
      r.status === 429 && r.json.code === "rate_limited" && r.headers.get("retry-after") === "17",
      `${r.status} retry-after=${r.headers.get("retry-after")}`
    );
    record("429 message states the wait", /17 second/.test(r.json.error ?? ""), (r.json.error ?? "").slice(0, 60));
  }

  /* 8. Configuration error must NOT blame the key */
  setMode("config");
  {
    const r = await ask(APP_WITH_KEY);
    record(
      "bad parameter → 502 config_error (not invalid_key)",
      r.status === 502 && r.json.code === "config_error",
      `${r.status} ${r.json.code}`
    );
    record(
      "config error says it is configuration, not the key",
      /configuration issue, not a key problem/i.test(r.json.error ?? "")
    );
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
    record(
      "empty answer → friendly reply",
      r.status === 200 && r.json.code === "empty_response" && /empty answer/i.test(r.json.reply ?? ""),
      `${r.status} ${r.json.code}`
    );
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
    record(
      "prompt blocked → safety reply mentioning 112",
      r.status === 200 && r.json.code === "blocked" && /112/.test(r.json.reply ?? ""),
      r.json.code
    );
  }

  /* 13. Safety block (candidate level) */
  setMode("safety_candidate");
  {
    const r = await ask(APP_WITH_KEY);
    record(
      "candidate SAFETY → distinct safety reply",
      r.status === 200 && r.json.code === "safety_blocked" && /safety filter/i.test(r.json.reply ?? ""),
      r.json.code
    );
  }

  /* 15. Timeout: upstream never answers → real 504 inside the deadline */
  setMode("hang");
  {
    const startedAt = Date.now();
    const r = await ask(APP_SHORT_TIMEOUT);
    const elapsed = Date.now() - startedAt;
    record("hanging upstream → 504 timeout", r.status === 504 && r.json.code === "timeout", `${r.status} ${r.json.code}`);
    record(
      "timeout fires at the configured deadline (not 30s)",
      elapsed >= SHORT_TIMEOUT_MS - 200 && elapsed < SHORT_TIMEOUT_MS + 6000,
      `${elapsed}ms`
    );
    record(
      "timeout copy does not hardcode '30 seconds'",
      !/30 seconds/.test(r.json.error ?? ""),
      (r.json.error ?? "").slice(0, 80)
    );
  }

  /* 16. Streaming success */
  setMode("stream");
  {
    const r = await askStream(APP_WITH_KEY);
    const deltas = r.frames.filter((f) => typeof f.delta === "string").map((f) => f.delta);
    const text = deltas.join("");
    record(
      "stream → text/event-stream with incremental deltas",
      (r.headers.get("content-type") ?? "").includes("text/event-stream") && deltas.length >= 3,
      `${deltas.length} deltas`
    );
    record(
      "stream → deltas reassemble the answer",
      /Boil or treat water\. Store it covered\./.test(text),
      text.slice(0, 60)
    );
    record("stream → thought parts excluded", !text.includes(THOUGHT_TEXT));
    record("stream → ends with a done frame", r.frames.at(-1)?.done === true, JSON.stringify(r.frames.at(-1)));
    record("stream → no key in the stream", !r.raw.includes(FAKE_KEY));
    record(
      "stream requests :streamGenerateContent?alt=sse",
      (requests.at(-1)?.url ?? "").includes("streamGenerateContent?alt=sse"),
      requests.at(-1)?.url ?? ""
    );
  }

  /* 17. Streaming upstream error is mapped, not swallowed */
  setMode("rate");
  {
    const r = await askStream(APP_WITH_KEY);
    const errorFrame = r.frames.find((f) => f.error);
    record(
      "stream upstream 429 → error frame with rate_limited",
      errorFrame?.code === "rate_limited" && /rate limiting/i.test(errorFrame?.error ?? ""),
      `${errorFrame?.code ?? "no error frame"}`
    );
    record("stream error still terminates with done", r.frames.at(-1)?.done === true);
  }

  /* 17b. Line-ending and framing tolerance (the production failure class) */
  {
    const variants = [
      ["stream_crlf", "CRLF frame separators"],
      ["stream_cr", "CR-only frame separators"],
      ["stream_split", "frames cut across reads (mid-JSON, mid-CRLF)"],
      ["stream_multidata", "one frame split over two data: lines"],
      ["stream_two_objects", "one frame carrying two JSON objects"],
    ];

    for (const [mode, label] of variants) {
      setMode(mode);
      const r = await askStream(APP_WITH_KEY);
      const text = r.frames
        .filter((f) => typeof f.delta === "string")
        .map((f) => f.delta)
        .join("");
      record(
        `stream tolerates ${label}`,
        /Boil/.test(text) && r.frames.at(-1)?.done === true && !r.frames.some((f) => f.error),
        `${text.slice(0, 44)} | frames=${r.frames.length}`
      );
      record(`no thought text leaks with ${label}`, !text.includes(THOUGHT_TEXT));
    }
  }

  /* 17c. Final frame without a blank line must still be processed */
  {
    setMode("stream_no_trailing_blank");
    const offset = logLen();
    const r = await askStream(APP_WITH_KEY);
    const text = r.frames
      .filter((f) => typeof f.delta === "string")
      .map((f) => f.delta)
      .join("");
    record(
      "unterminated final frame still yields its text",
      /Store it covered\./.test(text),
      text.slice(0, 60)
    );
    record("unterminated final frame still ends with done", r.frames.at(-1)?.done === true);
    const log = logSince(offset);
    record(
      "unterminated final frame still contributes finishReason",
      /"event":"gemini\.stream_ok"/.test(log) && /"finishReason":"STOP"/.test(log),
      log.match(/"finishReason":"[A-Z_]*"/)?.[0] ?? "no finishReason"
    );
    record(
      "tail flush also recovers usage metadata",
      /"totalTokens":35/.test(log),
      log.match(/"totalTokens":[0-9]+/)?.[0] ?? "no totalTokens"
    );
  }

  /* 17d. JSON-array body (documented shape when alt=sse is not honoured) */
  {
    setMode("stream_json_array");
    const offset = logLen();
    const r = await askStream(APP_WITH_KEY);
    const text = r.frames
      .filter((f) => typeof f.delta === "string")
      .map((f) => f.delta)
      .join("");
    record(
      "JSON array body falls back and yields text",
      /Boil/.test(text) && /Store it covered\./.test(text) && r.frames.at(-1)?.done === true,
      text.slice(0, 60)
    );
    record("JSON fallback is recorded in diagnostics", /"jsonFallback":true/.test(logSince(offset)));
  }

  /* 17e. Malformed upstream: 200 with a non-Gemini body */
  {
    setMode("stream_garbage");
    const offset = logLen();
    const r = await askStream(APP_WITH_KEY);
    const errorFrame = r.frames.find((f) => f.error);
    record(
      "unparseable 200 → upstream_format (not 'empty answer')",
      errorFrame?.code === "upstream_format",
      errorFrame?.code ?? "no error frame"
    );
    record(
      "upstream_format message does not blame the user",
      /server-side integration problem/i.test(errorFrame?.error ?? ""),
      (errorFrame?.error ?? "").slice(0, 60)
    );
    const log = logSince(offset);
    record(
      "diagnostics record framesSeen/bytesRead/contentType for an unparseable body",
      /"event":"gemini\.stream_unparsed"/.test(log) &&
        /"framesSeen":0/.test(log) &&
        /"bytesRead":[1-9][0-9]*/.test(log) &&
        /"contentType":"text\/html"/.test(log),
      log.match(/"bodyKind":"[^"]*"/)?.[0] ?? "no bodyKind"
    );
    record("nor the API key", !log.includes(FAKE_KEY));
    record("nor the user's question", !log.includes(FIRST_QUESTION));
    record("nor the response body", !/<h1>|Proxy Error/.test(log));
  }

  /* 17f. A genuinely empty answer must stay empty_response, not upstream_format */
  {
    setMode("stream_empty_true");
    const offset = logLen();
    const r = await askStream(APP_WITH_KEY);
    const replyFrame = r.frames.find((f) => typeof f.reply === "string");
    record(
      "real empty answer → empty_response (unchanged)",
      replyFrame?.code === "empty_response" && /empty answer/i.test(replyFrame?.reply ?? ""),
      replyFrame?.code ?? "no reply frame"
    );
    record("real empty answer does not raise an error frame", !r.frames.some((f) => f.error));
    const log = logSince(offset);
    record(
      "SSE bodies never take the JSON fallback",
      /"event":"gemini\.stream_ok"/.test(log) && /"jsonFallback":false/.test(log) && /"framesSeen":1/.test(log),
      log.match(/"framesSeen":[0-9]+/)?.[0] ?? "no framesSeen"
    );
  }

  /* 18. Diagnostics: structured, secret-free, content-free */
  setMode("ok");
  {
    await ask(APP_WITH_KEY);
    await sleep(300);
    const logs = fs.existsSync(LOG_FILE) ? fs.readFileSync(LOG_FILE, "utf8") : "";
    record("diagnostics emit a structured gemini.ok event", /"event":"gemini\.ok"/.test(logs));
    record("diagnostics include elapsed time and model", /"elapsedMs":\d+/.test(logs) && /"model":"gemini-3\.8-flash"/.test(logs));
    record("diagnostics never contain the API key", !logs.includes(FAKE_KEY));
    record("diagnostics never contain the user's question", !logs.includes(FIRST_QUESTION));
  }

  /* 14. Network failure (stub down) */
  await new Promise((resolve) => stub.close(resolve));
  {
    const r = await ask(APP_WITH_KEY);
    record("unreachable upstream → 502 network_error", r.status === 502 && r.json.code === "network_error", `${r.status} ${r.json.code}`);
  }
} finally {
  for (const child of [appWithKey, appNoKey, appShortTimeout]) {
    if (!child) continue;
    try {
      process.kill(-child.pid, "SIGKILL"); // whole group: npx + next-server
    } catch {
      try {
        child.kill("SIGKILL");
      } catch {
        /* already gone */
      }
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
