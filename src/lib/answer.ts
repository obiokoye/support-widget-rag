/**
 * The RAG pipeline for one customer question:
 *
 *   1. Check the new question matches the help docs on its own.
 *   2. Retrieve the best sections with BM25 (adding the previous question
 *      to short follow-ups, so "what if I need to cancel?" keeps its context).
 *   3. Nothing relevant? Hand off to a human. No model call, so no made-up answer.
 *   4. Otherwise stream the model's answer, grounded in those sections.
 *   5. Check the citations and report which sources the answer used.
 *
 * It's an async generator: the API route forwards each event to the
 * browser as soon as it's yielded.
 */

import { checkCitations } from "./citations";
import type { KnowledgeBase } from "./kb/load";
import type { ChatMessage, LLMClient } from "./llm/types";
import { buildMessages, searchQuery, SUPPORT_EMAIL, toSources, type Source } from "./prompt";

/** What the browser gets for each retrieved section (no full text). */
export type SourceInfo = Omit<Source, "text"> & { snippet: string };

export type WidgetEvent =
  | { type: "sources"; query: string; sources: SourceInfo[] }
  | { type: "text"; delta: string }
  | { type: "done"; grounded: boolean; cited: number[]; invalid: number[]; handoff: boolean };

export interface AnswerOptions {
  client: LLMClient;
  kb: KnowledgeBase;
  history: ChatMessage[];
  signal?: AbortSignal;
  /** How many sections to give the model. */
  topK?: number;
  /** BM25 score below which a section counts as "not relevant". */
  minScore?: number;
}

export const HANDOFF_MESSAGE =
  `I couldn't find that in our help docs, so I don't want to guess. ` +
  `Please email **${SUPPORT_EMAIL}** and a person from the team will get back to you.`;

export async function* answerQuestion({
  client,
  kb,
  history,
  signal,
  topK = 3,
  minScore = 1.5,
}: AnswerOptions): AsyncGenerator<WidgetEvent> {
  // The latest question must match the docs on its own. The previous
  // question only helps rank results for short follow-ups; it must never
  // be the reason an off-topic question gets an answer.
  const question = history.findLast((m) => m.role === "user")?.content ?? "";
  const onTopic = kb.index.search(question, { k: 1, minScore }).length > 0;
  const query = searchQuery(history);
  const sources = onTopic ? toSources(kb.index.search(query, { k: topK, minScore })) : [];

  yield {
    type: "sources",
    query,
    sources: sources.map(({ text, ...s }) => ({ ...s, snippet: snippet(text) })),
  };

  if (sources.length === 0) {
    yield { type: "text", delta: HANDOFF_MESSAGE };
    yield { type: "done", grounded: false, cited: [], invalid: [], handoff: true };
    return;
  }

  let answer = "";
  for await (const delta of client.stream({ messages: buildMessages(history, sources), signal })) {
    answer += delta;
    yield { type: "text", delta };
  }

  const { cited, invalid } = checkCitations(answer, sources.length);
  const saysUnknown = /don't know|do not know|couldn't find|not sure/i.test(answer);
  yield { type: "done", grounded: cited.length > 0, cited, invalid, handoff: saysUnknown && cited.length === 0 };
}

function snippet(text: string, max = 160): string {
  return text.length <= max ? text : `${text.slice(0, max).replace(/\s+\S*$/, "")}…`;
}
