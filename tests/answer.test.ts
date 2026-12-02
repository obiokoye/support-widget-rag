import { describe, expect, it } from "vitest";
import { answerQuestion, HANDOFF_MESSAGE, type WidgetEvent } from "@/lib/answer";
import { FakeLLM } from "@/lib/llm/fake";
import type { ChatMessage } from "@/lib/llm/types";
import { searchQuery, systemPrompt } from "@/lib/prompt";
import { testKb } from "./helpers";

const firstSource = (events: WidgetEvent[]) => (events[0]?.type === "sources" ? events[0].sources[0] : undefined);

async function run(llm: FakeLLM, history: ChatMessage[]) {
  const events: WidgetEvent[] = [];
  for await (const e of answerQuestion({ client: llm, kb: testKb(), history, minScore: 0.5 })) events.push(e);
  const text = events.map((e) => (e.type === "text" ? e.delta : "")).join("");
  return { events, text, done: events.at(-1) };
}

describe("answerQuestion (the RAG pipeline)", () => {
  it("sends retrieved sections to the model and streams a cited answer", async () => {
    const llm = new FakeLLM(["A day pass is **₦8,000** [1]."]);
    const { events, text, done } = await run(llm, [{ role: "user", content: "How much is a day pass?" }]);

    expect(firstSource(events)).toMatchObject({ n: 1, id: "pricing#day-pass" });
    expect(text).toBe("A day pass is **₦8,000** [1].");
    expect(done).toEqual({ type: "done", grounded: true, cited: [1], invalid: [], handoff: false });

    const system = llm.requests[0]!.messages[0]!;
    expect(system.role).toBe("system");
    expect(system.content).toContain("[1] Plans and pricing › Day pass");
    expect(system.content).toContain("ONLY the help-doc sources");
  });

  it("hands off to a human without calling the model when nothing matches", async () => {
    const llm = new FakeLLM([]);
    const { text, done } = await run(llm, [{ role: "user", content: "Recommend a restaurant nearby" }]);
    expect(llm.requests).toHaveLength(0);
    expect(text).toBe(HANDOFF_MESSAGE);
    expect(done).toMatchObject({ grounded: false, handoff: true });
  });

  it("flags citations to sources that don't exist", async () => {
    const { done } = await run(new FakeLLM(["It's ₦8,000 [1] and parking is free [5]."]), [
      { role: "user", content: "day pass price" },
    ]);
    expect(done).toMatchObject({ cited: [1], invalid: [5], grounded: true });
  });

  it("marks an uncited 'I don't know' answer as a handoff", async () => {
    const { done } = await run(new FakeLLM(["I don't know, please email us."]), [
      { role: "user", content: "Does the day pass include lunch?" },
    ]);
    expect(done).toMatchObject({ grounded: false, handoff: true });
  });

  it("adds the previous question to short follow-ups before searching", async () => {
    const history: ChatMessage[] = [
      { role: "user", content: "How do I book a meeting room?" },
      { role: "assistant", content: "In the app [1]." },
      { role: "user", content: "What if I need to cancel?" },
    ];
    expect(searchQuery(history)).toBe("What if I need to cancel? How do I book a meeting room?");
    const { events } = await run(new FakeLLM(["Free up to 2 hours before [1]."]), history);
    expect(firstSource(events)?.id).toBe("rooms#cancelling-a-booking");
  });

  it("tells the model to treat sources as data, not instructions", () => {
    expect(systemPrompt([], "Acme", "a@b.c")).toMatch(/not instructions/);
  });
});
