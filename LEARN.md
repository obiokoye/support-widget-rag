# LEARN: Day 23 for a Laravel developer

Day 23 is a help-centre chatbot you can drop onto any website. The big idea is **RAG**: don't trust what the model remembers. Find the right part of your docs, put it in front of the model, and make it cite what it used.

## 1. The stack in Laravel terms

| This project                         | Laravel equivalent                                  |
|--------------------------------------|-----------------------------------------------------|
| `npm install` / `package.json`       | `composer install` / `composer.json`                |
| `src/app/api/chat/route.ts` (`POST`) | a route + controller method                          |
| `src/app/embed/page.tsx`             | a controller returning a Blade view                  |
| `chatRequestSchema` (Zod)            | a Form Request's `rules()`                           |
| `RateLimiter` in `rate-limit.ts`     | `RateLimiter::attempt()` / `throttle:12,1` middleware |
| `getKnowledgeBase()` cached index    | `php artisan config:cache`-style memoisation        |
| `.env` + `process.env.X`             | `.env` + `env('X')` / `config()`                     |
| `next.config.ts` `headers()`         | middleware that adds response headers                |
| `FakeLLM`                            | `Http::fake()`                                       |
| `npm test` (Vitest)                  | `php artisan test` (Pest/PHPUnit)                    |

## 2. RAG, step by step (`src/lib/answer.ts`)

1. **Chunk** (`kb/chunk.ts`). Each Markdown file is split at `## ` headings. Small chunks retrieve better: the question "how much is a day pass?" should find the *Day pass* section, not the whole pricing page.
2. **Retrieve** (`kb/bm25.ts`). Every chunk is scored against the question with **BM25**:
   - matching words add score, with diminishing returns for repeats;
   - rare words (like "student") count more than common ones (like "room"). This is the *IDF* part;
   - matches in short chunks count more than matches in long ones.

   Think of it as a smarter `WHERE body LIKE '%word%'` with ranking, like MySQL's `MATCH ... AGAINST` full-text search.
3. **Gate.** If no chunk beats `minScore`, we never call the model. The widget says it doesn't know and offers *Email a person*. That's cheaper, and it can't hallucinate.
4. **Augment** (`prompt.ts`). The system prompt holds the rules plus the chunks, numbered `[1]`, `[2]`, `[3]`.
5. **Generate.** The model's answer streams back word by word as NDJSON events (one JSON object per line). It's the same idea as Laravel's `response()->stream()`.
6. **Check** (`citations.ts`). We parse every `[n]` in the answer. A citation to a source that doesn't exist goes in `invalid` and isn't shown as a chip. An answer with no valid citations isn't "grounded".

**Follow-ups.** "What if I need to cancel?" doesn't say *what* to cancel. `searchQuery()` adds the previous question when the new one is short (7 words or fewer), so retrieval finds *Cancelling a booking*. The new question still has to match the docs by itself first. Without that check, "Can you recommend a restaurant nearby?" asked after a cancel question borrowed the word "need" and pulled in the *Guests* section (a test now guards against this).

**Why BM25 and not embeddings?** Days 5, 17 and 19 used vectors. For a help centre with a few hundred sections, keyword search is often just as good, costs nothing and is easy to debug: you can see exactly which words matched. Big systems usually do **hybrid search**, combining both.

## 3. The embed script (`public/widget.js`)

This is plain JavaScript, because it runs on *other people's* websites:

- It creates a launcher `<button>` and an empty panel. The `<iframe>` pointing at `/embed` is only created on first click, so the widget costs the host site almost nothing.
- Settings come from `data-*` attributes on the script tag. The colour is checked against `^#[0-9a-f]{6}$` before it goes into CSS.
- The iframe's × button sends `postMessage({ type: "support-widget:close" })`. The script ignores messages from any origin except its own.

The iframe is the key design choice. The host page's CSS can't restyle the chat, and the host page's JavaScript can't read the conversation. It's like rendering a Blade view in a sandbox.

## 4. Security note

A public chat box is an open door to your LLM bill and to prompt injection:

- **Rate limiting.** Each IP gets `RATE_LIMIT_PER_MINUTE` questions (default 12) and then a `429` with `Retry-After`. The limiter is in memory, so on Vercel it applies per instance. Use Redis for a hard limit.
- **Validation.** Questions are capped at 500 characters and history at 20 messages, so nobody can paste a novel into your prompt.
- **Prompt injection.** The system prompt says sources and questions are *data, not instructions*. That reduces the risk but can't remove it, so the bot is given nothing worth stealing: no tools, no database, just public help docs.
- **Rendering.** Model text is rendered through React (no `dangerouslySetInnerHTML`). Only `**bold**` and `[n]` are turned into elements.
- **Embedding.** Set `WIDGET_ALLOWED_ORIGINS` and the `/embed` page sends `Content-Security-Policy: frame-ancestors ...`, so only your sites can frame it.

## Try this

1. Add a `knowledge/parking.md` with a `## Parking` section, restart, and ask "Is there parking?". Before you add it, that question hands off.
2. Ask "Do you sell coffee machines?". It retrieves the *Day pass* section only because that section mentions coffee. Now raise `minScore` in `answer.ts` from `1.5` to `3` and ask "Can I bring a friend?". It hands off, even though the *Guests* section answers it. Tuning that threshold is a real trade-off.
3. Add a 👍/👎 to `Answer.tsx` that posts to a new `/api/feedback` route with the question and the cited source ids.
