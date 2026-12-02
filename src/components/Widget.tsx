"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import type { SourceInfo, WidgetEvent } from "@/lib/answer";
import { readNdjson } from "@/lib/ndjson";
import { Answer } from "./Answer";

interface Message {
  role: "user" | "assistant";
  content: string;
  sources?: SourceInfo[];
  cited?: number[];
  handoff?: boolean;
  status?: "searching" | "streaming" | "done" | "error";
}

interface Props {
  title: string;
  color: string;
  greeting: string;
  demo: boolean;
  suggestions: string[];
  kbLabel: string;
  supportEmail: string;
}

export function Widget({ title, color, greeting, demo, suggestions, kbLabel, supportEmail }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [embedded, setEmbedded] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => setEmbedded(window.parent !== window), []);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const update = (patch: (m: Message) => Message) =>
    setMessages((all) => [...all.slice(0, -1), patch(all.at(-1)!)]);

  async function ask(question: string) {
    const text = question.trim();
    if (!text || busy) return;
    setInput("");
    setBusy(true);
    const history = [...messages, { role: "user" as const, content: text }];
    setMessages([...history, { role: "assistant", content: "", status: "searching" }]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.map(({ role, content }) => ({ role, content })) }),
      });
      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => ({}))) as { error?: string; issues?: string[] };
        throw new Error(body.issues?.[0] ?? body.error ?? `Request failed (${res.status})`);
      }
      for await (const event of readNdjson<WidgetEvent | { type: "error"; message: string }>(res.body)) {
        if (event.type === "sources") update((m) => ({ ...m, sources: event.sources, status: "streaming" }));
        else if (event.type === "text") update((m) => ({ ...m, content: m.content + event.delta }));
        else if (event.type === "done")
          update((m) => ({ ...m, cited: event.cited, handoff: event.handoff, status: "done" }));
        else if (event.type === "error") throw new Error(event.message);
      }
    } catch (err) {
      update((m) => ({ ...m, content: (err as Error).message, status: "error" }));
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    void ask(input);
  }

  const close = () => window.parent.postMessage({ type: "support-widget:close" }, "*");

  return (
    <div className="widget" style={{ "--accent": color } as CSSProperties}>
      <header className="w-head">
        <div className="w-avatar" aria-hidden>
          ?
        </div>
        <div className="w-title">
          <strong>{title}</strong>
          <span>
            <i className="dot" /> Answers from our help docs
          </span>
        </div>
        {demo && <span className="badge">Demo mode</span>}
        {embedded && (
          <button className="w-close" onClick={close} aria-label="Close chat">
            ×
          </button>
        )}
      </header>

      {demo && <div className="demo-note">Demo mode: scripted AI replies</div>}

      <div className="w-list" ref={listRef} aria-live="polite">
        <div className="msg assistant">
          <div className="bubble">{greeting}</div>
        </div>
        {messages.length === 0 && (
          <div className="suggestions">
            {suggestions.map((s) => (
              <button key={s} onClick={() => void ask(s)}>
                {s}
              </button>
            ))}
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`msg ${m.role}`}>
            {m.role === "user" ? (
              <div className="bubble">{m.content}</div>
            ) : (
              <Answer message={m} email={supportEmail} />
            )}
          </div>
        ))}
      </div>

      <form className="w-input" onSubmit={submit}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a question…"
          maxLength={500}
          aria-label="Your question"
          disabled={busy}
        />
        <button type="submit" disabled={busy || !input.trim()} aria-label="Send">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </form>
      <footer className="w-foot">{kbLabel} · BM25 retrieval</footer>
    </div>
  );
}
