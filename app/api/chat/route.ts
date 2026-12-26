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

  const model = process.env.GEMINI_MODEL || "gemini-1.5-flash";
  const contents = messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents,
          generationConfig: { temperature: 0.4, maxOutputTokens: 1024 },
        }),
      }
    );

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error("Gemini API error", res.status, detail.slice(0, 300));
      return NextResponse.json(
        { error: "The AI service returned an error. Please try again in a moment." },
        { status: 502 }
      );
    }

    const data = await res.json();
    const text =
      data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ??
      "I could not generate a response. Please try again.";

    return NextResponse.json({ reply: text });
  } catch (err) {
    console.error("Gemini request failed", err);
    return NextResponse.json(
      { error: "Could not reach the AI service. Check your connection and try again." },
      { status: 502 }
    );
  }
}
