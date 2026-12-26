import { NextResponse } from "next/server";

/**
 * AI Emergency Preparedness Assistant — Gemini via server-side API route.
 *
 * The GEMINI_API_KEY never leaves this process: it is read from the server
 * environment, used in the outbound request, and never serialised into any
 * response, log line or client bundle.
 *
 * Safety guardrails (enforced in the system prompt):
 * - Educational guidance only; never invent live alerts or official instructions.
 * - Never claim to dispatch emergency services.
 * - Direct users in immediate danger to local emergency services (112 in India).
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

/**
 * Default model. Verified against Google's model catalogue on 2026-12-26:
 * gemini-3.8-flash is listed as **Stable** with a free tier and no announced
 * shutdown date. gemini-1.5-* is retired and gemini-2.5-flash / gemini-2.5-pro
 * were shut down on 2026-12-01 (requests are silently re-routed to newer models,
 * so naming them would bill a model you never chose). Override with GEMINI_MODEL.
 */
const DEFAULT_MODEL = "gemini-3.8-flash";

/**
 * Base URL is overridable purely so the test suite can point this route at a
 * local stub instead of Google. It is server-side only, is never prefixed with
 * NEXT_PUBLIC_, and has no effect on the client.
 */
const API_BASE = (
  process.env.GEMINI_API_BASE_URL?.trim() || "https://generativelanguage.googleapis.com"
).replace(/\/$/, "");

interface GoogleErrorBody {
  error?: {
    code?: number;
    message?: string;
    status?: string;
    details?: { reason?: string; retryDelay?: string }[];
  };
}

function parseGoogleError(raw: string): GoogleErrorBody["error"] | undefined {
  try {
    const parsed = JSON.parse(raw) as GoogleErrorBody;
    return parsed.error;
  } catch {
    return undefined;
  }
}

export async function POST(req: Request) {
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

  let body: { messages?: { role: string; content: string }[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body.", code: "bad_request" }, { status: 400 });
  }

  const messages = (body.messages ?? []).filter((m) => m.content?.trim()).slice(-12);
  if (messages.length === 0) {
    return NextResponse.json({ error: "No message provided.", code: "bad_request" }, { status: 400 });
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const contents = messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  try {
    const res = await fetch(
      `${API_BASE}/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents,
          // NOTE: no temperature / top_p / top_k / candidate_count. Google's
          // Gemini 3.8 Flash migration checklist requires them to be *removed*
          // ("unsupported in Gemini 3 and later"); sending temperature makes the
          // API reject the request with HTTP 400.
          generationConfig: { maxOutputTokens: 1024 },
        }),
        signal: AbortSignal.timeout(30000),
      }
    );

    if (!res.ok) {
      const detailText = await res.text().catch(() => "");
      const googleError = parseGoogleError(detailText);

      // Server-side log only. Never returned to the browser; never contains the key.
      console.error(
        "Gemini API error",
        res.status,
        (googleError?.message ?? detailText).slice(0, 300)
      );

      const blob = [
        googleError?.status ?? "",
        googleError?.message ?? "",
        ...(googleError?.details ?? []).map((d) => d.reason ?? ""),
      ]
        .join(" ")
        .toLowerCase();

      // 1. Key present but not accepted by Google.
      if (
        res.status === 401 ||
        blob.includes("api_key_invalid") ||
        blob.includes("api key not valid") ||
        blob.includes("unauthenticated")
      ) {
        return NextResponse.json(
          {
            error:
              "The Gemini API key was rejected. Check GEMINI_API_KEY on the server — create or rotate a key in Google AI Studio (aistudio.google.com/app/apikey).",
            code: "invalid_key",
          },
          { status: 502 }
        );
      }

      // 2. Key valid but not permitted / API not enabled for the project.
      if (res.status === 403) {
        const disabled = blob.includes("service_disabled") || blob.includes("has not been used");
        return NextResponse.json(
          {
            error: disabled
              ? "The Gemini API is not enabled for this key's project. Enable the Generative Language API in Google Cloud, or use a key from a project that has it enabled."
              : "This API key is not permitted to use the configured model. Check key restrictions and GEMINI_MODEL in the Google AI Studio project.",
            code: "forbidden",
          },
          { status: 502 }
        );
      }

      // 3. Model not offered to this key / does not exist.
      if (res.status === 404) {
        return NextResponse.json(
          {
            error: `The model "${model}" is not available to this API key. Set GEMINI_MODEL to a model your key can use — gemini-3.8-flash is the current default.`,
            code: "model_not_found",
          },
          { status: 502 }
        );
      }

      // 4. Rate limit / quota exhaustion (before the generic 400 handling, since
      //    Google reports some quotas as 429 RESOURCE_EXHAUSTED).
      if (res.status === 429 || blob.includes("resource_exhausted") || blob.includes("quota")) {
        const retryDelay = googleError?.details?.find((d) => d.retryDelay)?.retryDelay;
        const seconds = retryDelay ? Number.parseInt(retryDelay, 10) : Number.NaN;
        return NextResponse.json(
          {
            error: Number.isFinite(seconds)
              ? `The AI service is rate limiting requests. Try again in about ${seconds} second${seconds === 1 ? "" : "s"}.`
              : "The AI service is rate limiting requests right now. Please wait a moment and try again.",
            code: "rate_limited",
          },
          {
            status: 429,
            headers: Number.isFinite(seconds) ? { "Retry-After": String(seconds) } : undefined,
          }
        );
      }

      // 5. Request rejected because of a configuration/parameter problem — do NOT
      //    blame the key here, or the operator will chase the wrong thing.
      if (
        res.status === 400 &&
        (blob.includes("unsupported") ||
          blob.includes("unknown name") ||
          blob.includes("cannot find field") ||
          blob.includes("invalid json payload") ||
          blob.includes("invalid argument"))
      ) {
        return NextResponse.json(
          {
            error: `Google rejected the request format for "${model}" (${googleError?.message ?? "invalid argument"}). This is a configuration issue, not a key problem — check that GEMINI_MODEL names a current model.`,
            code: "config_error",
          },
          { status: 502 }
        );
      }

      // 6. Anything else from Google's side.
      if (res.status >= 500) {
        return NextResponse.json(
          {
            error: "The AI service is temporarily unavailable. Please try again in a moment.",
            code: "upstream_error",
          },
          { status: 502 }
        );
      }

      return NextResponse.json(
        {
          error: `The AI service returned an error (HTTP ${res.status}).${
            googleError?.message ? ` ${googleError.message.slice(0, 160)}` : ""
          }`,
          code: "upstream_error",
        },
        { status: 502 }
      );
    }

    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
      promptFeedback?: { blockReason?: string };
    };

    const blockReason = data.promptFeedback?.blockReason;
    if (blockReason) {
      return NextResponse.json({
        reply:
          `I can't answer that request — it was stopped by the ${blockReason.toLowerCase().replace(/_/g, " ")} filter. ` +
          "I'm limited to general disaster-preparedness education. If you are in danger in India, call 112 and follow the instructions of your district administration.",
        code: "blocked",
      });
    }

    const candidate = data.candidates?.[0];
    const finishReason = candidate?.finishReason;
    const text = (candidate?.content?.parts ?? [])
      .map((part) => part.text ?? "")
      .join("")
      .trim();

    // Candidate-level safety stop: the request was accepted but the answer was
    // withheld. Handled before the empty-response case so the user is told why.
    if (["SAFETY", "RECITATION", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII"].includes(finishReason ?? "")) {
      return NextResponse.json({
        reply:
          "I can't provide an answer to that — the response was withheld by a safety filter. " +
          "Try rephrasing as a general preparedness question. If you are in danger in India, call 112.",
        code: "safety_blocked",
      });
    }

    if (!text) {
      return NextResponse.json({
        reply:
          finishReason === "MAX_TOKENS"
            ? "That answer was cut short before any text came through. Please ask a narrower question and I'll try again."
            : "The AI service returned an empty answer. Please rephrase your question or try again in a moment.",
        code: "empty_response",
      });
    }

    return NextResponse.json({ reply: text });
  } catch (err) {
    const name = err instanceof Error ? err.name : "unknown";
    const timedOut = name === "TimeoutError" || name === "AbortError";
    console.error("Gemini request failed", name);

    return NextResponse.json(
      {
        error: timedOut
          ? "The AI service took longer than 30 seconds to respond. Please try again."
          : "Could not reach the AI service. Check the server's network access, then try again.",
        code: timedOut ? "timeout" : "network_error",
      },
      { status: timedOut ? 504 : 502 }
    );
  }
}
