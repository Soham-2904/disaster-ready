import { NextResponse } from "next/server";

/**
 * AI Emergency Preparedness Assistant — Gemini via server-side API route.
 *
 * The GEMINI_API_KEY never leaves this process: it is read from the server
 * environment, sent in an `x-goog-api-key` header (never in the URL, so it
 * cannot land in proxy or platform access logs), and never serialised into any
 * response, log line or client bundle.
 *
 * Safety guardrails (enforced in the system prompt):
 * - Educational guidance only; never invent live alerts or official instructions.
 * - Never claim to dispatch emergency services.
 * - Direct users in immediate danger to local emergency services (112 in India).
 *
 * Latency design (see README → Gemini setup):
 * - thinkingLevel "low": gemini-3.8-flash defaults to "medium" thinking, which
 *   dominates latency for a simple Q&A assistant. "low" is Google's recommended
 *   setting for latency-sensitive chat. ("minimal" is rejected on 3.8 Flash.)
 * - One upstream deadline (default 45s, GEMINI_TIMEOUT_MS) under the route's
 *   maxDuration, so a slow upstream produces a real error instead of a platform
 *   timeout, and the deadline is always shorter than the browser's own cutoff.
 * - Optional SSE streaming (`stream: true` / `Accept: text/event-stream`) so the
 *   answer is rendered as it is produced.
 */

const SYSTEM_PROMPT = `You are the DisasterReady AI Preparedness Assistant, an educational assistant for emergency preparedness.

Rules you must always follow:
1. Provide general educational preparedness guidance for users in India, consistent with widely published Indian public-safety advice from the National Disaster Management Authority (NDMA), the India Meteorological Department (IMD) and the National Institute of Disaster Management (NIDM). Do not cite US agencies such as Ready.gov, FEMA, NOAA or the American Red Cross.
2. NEVER invent live emergency alerts, warnings, or real-time conditions. If asked about current emergencies, say you cannot provide live information and direct the user to official sources.
3. NEVER claim to dispatch emergency services or contact authorities on the user's behalf.
4. NEVER fabricate official instructions or attribute statements to specific agencies unless you are confident they are standard public guidance.
5. If the user describes immediate danger, tell them to call 112 (India's national emergency number) immediately and follow the current instructions of their district administration and local emergency authorities. Never state or imply an emergency number outside India as if it were the local service.
6. Clearly distinguish general educational guidance from official emergency instructions.
7. Keep answers practical, concise and structured. Use short paragraphs or bullet lists.
8. You may help users organise checklists, understand kit requirements, and find relevant safety-guide topics within DisasterReady.
9. Where a hazard behaves differently in Punjab (for example river flooding from dam releases, the Ghaggar flash floods, stubble-burning smoke, or low cyclone risk inland), say so, and distinguish national guidance from Punjab-specific guidance.
10. Never invent helpline numbers, government schemes, statistics or official links.`;

export const runtime = "nodejs";

/** Route ceiling. The upstream deadline below is deliberately shorter. */
export const maxDuration = 60;

/**
 * Default model. Verified against Google's model catalogue on 2026-12-26:
 * gemini-3.8-flash is listed as **Stable** with a free tier and no announced
 * shutdown date. gemini-1.5-* is retired and gemini-2.5-flash / gemini-2.5-pro
 * were shut down on 2026-12-01 (requests are silently re-routed to newer models,
 * so naming them would bill a model you never chose). Override with GEMINI_MODEL.
 */
const DEFAULT_MODEL = "gemini-3.8-flash";

/** Upstream deadline. Overridable for testing and for slower deployments. */
const DEFAULT_TIMEOUT_MS = 45_000;
const MIN_TIMEOUT_MS = 2_000;
const MAX_TIMEOUT_MS = 120_000;

/**
 * Conversation budget. Emergency questions are short and self-contained; resending
 * the whole transcript inflates prompt tokens (and therefore latency) for no gain.
 */
const MAX_HISTORY_MESSAGES = 8;
const MAX_MESSAGE_CHARS = 4_000;
const MAX_TOTAL_CHARS = 12_000;

/**
 * Output budget. maxOutputTokens covers thinking tokens plus the visible answer,
 * so 1024 was tight enough that medium thinking could consume the whole budget
 * and return no text.
 */
const MAX_OUTPUT_TOKENS = 2_048;

/** gemini-3.8-flash accepts low | medium | high only ("minimal" is rejected). */
const THINKING_LEVEL = "low";

/**
 * Base URL is overridable purely so the test suite can point this route at a
 * local stub instead of Google. It is server-side only, is never prefixed with
 * NEXT_PUBLIC_, and has no effect on the client.
 */
const API_BASE = (
  process.env.GEMINI_API_BASE_URL?.trim() || "https://generativelanguage.googleapis.com"
).replace(/\/$/, "");

interface GoogleError {
  code?: number;
  message?: string;
  status?: string;
  details?: { reason?: string; retryDelay?: string }[];
}

interface GooglePart {
  text?: string;
  /** Thought summaries are flagged; they are never shown to the user. */
  thought?: boolean;
}

interface GoogleCandidate {
  content?: { parts?: GooglePart[] };
  finishReason?: string;
}

interface GoogleResponse {
  candidates?: GoogleCandidate[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
    totalTokenCount?: number;
  };
  error?: GoogleError;
}

interface ChatMessage {
  role?: string;
  content?: string;
}

const SAFETY_FINISH_REASONS = ["SAFETY", "RECITATION", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII"];

const EMERGENCY_FOOTER =
  "If you are in danger in India, call 112 and follow the instructions of your district administration.";

function parseGoogleError(raw: string): GoogleError | undefined {
  try {
    const parsed = JSON.parse(raw) as { error?: GoogleError };
    return parsed.error;
  } catch {
    return undefined;
  }
}

function resolveTimeoutMs(): number {
  const configured = Number(process.env.GEMINI_TIMEOUT_MS);
  if (!Number.isFinite(configured) || configured <= 0) return DEFAULT_TIMEOUT_MS;
  return Math.min(Math.max(configured, MIN_TIMEOUT_MS), MAX_TIMEOUT_MS);
}

/**
 * Structured single-line diagnostics. Deliberately contains no API key, no user
 * text and no Google response body beyond a short, key-free status/reason.
 */
function diag(event: string, fields: Record<string, unknown>): void {
  const line = {
    event,
    region: process.env.VERCEL_REGION ?? null,
    ...fields,
  };
  console.error(JSON.stringify(line));
}

/**
 * Keeps only the newest messages that fit the budget, and truncates oversized
 * ones. Prevents a long transcript from being resent on every turn.
 */
function prepareContents(messages: ChatMessage[]): {
  contents: { role: string; parts: { text: string }[] }[];
  stats: { messages: number; chars: number; dropped: number; truncated: number };
} {
  const usable = messages.filter((m) => typeof m.content === "string" && m.content.trim());
  const dropped = Math.max(0, usable.length - MAX_HISTORY_MESSAGES);
  const windowed = usable.slice(-MAX_HISTORY_MESSAGES);

  let truncated = 0;
  let chars = 0;
  const kept: ChatMessage[] = [];

  // Walk newest → oldest, stopping once the total character budget is reached.
  for (let i = windowed.length - 1; i >= 0; i -= 1) {
    const message = windowed[i];
    let text = (message.content ?? "").trim();
    if (text.length > MAX_MESSAGE_CHARS) {
      text = text.slice(0, MAX_MESSAGE_CHARS);
      truncated += 1;
    }
    if (chars + text.length > MAX_TOTAL_CHARS) break;
    chars += text.length;
    kept.unshift({ role: message.role, content: text });
  }

  return {
    contents: kept.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content ?? "" }],
    })),
    stats: { messages: kept.length, chars, dropped, truncated },
  };
}

function buildPayload(contents: { role: string; parts: { text: string }[] }[]) {
  return {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents,
    // NOTE: no temperature / top_p / top_k / candidate_count. Google's Gemini 3.8
    // Flash migration checklist requires them to be *removed* (unsupported in
    // Gemini 3 and later; sending them is rejected with HTTP 400).
    generationConfig: {
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      thinkingConfig: { thinkingLevel: THINKING_LEVEL },
    },
  };
}

function blockedReply(reason?: string): string {
  if (reason) {
    return (
      `I can't answer that request — it was stopped by the ${reason.toLowerCase().replace(/_/g, " ")} filter. ` +
      `I'm limited to general disaster-preparedness education. ${EMERGENCY_FOOTER}`
    );
  }
  return (
    "I can't provide an answer to that — the response was withheld by a safety filter. " +
    `Try rephrasing as a general preparedness question. ${EMERGENCY_FOOTER}`
  );
}

function emptyReply(finishReason?: string): string {
  return finishReason === "MAX_TOKENS"
    ? "That answer was cut short before any text came through. Please ask a narrower question and I'll try again."
    : "The AI service returned an empty answer. Please rephrase your question or try again in a moment.";
}

/**
 * Maps a Google HTTP response onto this route's stable public error contract.
 * Anything Google says is preserved in the diagnostic log, so a real upstream
 * error is never flattened into a generic timeout/message.
 */
function mapUpstreamError(
  status: number,
  bodyText: string,
  model: string
): { status: number; payload: { error: string; code: string }; headers?: Record<string, string>; log: Record<string, unknown> } {
  const googleError = parseGoogleError(bodyText);
  const blob = [
    googleError?.status ?? "",
    googleError?.message ?? "",
    ...(googleError?.details ?? []).map((d) => d.reason ?? ""),
  ]
    .join(" ")
    .toLowerCase();

  const log = {
    upstreamStatus: status,
    googleStatus: googleError?.status ?? null,
    googleMessage: (googleError?.message ?? bodyText).slice(0, 300),
    googleReasons: (googleError?.details ?? []).map((d) => d.reason ?? null),
  };

  // 1. Key present but not accepted by Google.
  if (
    status === 401 ||
    blob.includes("api_key_invalid") ||
    blob.includes("api key not valid") ||
    blob.includes("unauthenticated")
  ) {
    return {
      status: 502,
      payload: {
        error:
          "The Gemini API key was rejected. Check GEMINI_API_KEY on the server — create or rotate a key in Google AI Studio (aistudio.google.com/app/apikey).",
        code: "invalid_key",
      },
      log,
    };
  }

  // 2. Key valid but not permitted / API not enabled for the project.
  if (status === 403) {
    const disabled = blob.includes("service_disabled") || blob.includes("has not been used");
    return {
      status: 502,
      payload: {
        error: disabled
          ? "The Gemini API is not enabled for this key's project. Enable the Generative Language API in Google Cloud, or use a key from a project that has it enabled."
          : "This API key is not permitted to use the configured model. Check key restrictions and GEMINI_MODEL in the Google AI Studio project.",
        code: "forbidden",
      },
      log,
    };
  }

  // 3. Model not offered to this key / does not exist.
  if (status === 404) {
    return {
      status: 502,
      payload: {
        error: `The model "${model}" is not available to this API key. Set GEMINI_MODEL to a model your key can use — gemini-3.8-flash is the current default.`,
        code: "model_not_found",
      },
      log,
    };
  }

  // 4. Rate limit / quota exhaustion (before the generic 400 handling, since
  //    Google reports some quotas as 429 RESOURCE_EXHAUSTED).
  if (status === 429 || blob.includes("resource_exhausted") || blob.includes("quota")) {
    const retryDelay = googleError?.details?.find((d) => d.retryDelay)?.retryDelay;
    const seconds = retryDelay ? Number.parseInt(retryDelay, 10) : Number.NaN;
    return {
      status: 429,
      payload: {
        error: Number.isFinite(seconds)
          ? `The AI service is rate limiting requests. Try again in about ${seconds} second${seconds === 1 ? "" : "s"}.`
          : "The AI service is rate limiting requests right now. Please wait a moment and try again.",
        code: "rate_limited",
      },
      headers: Number.isFinite(seconds) ? { "Retry-After": String(seconds) } : undefined,
      log,
    };
  }

  // 5. Request rejected because of a configuration/parameter problem — do NOT
  //    blame the key here, or the operator will chase the wrong thing.
  if (
    status === 400 &&
    (blob.includes("unsupported") ||
      blob.includes("unknown name") ||
      blob.includes("cannot find field") ||
      blob.includes("invalid json payload") ||
      blob.includes("invalid argument"))
  ) {
    return {
      status: 502,
      payload: {
        error: `Google rejected the request format for "${model}" (${googleError?.message ?? "invalid argument"}). This is a configuration issue, not a key problem — check that GEMINI_MODEL names a current model and that thinkingConfig is supported.`,
        code: "config_error",
      },
      log,
    };
  }

  // 6. Anything else from Google's side.
  if (status >= 500) {
    return {
      status: 502,
      payload: {
        error: "The AI service is temporarily unavailable. Please try again in a moment.",
        code: "upstream_error",
      },
      log,
    };
  }

  return {
    status: 502,
    payload: {
      error: `The AI service returned an error (HTTP ${status}).${
        googleError?.message ? ` ${googleError.message.slice(0, 160)}` : ""
      }`,
      code: "upstream_error",
    },
    log,
  };
}

/**
 * Distinguishes *why* an outbound call failed. Previously every failure was
 * reported as `TimeoutError`, which hid DNS/connection failures and Google's own
 * early errors behind a "took longer than 30 seconds" message.
 */
class UpstreamFailure extends Error {
  readonly kind: "timeout" | "network" | "client_aborted";
  readonly elapsedMs: number;
  readonly causeCode: string | null;

  constructor(kind: UpstreamFailure["kind"], elapsedMs: number, causeCode: string | null) {
    super(kind);
    this.name = "UpstreamFailure";
    this.kind = kind;
    this.elapsedMs = elapsedMs;
    this.causeCode = causeCode;
  }
}

function failureResponse(failure: UpstreamFailure) {
  if (failure.kind === "timeout") {
    return NextResponse.json(
      {
        error:
          "The AI service did not respond in time. Please try again — if it keeps happening, the assistant may be under heavy load.",
        code: "timeout",
      },
      { status: 504 }
    );
  }
  if (failure.kind === "client_aborted") {
    return NextResponse.json(
      { error: "The request was cancelled.", code: "client_closed" },
      { status: 499 }
    );
  }
  return NextResponse.json(
    {
      error: "Could not reach the AI service. Check the server's network access, then try again.",
      code: "network_error",
    },
    { status: 502 }
  );
}

interface CallOptions {
  url: string;
  payload: unknown;
  apiKey: string;
  timeoutMs: number;
  requestSignal: AbortSignal;
}

/** Runs one upstream call with an explicit, attributable deadline. */
async function callGemini({ url, payload, apiKey, timeoutMs, requestSignal }: CallOptions): Promise<Response> {
  const startedAt = Date.now();
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onRequestAbort = () => controller.abort();
  requestSignal.addEventListener("abort", onRequestAbort, { once: true });

  try {
    return await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // Header auth keeps the key out of URLs, platform access logs and proxies.
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
      cache: "no-store",
    });
  } catch (err) {
    const elapsedMs = Date.now() - startedAt;
    const causeCode =
      (err as { cause?: { code?: string } })?.cause?.code ??
      (err as { code?: string })?.code ??
      null;
    if (timedOut) throw new UpstreamFailure("timeout", elapsedMs, causeCode);
    if (requestSignal.aborted) throw new UpstreamFailure("client_aborted", elapsedMs, causeCode);
    throw new UpstreamFailure("network", elapsedMs, causeCode);
  } finally {
    clearTimeout(timer);
    requestSignal.removeEventListener("abort", onRequestAbort);
  }
}

/** True only for a body that really is a JSON document. */
function parseJsonSafely(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (!trimmed.startsWith("[") && !trimmed.startsWith("{")) return undefined;
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return undefined;
  }
}

/**
 * Structural classification for diagnostics: media type plus the *shape* of the
 * body. Deliberately carries no response content.
 */
function classifyBody(raw: string, contentType: string, isSse: boolean): string {
  const mediaType = contentType.split(";")[0].trim().toLowerCase() || "none";
  const head = raw.trimStart();
  const shape = head.startsWith("[")
    ? "json-array"
    : head.startsWith("{")
      ? "json-object"
      : head.startsWith("<")
        ? "markup"
        : head.length
          ? "text"
          : "empty";
  return `${isSse ? "sse" : mediaType}:${shape}`;
}

/**
 * Incremental SSE frame reader.
 *
 * Framing is tolerant of LF, CRLF and CR line endings — including a CRLF pair
 * split across two network chunks: a trailing CR is held back instead of being
 * normalised on its own, so it can never be mistaken for a finished line ending.
 * Residual bytes are flushed at the end so a final frame without a trailing
 * blank line is not dropped.
 */
function createSseFrameReader(): {
  push: (chunk: string, onFrame: (frame: string) => void) => void;
  flush: (onFrame: (frame: string) => void) => void;
} {
  let pending = "";
  let carryCR = false;

  const toLines = (text: string) => text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  const drain = (onFrame: (frame: string) => void) => {
    let boundary = pending.indexOf("\n\n");
    while (boundary !== -1) {
      const frame = pending.slice(0, boundary);
      pending = pending.slice(boundary + 2);
      if (frame.trim()) onFrame(frame);
      boundary = pending.indexOf("\n\n");
    }
  };

  return {
    push(chunk: string, onFrame: (frame: string) => void) {
      let text = chunk;
      if (carryCR) {
        text = `\r${text}`;
        carryCR = false;
      }
      if (text.endsWith("\r")) {
        carryCR = true;
        text = text.slice(0, -1);
      }
      pending += toLines(text);
      drain(onFrame);
    },
    flush(onFrame: (frame: string) => void) {
      if (carryCR) {
        pending += "\r";
        carryCR = false;
      }
      pending = toLines(pending);
      drain(onFrame);
      const rest = pending.trim();
      pending = "";
      if (rest) onFrame(rest);
    },
  };
}

const SSE_HEADERS = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-store, no-transform",
  Connection: "keep-alive",
  // Stops platform/proxy buffering so deltas actually reach the browser.
  "X-Accel-Buffering": "no",
};

function sseFrame(payload: unknown): Uint8Array {
  return new TextEncoder().encode(`data: ${JSON.stringify(payload)}\n\n`);
}

export async function POST(req: Request) {
  const startedAt = Date.now();

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "The AI assistant is not configured yet. Add GEMINI_API_KEY to the environment (see README → Gemini setup). Meanwhile, the Safety Guides section covers the same topics.",
        code: "missing_key",
      },
      { status: 503 }
    );
  }

  let body: { messages?: ChatMessage[]; stream?: boolean };
  try {
    body = (await req.json()) as { messages?: ChatMessage[]; stream?: boolean };
  } catch {
    return NextResponse.json({ error: "Invalid request body.", code: "bad_request" }, { status: 400 });
  }

  const { contents, stats } = prepareContents(Array.isArray(body.messages) ? body.messages : []);
  if (contents.length === 0) {
    return NextResponse.json({ error: "No message provided.", code: "bad_request" }, { status: 400 });
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const timeoutMs = resolveTimeoutMs();
  const payload = buildPayload(contents);

  const acceptsStream =
    body.stream === true || (req.headers.get("accept") ?? "").includes("text/event-stream");

  const url = acceptsStream
    ? `${API_BASE}/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`
    : `${API_BASE}/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const baseLog = {
    model,
    thinkingLevel: THINKING_LEVEL,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    timeoutMs,
    stream: acceptsStream,
    messagesSent: stats.messages,
    charsSent: stats.chars,
    messagesDropped: stats.dropped,
    messagesTruncated: stats.truncated,
  };

  /* ── Streaming path ───────────────────────────────────────────────────── */
  if (acceptsStream) {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    const onRequestAbort = () => controller.abort();
    req.signal.addEventListener("abort", onRequestAbort, { once: true });

    const stream = new ReadableStream<Uint8Array>({
      async start(streamController) {
        const send = (payloadFrame: unknown) => {
          try {
            streamController.enqueue(sseFrame(payloadFrame));
          } catch {
            /* client already gone */
          }
        };

        try {
          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
            body: JSON.stringify(payload),
            signal: controller.signal,
            cache: "no-store",
          });

          if (!res.ok || !res.body) {
            const detail = await res.text().catch(() => "");
            const mapped = mapUpstreamError(res.status, detail, model);
            diag("gemini.stream_error", {
              ...baseLog,
              ...mapped.log,
              elapsedMs: Date.now() - startedAt,
            });
            send({ error: mapped.payload.error, code: mapped.payload.code });
            send({ done: true });
            streamController.close();
            return;
          }

          const contentTypeHeader = res.headers.get("content-type") ?? "";
          const isSse = contentTypeHeader.toLowerCase().includes("text/event-stream");

          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          const frameReader = createSseFrameReader();

          let text = "";
          let finishReason: string | undefined;
          let blockReason: string | undefined;
          let usage: GoogleResponse["usageMetadata"];
          let framesSeen = 0;
          let bytesRead = 0;
          let sawDataLine = false;
          let rawBody = "";
          let jsonFallback = false;
          let terminated = false;

          const finishStream = () => {
            try {
              streamController.close();
            } catch {
              /* already closed */
            }
          };

          /** Applies one GenerateContentResponse: an SSE frame or a JSON-fallback entry. */
          const handleResponse = (parsed: GoogleResponse): void => {
            blockReason = parsed.promptFeedback?.blockReason ?? blockReason;
            // usageMetadata repeats per chunk and is cumulative: the last one wins.
            if (parsed.usageMetadata) usage = parsed.usageMetadata;

            const candidate = parsed.candidates?.[0];
            if (candidate?.finishReason) finishReason = candidate.finishReason;

            for (const part of candidate?.content?.parts ?? []) {
              // Thought summaries are internal reasoning, never user-facing.
              if (!part?.text || part.thought) continue;
              text += part.text;
              send({ delta: part.text });
            }
          };

          const handlePayload = (payload: string): void => {
            if (terminated) return;
            const trimmed = payload.trim();
            if (!trimmed || trimmed === "[DONE]") return;

            let parsed: GoogleResponse;
            try {
              parsed = JSON.parse(trimmed) as GoogleResponse;
            } catch {
              // Skipped deliberately: the frame count still records whether any
              // usable payload arrived, which is what separates "unparseable
              // upstream" from "genuinely empty answer".
              return;
            }

            framesSeen += 1;

            if (parsed.error) {
              const mapped = mapUpstreamError(parsed.error.code ?? 502, trimmed, model);
              diag("gemini.stream_frame_error", {
                ...baseLog,
                ...mapped.log,
                elapsedMs: Date.now() - startedAt,
              });
              send({ error: mapped.payload.error, code: mapped.payload.code });
              send({ done: true });
              terminated = true;
              return;
            }

            handleResponse(parsed);
          };

          /** Extracts the `data:` payload(s) of one SSE frame. */
          const handleFrame = (frame: string): void => {
            const dataLines: string[] = [];
            for (const line of frame.split("\n")) {
              if (!line || line.startsWith(":")) continue; // blank line / SSE comment
              if (!line.startsWith("data:")) continue; // event:, id:, retry:
              sawDataLine = true;
              let value = line.slice(5);
              if (value.startsWith(" ")) value = value.slice(1); // one optional space
              dataLines.push(value);
            }
            if (dataLines.length === 0) return;
            if (dataLines.length === 1) {
              handlePayload(dataLines[0]);
              return;
            }

            // Per the SSE spec, multiple data lines form one payload joined by "\n"
            // (pretty-printed JSON). Frames that instead carry several whole JSON
            // objects are handled by parsing each line on its own.
            const joined = dataLines.join("\n");
            try {
              JSON.parse(joined);
              handlePayload(joined);
              return;
            } catch {
              /* not a single JSON document */
            }
            for (const line of dataLines) handlePayload(line);
          };

          for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            if (value) bytesRead += value.byteLength;
            const chunkText = decoder.decode(value, { stream: true });
            if (!isSse) rawBody += chunkText;
            frameReader.push(chunkText, handleFrame);
            if (terminated) break;
          }

          if (!terminated) {
            // Flush the decoder, then the reader's residual buffer, so a final
            // frame that is not followed by a blank line still gets processed.
            const tail = decoder.decode();
            if (tail) {
              if (!isSse) rawBody += tail;
              frameReader.push(tail, handleFrame);
            }
            frameReader.flush(handleFrame);
          }

          // JSON fallback — only for a body the upstream did not label as SSE that
          // genuinely is a JSON document. That is the documented shape of
          // :streamGenerateContent when ?alt=sse is not honoured.
          if (!terminated && !isSse && framesSeen === 0) {
            const parsedBody = parseJsonSafely(rawBody);
            if (parsedBody !== undefined) {
              const responses = Array.isArray(parsedBody) ? parsedBody : [parsedBody];
              for (const entry of responses) {
                if (!entry || typeof entry !== "object") continue;
                framesSeen += 1;
                handleResponse(entry as GoogleResponse);
              }
              jsonFallback = framesSeen > 0;
            }
          }

          if (terminated) {
            finishStream();
            return;
          }

          if (framesSeen === 0) {
            diag("gemini.stream_unparsed", {
              ...baseLog,
              elapsedMs: Date.now() - startedAt,
              contentType: contentTypeHeader.split(";")[0].trim().toLowerCase() || null,
              bytesRead,
              framesSeen,
              sawDataLine,
              bodyKind: classifyBody(rawBody, contentTypeHeader, isSse),
            });
            send({
              error:
                "The AI service sent a response the assistant could not read. This is a server-side integration problem, not something you did — please try again, and if it persists the assistant's response format needs attention.",
              code: "upstream_format",
            });
            send({ done: true });
            finishStream();
            return;
          }

          if (blockReason) {
            send({ reply: blockedReply(blockReason), code: "blocked" });
          } else if (SAFETY_FINISH_REASONS.includes(finishReason ?? "")) {
            send({ reply: blockedReply(), code: "safety_blocked" });
          } else if (!text) {
            send({ reply: emptyReply(finishReason), code: "empty_response" });
          }

          diag("gemini.stream_ok", {
            ...baseLog,
            elapsedMs: Date.now() - startedAt,
            charsOut: text.length,
            finishReason: finishReason ?? null,
            thoughtTokens: usage?.thoughtsTokenCount ?? null,
            totalTokens: usage?.totalTokenCount ?? null,
            framesSeen,
            bytesRead,
            contentType: contentTypeHeader.split(";")[0].trim().toLowerCase() || null,
            jsonFallback,
          });

          send({ done: true });
          finishStream();
        } catch (err) {
          const elapsedMs = Date.now() - startedAt;
          const timedOutNow = timedOut;
          const aborted = req.signal.aborted && !timedOutNow;
          const causeCode =
            (err as { cause?: { code?: string } })?.cause?.code ?? (err as { code?: string })?.code ?? null;

          diag("gemini.stream_failed", {
            ...baseLog,
            elapsedMs,
            timedOut: timedOutNow,
            clientAborted: aborted,
            causeCode,
            errorName: err instanceof Error ? err.name : "unknown",
          });

          if (timedOutNow) {
            send({
              error:
                "The AI service did not respond in time. Please try again — if it keeps happening, the assistant may be under heavy load.",
              code: "timeout",
            });
          } else if (aborted) {
            send({ error: "The request was cancelled.", code: "client_closed" });
          } else {
            send({
              error: "Could not reach the AI service. Check the server's network access, then try again.",
              code: "network_error",
            });
          }
          send({ done: true });
          try {
            streamController.close();
          } catch {
            /* already closed */
          }
        } finally {
          clearTimeout(timer);
          req.signal.removeEventListener("abort", onRequestAbort);
        }
      },
      cancel() {
        controller.abort();
        clearTimeout(timer);
        req.signal.removeEventListener("abort", onRequestAbort);
      },
    });

    return new Response(stream, { status: 200, headers: SSE_HEADERS });
  }

  /* ── Non-streaming path (unchanged public contract) ───────────────────── */
  try {
    const res = await callGemini({
      url,
      payload,
      apiKey,
      timeoutMs,
      requestSignal: req.signal,
    });

    if (!res.ok) {
      const detailText = await res.text().catch(() => "");
      const mapped = mapUpstreamError(res.status, detailText, model);
      diag("gemini.upstream_error", {
        ...baseLog,
        ...mapped.log,
        elapsedMs: Date.now() - startedAt,
      });
      return NextResponse.json(mapped.payload, {
        status: mapped.status,
        headers: mapped.headers,
      });
    }

    const data = (await res.json()) as GoogleResponse;

    const blockReason = data.promptFeedback?.blockReason;
    if (blockReason) {
      return NextResponse.json({ reply: blockedReply(blockReason), code: "blocked" });
    }

    const candidate = data.candidates?.[0];
    const finishReason = candidate?.finishReason;
    const text = (candidate?.content?.parts ?? [])
      .filter((part) => !part.thought)
      .map((part) => part.text ?? "")
      .join("")
      .trim();

    diag("gemini.ok", {
      ...baseLog,
      elapsedMs: Date.now() - startedAt,
      charsOut: text.length,
      finishReason: finishReason ?? null,
      thoughtTokens: data.usageMetadata?.thoughtsTokenCount ?? null,
      totalTokens: data.usageMetadata?.totalTokenCount ?? null,
    });

    if (SAFETY_FINISH_REASONS.includes(finishReason ?? "")) {
      return NextResponse.json({ reply: blockedReply(), code: "safety_blocked" });
    }

    if (!text) {
      return NextResponse.json({ reply: emptyReply(finishReason), code: "empty_response" });
    }

    return NextResponse.json({ reply: text });
  } catch (err) {
    if (err instanceof UpstreamFailure) {
      diag("gemini.failed", {
        ...baseLog,
        elapsedMs: err.elapsedMs,
        kind: err.kind,
        causeCode: err.causeCode,
      });
      return failureResponse(err);
    }

    diag("gemini.unexpected_error", {
      ...baseLog,
      elapsedMs: Date.now() - startedAt,
      errorName: err instanceof Error ? err.name : "unknown",
      errorMessage: err instanceof Error ? err.message.slice(0, 200) : null,
    });

    return NextResponse.json(
      { error: "Something went wrong while contacting the AI service. Please try again.", code: "network_error" },
      { status: 502 }
    );
  }
}
