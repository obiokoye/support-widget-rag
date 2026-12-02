/**
 * A fake LLM client. No network, no API key.
 *
 * Tests give it a queue of scripted replies (or a function that writes
 * one from the messages). Demo mode uses the same class with a function
 * that reads the retrieved sources. It streams word-sized deltas, with an
 * optional delay so the typing effect is visible in the browser.
 */

import type { ChatMessage, LLMClient, LLMRequest } from "./types";

export type Responder = (messages: ChatMessage[]) => string;

export class FakeLLM implements LLMClient {
  readonly model: string;
  readonly requests: LLMRequest[] = [];
  private readonly queue: string[] = [];
  private readonly responder?: Responder;
  private readonly delayMs: number;

  constructor(replies: string[] | Responder, { model = "fake-model", delayMs = 0 } = {}) {
    this.model = model;
    this.delayMs = delayMs;
    if (typeof replies === "function") this.responder = replies;
    else this.queue.push(...replies);
  }

  async *stream(request: LLMRequest): AsyncIterable<string> {
    this.requests.push({ ...request, messages: [...request.messages] });
    const reply = this.responder ? this.responder(request.messages) : this.queue.shift();
    if (reply === undefined) throw new Error("FakeLLM ran out of scripted replies");

    for (const delta of words(reply)) {
      if (request.signal?.aborted) return;
      if (this.delayMs > 0) await new Promise((r) => setTimeout(r, this.delayMs));
      yield delta;
    }
  }
}

/** Split text into word-sized deltas, like a real token stream. */
export function words(text: string): string[] {
  return text.match(/\S+\s*|\s+/g) ?? [];
}
