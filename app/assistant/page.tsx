"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AlertTriangle, Bot, Loader2, RotateCcw, Send, User } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { Card, SectionTitle } from "@/components/ui";
import { cn } from "@/lib/cn";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  at: string;
}

const SUGGESTIONS = [
  "What should be in a 72-hour emergency kit?",
  "How do I prepare my family for a flood?",
  "What is the safest action during an earthquake?",
  "How do I make a family communication plan?",
  "How should I protect my home from wildfire?",
];

/**
 * Client-side cutoff. Deliberately longer than the route's upstream deadline
 * (GEMINI_TIMEOUT_MS, default 45s) so the server's structured error arrives
 * first and the user sees a real reason instead of a bare network failure.
 */
const CLIENT_TIMEOUT_MS = 90_000;

interface StreamEvent {
  delta?: string;
  reply?: string;
  error?: string;
  code?: string;
  done?: boolean;
}

const WELCOME: Message = {
  id: "welcome",
  role: "assistant",
  content:
    "Hello! I'm the DisasterReady preparedness assistant. I can help you understand disaster preparedness in India, organise checklists, and learn from our safety guides for floods, earthquakes, wildfires and storms.\n\nImportant: I provide general educational guidance only — I cannot provide live emergency alerts or dispatch services. If you are in immediate danger in India, call 112 and follow the current instructions of your district administration and local emergency authorities.",
  at: new Date().toISOString(),
};

export default function AssistantPage() {
  const [messages, setMessages] = useState<Message[]>([WELCOME]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [streamingStarted, setStreamingStarted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || busy) return;
    const userMsg: Message = {
      id: `u-${Date.now()}`,
      role: "user",
      content,
      at: new Date().toISOString(),
    };
    const history = [...messages, userMsg];
    setMessages(history);
    setInput("");
    setError(null);
    setBusy(true);
    setStreamingStarted(false);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

    // The assistant bubble is created on the first token, then extended in place,
    // so a streamed answer renders progressively without changing the layout.
    let assistantId: string | null = null;
    const append = (chunk: string) => {
      const id = assistantId ?? `a-${Date.now()}`;
      const isNew = assistantId === null;
      assistantId = id;
      if (isNew) {
        setStreamingStarted(true);
        setMessages((prev) => [
          ...prev,
          { id, role: "assistant", content: chunk, at: new Date().toISOString() },
        ]);
        return;
      }
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, content: m.content + chunk } : m)));
    };

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({
          messages: history.map((m) => ({ role: m.role, content: m.content })),
          stream: true,
        }),
        signal: controller.signal,
      });

      const contentType = res.headers.get("content-type") ?? "";

      // JSON response instead of a stream: an error, or a server that predates
      // streaming. The original { reply } / { error } contract still works.
      if (!contentType.includes("text/event-stream") || !res.body) {
        const data = (await res.json().catch(() => ({}))) as { error?: string; reply?: string };
        if (!res.ok) throw new Error(data.error || `The assistant returned an error (HTTP ${res.status}).`);
        if (!data.reply) throw new Error(data.error || "The assistant returned an unexpected response.");
        setMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, role: "assistant", content: data.reply as string, at: new Date().toISOString() },
        ]);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let sawContent = false;

      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let boundary = buffer.indexOf("\n\n");
        while (boundary !== -1) {
          const frame = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          boundary = buffer.indexOf("\n\n");

          for (const line of frame.split("\n")) {
            if (!line.startsWith("data:")) continue;
            const raw = line.slice(5).trim();
            if (!raw) continue;

            let event: StreamEvent;
            try {
              event = JSON.parse(raw) as StreamEvent;
            } catch {
              continue;
            }

            if (event.error) {
              await reader.cancel().catch(() => undefined);
              throw new Error(event.error);
            }
            if (typeof event.delta === "string" && event.delta) {
              sawContent = true;
              append(event.delta);
            } else if (typeof event.reply === "string" && event.reply) {
              sawContent = true;
              append(event.reply);
            }
          }
        }
      }

      if (!sawContent) throw new Error("The assistant returned an empty answer. Please try again.");
    } catch (err) {
      if (controller.signal.aborted) {
        setError(
          "The assistant took too long to respond. Please try again — the Safety Guides cover the same topics."
        );
      } else {
        setError(err instanceof Error ? err.message : "Could not reach the assistant.");
      }
    } finally {
      clearTimeout(timer);
      setStreamingStarted(false);
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void send(input);
  };

  const reset = () => {
    setMessages([WELCOME]);
    setError(null);
  };

  return (
    <DashboardShell>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionTitle
          title="AI Emergency Preparedness Assistant"
          subtitle="Educational guidance powered by Gemini. Not a substitute for official emergency instructions."
        />
        <button
          type="button"
          onClick={reset}
          className="mb-6 inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2 text-sm font-medium text-ink transition hover:bg-surface2"
        >
          <RotateCcw size={15} aria-hidden /> Reset conversation
        </button>
      </div>

      <Card className="flex h-[calc(100vh-260px)] min-h-[480px] flex-col overflow-hidden">
        <div className="flex-1 space-y-4 overflow-y-auto p-5" aria-live="polite">
          {messages.map((m) => (
            <div key={m.id} className={cn("flex gap-3", m.role === "user" && "flex-row-reverse")}>
              <span
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                  m.role === "assistant"
                    ? "bg-gradient-to-br from-brand-teal to-brand-blue text-white"
                    : "bg-surface2 text-muted"
                )}
                aria-hidden
              >
                {m.role === "assistant" ? <Bot size={17} /> : <User size={17} />}
              </span>
              <div className={cn("max-w-[80%] sm:max-w-[70%]", m.role === "user" && "text-right")}>
                <div
                  className={cn(
                    "whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed",
                    m.role === "assistant"
                      ? "rounded-tl-md border border-line bg-surface2 text-ink"
                      : "rounded-tr-md bg-gradient-to-r from-brand-teal to-brand-blue text-white"
                  )}
                >
                  {m.content}
                </div>
                <p className="mt-1 text-[11px] text-muted">
                  {new Date(m.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
            </div>
          ))}
          {busy && !streamingStarted && (
            <div className="flex items-center gap-3 text-sm text-muted">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-brand-teal to-brand-blue text-white">
                <Loader2 size={17} className="animate-spin" aria-hidden />
              </span>
              Thinking…
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {messages.length <= 1 && (
          <div className="flex flex-wrap gap-2 border-t border-line px-5 py-3">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void send(s)}
                className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-[13px] text-muted transition hover:border-accent hover:text-accent"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div role="alert" className="mx-5 mb-3 flex items-start gap-2 rounded-xl border border-brand-red/40 bg-[var(--danger-soft)] p-3 text-[13px] text-ink">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-brand-red" aria-hidden />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={onSubmit} className="flex gap-2 border-t border-line p-4">
          <label htmlFor="chat-input" className="sr-only">Ask about preparedness</label>
          <input
            id="chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about preparedness, kits, safety…"
            className="flex-1 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
            disabled={busy}
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-teal to-brand-blue px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send size={15} aria-hidden /> Send
          </button>
        </form>
      </Card>

      <p className="mt-4 text-[13px] italic text-muted">
        The assistant provides general educational guidance only. It cannot provide live alerts,
        dispatch emergency services, or replace official instructions from local authorities.
      </p>
    </DashboardShell>
  );
}
