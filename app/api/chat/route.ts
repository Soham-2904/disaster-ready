import { NextResponse } from "next/server";

/**
 * AI Emergency Preparedness Assistant — Gemini via server-side API route.
 * The GEMINI_API_KEY never leaves the server.
 *
 * Safety guardrails (enforced in the system prompt):
 * - Educational guidance only; never invent live alerts or official instructions.
 * - Never claim to dispatch emergency services.
 * - Direct users in immediate danger to local emergency services.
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

export async function POST(req: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "The AI assistant is not configured yet. Add GEMINI_API_KEY to the environment (see README → Setup). Meanwhile, the Safety Guides section covers the same topics.",
      },
      { status: 503 }
    );
  }

  let body: { messages?: { role: string; content: string }[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const messages = (body.messages ?? []).filter((m) => m.content?.trim()).slice(-12);
  if (messages.length === 0) {
    return NextResponse.json({ error: "No message provided." }, { status: 400 });
  }

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash";
  const contents = messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents,
          generationConfig: { temperature: 0.4, maxOutputTokens: 1024 },
        }),
        signal: AbortSignal.timeout(30000),
      }
    );

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      // Server-side log only — never returned to the browser, never includes the key.
      console.error("Gemini API error", res.status, detail.slice(0, 300));

      if (res.status === 400 || res.status === 401 || res.status === 403) {
        return NextResponse.json(
          {
            error:
              "The Gemini API key was rejected. Check GEMINI_API_KEY on the server — create a new key in Google AI Studio if needed.",
            code: "invalid_key",
          },
          { status: 502 }
        );
      }
      if (res.status === 404) {
        return NextResponse.json(
          {
            error: `The configured model "${model}" is not available to this API key. Set GEMINI_MODEL to a model your key can use (for example gemini-3.8-flash).`,
            code: "model_not_found",
          },
          { status: 502 }
        );
      }
      if (res.status === 429) {
        return NextResponse.json(
          {
            error:
              "The AI service is rate limiting requests right now. Please wait a moment and try again.",
            code: "rate_limited",
          },
          { status: 429 }
        );
      }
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
        { error: `The AI service returned an error (HTTP ${res.status}).`, code: "upstream_error" },
        { status: 502 }
      );
    }

    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] }; finishReason?: string }[];
      promptFeedback?: { blockReason?: string };
      usageMetadata?: { totalTokenCount?: number };
    };

    const blockReason = data.promptFeedback?.blockReason;
    if (blockReason) {
      return NextResponse.json({
        reply:
          "I can't answer that request. I'm limited to general disaster-preparedness education. If you are in danger in India, call 112 and follow the instructions of your district administration.",
        code: "blocked",
      });
    }

    const candidate = data.candidates?.[0];
    const text = (candidate?.content?.parts ?? [])
      .map((part) => part.text ?? "")
      .join("")
      .trim();

    if (!text) {
      const reason = candidate?.finishReason;
      return NextResponse.json({
        reply:
          reason === "MAX_TOKENS"
            ? "That answer was cut short. Please ask a narrower question and I'll try again."
            : "The AI service returned an empty answer. Please rephrase your question or try again.",
        code: "empty_response",
      });
    }

    return NextResponse.json({ reply: text });
  } catch (err) {
    const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
    console.error("Gemini request failed", err instanceof Error ? err.name : "unknown");
    return NextResponse.json(
      {
        error: timedOut
          ? "The AI service took too long to respond. Please try again."
          : "Could not reach the AI service. Check the server's network access and try again.",
        code: timedOut ? "timeout" : "network_error",
      },
      { status: timedOut ? 504 : 502 }
    );
  }
}
