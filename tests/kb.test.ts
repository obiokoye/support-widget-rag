import { describe, expect, it } from "vitest";
import { BM25Index, stem, tokenize } from "@/lib/kb/bm25";
import { chunkMarkdown, slugify } from "@/lib/kb/chunk";
import { getKnowledgeBase } from "@/lib/kb/load";
import { testKb } from "./helpers";

describe("chunkMarkdown", () => {
  it("makes one chunk per ## section, keeping the doc title", () => {
    const chunks = chunkMarkdown("faq", "# Help\n\nIntro text.\n\n## Wi-Fi\nUse the code.\n\n## Printing\nIt costs ₦50.\n");
    expect(chunks.map((c) => c.id)).toEqual(["faq#help", "faq#wi-fi", "faq#printing"]);
    expect(chunks[1]).toMatchObject({ docTitle: "Help", section: "Wi-Fi", text: "Use the code." });
  });

  it("slugifies headings", () => {
    expect(slugify("24/7 access")).toBe("24-7-access");
  });
});

describe("BM25 search", () => {
  it("stems so different word forms match", () => {
    expect(stem("booking")).toBe(stem("book"));
    expect(stem("included")).toBe(stem("includes"));
    expect(tokenize("What's the Wi-Fi?")).toContain("wifi");
  });

  it("ranks the section that answers the question first", () => {
    const hits = testKb().index.search("how much is a day pass?");
    expect(hits[0]?.chunk.id).toBe("pricing#day-pass");
  });

  it("gives rare words more weight than common ones", () => {
    const index = new BM25Index(chunkMarkdown("d", "# D\n## A\nroom room parking\n## B\nroom\n## C\nroom"));
    expect(index.idf("parking")).toBeGreaterThan(index.idf("room"));
  });

  it("returns nothing for off-topic questions or stopwords only", () => {
    const { index } = testKb();
    expect(index.search("recommend a restaurant nearby")).toEqual([]);
    expect(index.search("what is the")).toEqual([]);
  });

  it("drops weak matches below minScore", () => {
    const { index } = testKb();
    expect(index.search("coffee", { minScore: 0 }).length).toBe(1);
    expect(index.search("coffee", { minScore: 50 })).toEqual([]);
  });

  it("loads and indexes the real /knowledge folder", () => {
    const kb = getKnowledgeBase();
    expect(kb.docs.length).toBe(5);
    expect(kb.index.search("student discount")[0]?.chunk.id).toBe("pricing#student-discount");
    expect(kb.index.search("lost my access card")[0]?.chunk.id).toBe("hours-and-access#lost-access-card");
  });
});
