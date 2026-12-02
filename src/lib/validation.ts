import { z } from "zod";

/**
 * Request body for POST /api/chat. Like a Laravel Form Request.
 * The widget is public, so limits are tight: short messages, short history.
 */
export const chatRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(1200),
      }),
    )
    .min(1)
    .max(20)
    .refine((messages) => messages.at(-1)?.role === "user", "The last message must be from the user")
    .refine((messages) => (messages.at(-1)?.content.length ?? 0) <= 500, "Questions can be up to 500 characters")
    .refine((messages) => (messages.at(-1)?.content.trim().length ?? 0) > 0, "Message can't be empty"),
});

export type ChatRequest = z.infer<typeof chatRequestSchema>;

/** Widget options passed from the embed script. Anything invalid falls back to defaults. */
export function widgetOptions(params: Record<string, string | string[] | undefined>) {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
  const color = first(params.color);
  return {
    title: first(params.title).slice(0, 40) || "Acme Cowork help",
    color: /^#[0-9a-f]{6}$/i.test(color) ? color : "#D9B45A",
    greeting:
      first(params.greeting).slice(0, 160) ||
      "Hi! I answer questions from our help docs, with sources. What can I help with?",
  };
}
