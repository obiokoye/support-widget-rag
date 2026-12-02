/** A message in the model's conversation (OpenAI Chat Completions format). */
export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LLMRequest {
  messages: ChatMessage[];
  signal?: AbortSignal;
}

/** Anything that can stream a reply as text deltas: a real provider or a fake. */
export interface LLMClient {
  readonly model: string;
  stream(request: LLMRequest): AsyncIterable<string>;
}
