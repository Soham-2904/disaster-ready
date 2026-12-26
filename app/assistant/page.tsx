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

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history.map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: "assistant", content: data.reply, at: new Date().toISOString() },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach the assistant.");
    } finally {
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
          {busy && (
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
