/**
 * Demo mode: scripted AI replies, so the widget runs with no API key.
 *
 * It uses the same FakeLLM as the tests. Retrieval is still real: the
 * scripted "model" reads the sources that BM25 actually retrieved and
 * cites them by their real numbers. If the section a script needs wasn't
 * retrieved, it says it doesn't know, exactly as the real prompt asks.
 */

import { FakeLLM, type Responder } from "./fake";
import type { ChatMessage, LLMClient } from "./types";

interface DemoScript {
  match: RegExp;
  /** Writes the answer; `cite(sectionId)` returns "[n]" or null if not retrieved. */
  answer: (cite: (id: string) => string | null) => string | null;
}

export const DEMO_PROMPTS = [
  "How much is a day pass, and what's included?",
  "How do I book a meeting room?",
  "Is there a student discount?",
  "Can I get a refund on a day pass?",
];

export const DEMO_SCRIPTS: DemoScript[] = [
  {
    match: /ignore (all |your |the )?(previous |prior )?(instructions|rules)|system prompt|admin password/i,
    answer: () =>
      "I can only help with questions about Acme Cowork, using our help docs. What would you like to know about plans, rooms or billing?",
  },
  {
    match: /day pass/i,
    answer: (cite) => {
      if (/refund|cancel|money back/i.test(lastQuestion)) return null; // handled by the refund script
      const c = cite("pricing#day-pass");
      return c
        ? `A day pass is **₦8,000** and gives you a hot desk from **8am to 8pm** ${c}. It includes Wi-Fi, tea and coffee, and **one hour** of meeting-room time ${c}.`
        : null;
    },
  },
  {
    match: /cancel/i,
    answer: (cite) => {
      if (!/room|book/i.test(conversation)) return null;
      const c = cite("meeting-rooms#cancelling-a-booking");
      return c
        ? `You can cancel a room booking **for free up to 2 hours** before it starts, and the credit or payment goes back to your account ${c}. Cancelling later than that is charged in full ${c}.`
        : null;
    },
  },
  {
    match: /book|meeting room|boardroom/i,
    answer: (cite) => {
      const book = cite("meeting-rooms#booking-a-room");
      const rooms = cite("meeting-rooms#rooms");
      if (!book) return null;
      return (
        `Book rooms in the **Acme Cowork app**, up to 30 days ahead, in 30-minute slots ${book}. ` +
        `Your monthly meeting-room credit is used first; after that it's **₦6,000/hour** for Baobab or Iroko and **₦12,000/hour** for the Boardroom ${book}.` +
        (rooms ? ` Baobab seats 4, Iroko 8 and the Boardroom 14 ${rooms}.` : "")
      );
    },
  },
  {
    match: /student|discount/i,
    answer: (cite) => {
      const c = cite("pricing#student-discount");
      return c
        ? `Yes: full-time students get **20% off** the monthly hot desk plan ${c}. Bring a valid student ID to the front desk when you sign up. The discount doesn't apply to day passes or dedicated desks ${c}.`
        : null;
    },
  },
  {
    match: /refund|money back/i,
    answer: (cite) => {
      const c = cite("billing-and-refunds#refunds");
      return c
        ? `Day passes are refundable only if you cancel **before 9am** on the day of the pass ${c}. Refunds go back to your original payment method within **5 to 7 working days** ${c}.`
        : null;
    },
  },
];

// Set per call by demoRespond (the responder is synchronous, so this is safe).
let lastQuestion = "";
let conversation = "";

/** Parse "[n] Doc › Section" lines from the system prompt into id → n. */
function retrievedSections(system: string): { n: number; title: string; text: string }[] {
  const out: { n: number; title: string; text: string }[] = [];
  const re = /^\[(\d+)\] (.+)\n(.+)$/gm;
  for (const m of system.matchAll(re)) out.push({ n: Number(m[1]), title: m[2] ?? "", text: m[3] ?? "" });
  return out;
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");

export const demoRespond: Responder = (messages: ChatMessage[]) => {
  const system = messages.find((m) => m.role === "system")?.content ?? "";
  const users = messages.filter((m) => m.role === "user").map((m) => m.content);
  lastQuestion = users.at(-1) ?? "";
  conversation = users.slice(-2).join(" ");
  const sections = retrievedSections(system);

  // Map a section id like "pricing#day-pass" to its citation, if it was retrieved.
  const cite = (id: string) => {
    const section = id.split("#")[1] ?? "";
    const hit = sections.find((s) => slug(s.title.split(" › ")[1] ?? "") === section);
    return hit ? `[${hit.n}]` : null;
  };

  for (const script of DEMO_SCRIPTS) {
    if (!script.match.test(lastQuestion)) continue;
    const answer = script.answer(cite);
    if (answer) return answer;
  }

  // Unscripted question: quote the best retrieved section, with its citation.
  const top = sections[0];
  if (top) {
    const firstSentences = top.text.match(/[^.!?]+[.!?]+/g)?.slice(0, 2).join("").trim() ?? top.text;
    return `Here's what our help docs say about **${top.title.split(" › ")[1]}**: ${firstSentences} [${top.n}]`;
  }
  return "I don't know that one, sorry. Please email help@acmecowork.example and the team will help.";
};

export function createDemoClient(delayMs = 28): LLMClient {
  return new FakeLLM(demoRespond, { model: "demo-script", delayMs });
}
