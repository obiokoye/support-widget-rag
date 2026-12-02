import { describe, expect, it, vi } from "vitest";
import { OpenAICompatibleClient, resolveConfig } from "@/lib/llm/providers";
import { RateLimiter } from "@/lib/rate-limit";
import { widgetOptions } from "@/lib/validation";

describe("resolveConfig", () => {
  it("defaults to Gemini when a key is set", () => {
    const c = resolveConfig({ GEMINI_API_KEY: "k" });
    expect(c).toMatchObject({ mode: "live", model: "gemini-2.5-flash", provider: { name: "gemini" } });
  });

  it("switches provider and model from env", () => {
    const c = resolveConfig({ LLM_PROVIDER: "groq", GROQ_API_KEY: "k", LLM_MODEL: "m" });
    expect(c).toMatchObject({ mode: "live", model: "m", provider: { name: "groq" } });
  });

  it("falls back to demo mode with no key, or when asked", () => {
    expect(resolveConfig({})).toMatchObject({ mode: "demo", reason: "GEMINI_API_KEY is not set" });
    expect(resolveConfig({ GEMINI_API_KEY: "k", DEMO_MODE: "true" })).toMatchObject({ mode: "demo" });
  });

  it("rejects unknown providers", () => {
    expect(() => resolveConfig({ LLM_PROVIDER: "nope" })).toThrow(/Unknown LLM_PROVIDER/);
  });
});

describe("OpenAICompatibleClient", () => {
  it("yields text deltas from the streaming API", async () => {
    const create = vi.fn(async () =>
      (async function* () {
        yield { choices: [{ delta: { content: "Hello " } }] };
        yield { choices: [{ delta: {} }] };
        yield { choices: [{ delta: { content: "[1]" } }] };
      })(),
    );
    const client = new OpenAICompatibleClient({ chat: { completions: { create } } } as never, "m");
    let out = "";
    for await (const d of client.stream({ messages: [{ role: "user", content: "hi" }] })) out += d;
    expect(out).toBe("Hello [1]");
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ model: "m", stream: true }), expect.anything());
  });
});

describe("RateLimiter", () => {
  it("allows `limit` hits per window, then resets", () => {
    let now = 0;
    const limiter = new RateLimiter(2, 60_000, () => now);
    expect(limiter.attempt("a").allowed).toBe(true);
    expect(limiter.attempt("a").allowed).toBe(true);
    expect(limiter.attempt("a")).toEqual({ allowed: false, retryAfterSeconds: 60 });
    now = 60_001;
    expect(limiter.attempt("a").allowed).toBe(true);
  });
});

describe("widgetOptions", () => {
  it("accepts valid options and ignores unsafe ones", () => {
    expect(widgetOptions({ title: "Help", color: "#112233" })).toMatchObject({ title: "Help", color: "#112233" });
    expect(widgetOptions({ color: "red;background:url(x)" }).color).toBe("#D9B45A");
  });
});
