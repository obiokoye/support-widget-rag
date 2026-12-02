/**
 * POST /api/chat
 *
 * Body: { messages: [{ role: "user" | "assistant", content: string }, ...] }
 * Response: an NDJSON stream of WidgetEvents: the retrieved sources first,
 * then the answer's text deltas, then a "done" event with citation checks.
 */

import { answerQuestion } from "@/lib/answer";
import { getKnowledgeBase } from "@/lib/kb/load";
import { createClient } from "@/lib/llm/providers";
import { toNdjsonStream } from "@/lib/ndjson";
import { clientKey, RateLimiter } from "@/lib/rate-limit";
import { chatRequestSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const limiter = new RateLimiter(Number(process.env.RATE_LIMIT_PER_MINUTE) || 12);

export async function POST(request: Request): Promise<Response> {
  const { allowed, retryAfterSeconds } = limiter.attempt(clientKey(request));
  if (!allowed) {
    return Response.json(
      { error: "Too many questions. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
    );
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = chatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Invalid request", issues: parsed.error.issues.map((i) => i.message) },
      { status: 422 },
    );
  }

  let client;
  try {
    client = createClient();
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 500 });
  }

  const events = answerQuestion({
    client,
    kb: getKnowledgeBase(),
    history: parsed.data.messages,
    signal: request.signal,
  });
  return new Response(toNdjsonStream(events), {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
