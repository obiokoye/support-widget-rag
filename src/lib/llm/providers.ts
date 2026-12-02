/**
 * LLM provider configuration.
 *
 * Every provider below speaks the OpenAI Chat Completions API, so one
 * client library works for all of them. Switch with LLM_PROVIDER in .env.
 * With DEMO_MODE=true, or when the provider's key is empty, the scripted
 * demo client is used instead so the widget still works end to end.
 */

import OpenAI from "openai";
import { createDemoClient } from "./demo";
import type { LLMClient, LLMRequest } from "./types";

export interface Provider {
  name: string;
  baseURL?: string;
  keyEnv: string;
  defaultModel: string;
}

export const PROVIDERS: Record<string, Provider> = {
  // Free tier: https://aistudio.google.com/apikey
  gemini: {
    name: "gemini",
    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
    keyEnv: "GEMINI_API_KEY",
    defaultModel: "gemini-2.5-flash",
  },
  // Free tier: https://console.groq.com/keys
  groq: {
    name: "groq",
    baseURL: "https://api.groq.com/openai/v1",
    keyEnv: "GROQ_API_KEY",
    defaultModel: "llama-3.3-70b-versatile",
  },
  openai: { name: "openai", keyEnv: "OPENAI_API_KEY", defaultModel: "gpt-4o-mini" },
  // Anthropic's OpenAI SDK compatibility endpoint
  anthropic: {
    name: "anthropic",
    baseURL: "https://api.anthropic.com/v1/",
    keyEnv: "ANTHROPIC_API_KEY",
    defaultModel: "claude-haiku-4-5",
  },
};

type Env = Record<string, string | undefined>;

export type ResolvedConfig =
  | { mode: "live"; provider: Provider; model: string; apiKey: string }
  | { mode: "demo"; reason: string; model: string };

/** Decide which provider (or demo mode) to use, from environment variables. */
export function resolveConfig(env: Env = process.env): ResolvedConfig {
  const name = (env.LLM_PROVIDER || "gemini").toLowerCase();
  const provider = PROVIDERS[name];
  if (!provider) throw new Error(`Unknown LLM_PROVIDER '${name}'. Choose one of: ${Object.keys(PROVIDERS).join(", ")}`);

  if (env.DEMO_MODE?.toLowerCase() === "true") {
    return { mode: "demo", reason: "DEMO_MODE=true", model: "demo-script" };
  }
  const apiKey = env[provider.keyEnv]?.trim();
  if (!apiKey) return { mode: "demo", reason: `${provider.keyEnv} is not set`, model: "demo-script" };
  return { mode: "live", provider, model: env.LLM_MODEL || provider.defaultModel, apiKey };
}

export function isDemoMode(env: Env = process.env): boolean {
  try {
    return resolveConfig(env).mode === "demo";
  } catch {
    return false;
  }
}

let warned = false;

export function createClient(env: Env = process.env): LLMClient {
  const config = resolveConfig(env);
  if (config.mode === "demo") {
    if (!warned) {
      console.info(`Demo mode: scripted AI replies (${config.reason}).`);
      warned = true;
    }
    return createDemoClient();
  }
  const openai = new OpenAI({ apiKey: config.apiKey, baseURL: config.provider.baseURL });
  return new OpenAICompatibleClient(openai, config.model);
}

/** Adapts the OpenAI streaming API to our small LLMClient interface. */
export class OpenAICompatibleClient implements LLMClient {
  constructor(
    private readonly openai: Pick<OpenAI, "chat">,
    readonly model: string,
  ) {}

  async *stream({ messages, signal }: LLMRequest): AsyncIterable<string> {
    const stream = await this.openai.chat.completions.create(
      { model: this.model, messages, stream: true, temperature: 0.2 },
      { signal },
    );
    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content;
      if (delta) yield delta;
    }
  }
}
