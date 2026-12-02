# 💬 Support Widget RAG

> **Day 23 of [30 Days of AI Agents](https://github.com/obiokoye)**: an embeddable FAQ chatbot that any website can add with one `<script>` tag. It answers from your help docs, cites the exact section it used, and hands off to a human instead of guessing.

![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![Tests](https://github.com/obiokoye/support-widget-rag/actions/workflows/tests.yml/badge.svg)
![License](https://img.shields.io/badge/license-MIT-green)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fobiokoye%2Fsupport-widget-rag&env=GEMINI_API_KEY&envDescription=Optional.%20Leave%20empty%20to%20run%20in%20demo%20mode.)

![The widget open on a demo site: a follow-up question about cancelling a room booking, answered with a citation to the help-doc section](docs/screenshot.png)

```html
<script src="https://YOUR-APP.vercel.app/widget.js"
        data-title="Acme Cowork help" data-color="#D9B45A" defer></script>
```

## What it shows

- **RAG (retrieval-augmented generation)**: each question first searches the help docs, then the model answers using only the sections it was given.
- **BM25 retrieval, no vector database**: Markdown docs are split into sections and ranked with BM25, the same scoring that Elasticsearch uses. It's free, fast, and needs no embeddings API.
- **Citations you can check**: the model must cite `[n]` after each fact. The server checks every citation against the real sources and flags made-up numbers. The UI shows the cited section and its text.
- **"I don't know" beats a wrong answer**: if no section scores high enough, the widget skips the model entirely and offers *Email a person*.
- **Conversational retrieval**: short follow-ups like *"What if I need to cancel?"* are searched together with the previous question, so they find *Cancelling a booking* rather than *Cancelling a membership*. The new question must still match the docs on its own, so an off-topic follow-up can't borrow its way into an answer.
- **Embeddable and isolated**: `widget.js` adds a launcher bubble and opens the chat in an iframe, so the host site's CSS can't break it. It only accepts `postMessage` events from its own origin.
- **Public-endpoint safety**: per-visitor rate limiting, Zod validation with tight length limits, prompt-injection rules in the system prompt, and `frame-ancestors` to control which sites may embed it.
- **Swappable providers + demo mode**: Gemini, Groq, OpenAI or Anthropic via one `.env` value. With no key, it runs on scripted replies over real retrieval.
- **Tests without API keys**: 34 Vitest tests cover chunking, BM25, citations, the pipeline, the API route and the embed script (in jsdom).

## How it works

```text
question ──► search query ──► BM25 top 3 sections ──► score too low? ──► "Email a person"
                (+ previous question                        │
                 for short follow-ups)                      ▼
                                       system prompt: rules + [1] [2] [3] sources
                                                            │
                                                            ▼
                          streamed answer with [n] citations ──► citation check ──► widget
```

The API route streams NDJSON events: `sources` (what retrieval found), `text` deltas, then `done` with `cited`, `invalid`, `grounded` and `handoff`.

## Quick start

Needs Node.js 20 or newer.

```bash
git clone https://github.com/obiokoye/support-widget-rag.git
cd support-widget-rag
npm install
cp .env.example .env    # add a free Gemini key from https://aistudio.google.com/apikey
npm run dev
```

Open http://localhost:3000, click the gold bubble in the bottom-right corner, then pick a sample question.

### Windows

```bat
git clone https://github.com/obiokoye/support-widget-rag.git
cd support-widget-rag
npm install
copy .env.example .env
notepad .env
npm run dev
```

In Notepad, paste your key after `GEMINI_API_KEY=` (or set `DEMO_MODE=true`), save, then open http://localhost:3000.

## Demo mode

Set `DEMO_MODE=true`, or just leave the provider's key empty. The widget shows a **Demo mode** badge and the line *"Demo mode: scripted AI replies"*, and the server logs the same message.

Demo mode swaps the model for the same `FakeLLM` the tests use. Retrieval is still real. The scripted "model" reads the sections BM25 actually returned and cites them by their real numbers. Try:

- *How much is a day pass, and what's included?*
- *How do I book a meeting room?* then *What if I need to cancel?*
- *Is there a student discount?*
- *Can you recommend a restaurant nearby?* (no match, so it hands off)

## Providers

| `LLM_PROVIDER` | Key variable        | Default model             | Free tier |
|----------------|---------------------|---------------------------|-----------|
| `gemini`       | `GEMINI_API_KEY`    | `gemini-2.5-flash`        | ✅ |
| `groq`         | `GROQ_API_KEY`      | `llama-3.3-70b-versatile` | ✅ |
| `openai`       | `OPENAI_API_KEY`    | `gpt-4o-mini`             | ❌ |
| `anthropic`    | `ANTHROPIC_API_KEY` | `claude-haiku-4-5`        | ❌ |

Override the model with `LLM_MODEL=...`. Other settings in `.env.example`: `BUSINESS_NAME`, `SUPPORT_EMAIL`, `RATE_LIMIT_PER_MINUTE` (default 12) and `WIDGET_ALLOWED_ORIGINS`.

## Use your own help docs

Replace the files in `knowledge/` with your own Markdown. Each file needs a `# Title`, and each `## Heading` becomes one searchable section. Restart the server. The sample docs describe **Acme Cowork, a fictional coworking space**.

## Deploy on Vercel

Click **Deploy with Vercel** above. No config is needed: leave `GEMINI_API_KEY` empty for a public demo in demo mode, or add a key for real answers. Then embed it on any site with the script tag, swapping in your `*.vercel.app` URL.

## Project structure

```text
knowledge/               # help docs (Markdown), one section per "## " heading
public/widget.js         # the embed script: launcher bubble + lazy iframe
src/
  app/
    page.tsx             # demo host site that embeds the widget
    embed/page.tsx       # the chat UI inside the iframe
    api/chat/route.ts    # POST /api/chat → NDJSON stream (rate limit, validation)
  components/            # Widget (chat) and Answer (citations + sources)
  lib/
    kb/chunk.ts          # Markdown → section chunks
    kb/bm25.ts           # tokenizer, stemmer, BM25 index and search
    kb/load.ts           # reads /knowledge and caches the index
    answer.ts            # the RAG pipeline (retrieve → hand off or generate → check)
    prompt.ts            # system prompt, sources block, follow-up search query
    citations.ts         # [n] parsing and validation
    rate-limit.ts        # fixed-window limiter per IP
    llm/                 # providers, OpenAI-compatible client, FakeLLM, demo scripts
tests/                   # Vitest, no network or API key needed
```

## How to extend

- **Hybrid search**: add embeddings (see Day 17's `memory-agent`) and merge vector and BM25 rankings with reciprocal rank fusion.
- **Feedback buttons**: add 👍/👎 under each answer and log the question, sources and rating so you can see which docs are missing.
- **Shared rate limit**: swap the in-memory `RateLimiter` for Redis (e.g. Upstash) so limits hold across serverless instances.

## Run tests

```bash
npm test            # 34 tests, offline
npm run typecheck
npm run build
```

New to TypeScript or RAG? See **[LEARN.md](LEARN.md)**, which walks through this codebase in Laravel terms.

---

MIT © Nicholas Okoye
