/**
 * BM25 keyword search: the "R" in RAG, with no vector database.
 *
 * BM25 is the ranking function behind Elasticsearch, OpenSearch and
 * Postgres-style full-text search. It scores a chunk higher when:
 *   - it contains the query's words (more often = better, with diminishing returns),
 *   - those words are rare across the knowledge base (IDF), and
 *   - the chunk is short (a match in a short section counts for more).
 *
 * For a help centre with a few hundred sections this is fast, free, needs
 * no embeddings API key, and is easy to explain and debug.
 */

import type { Chunk } from "./chunk";

const STOPWORDS = new Set(
  (
    "a an the and or but if of to in on at by for with from as is am are was were be been being " +
    "i me my you your we our us it its this that these those do does did doing what which who whom " +
    "how when where why can could should would will shall may might must just so very really about " +
    "please tell there here have has had get got any some all no not than then too also into up out " +
    "if there's i'm it's don't"
  ).split(" "),
);

/** Tiny suffix stripper so "booking", "booked" and "books" all match "book". */
export function stem(word: string): string {
  let w = word;
  if (w.length > 5 && w.endsWith("ing")) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith("ies")) w = w.slice(0, -3) + "y";
  else if (w.length > 4 && w.endsWith("ed")) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) w = w.slice(0, -1);
  // "include", "included" and "includes" all become "includ".
  if (w.length > 4 && w.endsWith("e")) w = w.slice(0, -1);
  return w;
}

export function tokenize(text: string): string[] {
  return (text.toLowerCase().replace(/wi-?fi/g, "wifi").match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((w) => !STOPWORDS.has(w))
    .map(stem);
}

export interface SearchHit {
  chunk: Chunk;
  score: number;
}

export interface BM25Options {
  k1?: number;
  b?: number;
}

export class BM25Index {
  private readonly docs: { chunk: Chunk; tf: Map<string, number>; length: number }[];
  private readonly df = new Map<string, number>();
  private readonly avgLength: number;
  private readonly k1: number;
  private readonly b: number;

  constructor(
    readonly chunks: Chunk[],
    { k1 = 1.2, b = 0.75 }: BM25Options = {},
  ) {
    this.k1 = k1;
    this.b = b;
    this.docs = chunks.map((chunk) => {
      // The section heading is a strong signal, so it is counted three times.
      const heading = `${chunk.section} `.repeat(3);
      const tokens = tokenize(`${heading}${chunk.docTitle} ${chunk.text}`);
      const tf = new Map<string, number>();
      for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
      for (const t of tf.keys()) this.df.set(t, (this.df.get(t) ?? 0) + 1);
      return { chunk, tf, length: tokens.length };
    });
    const total = this.docs.reduce((sum, d) => sum + d.length, 0);
    this.avgLength = this.docs.length ? total / this.docs.length : 0;
  }

  /** Inverse document frequency: rare words matter more. Always positive. */
  idf(term: string): number {
    const n = this.docs.length;
    const df = this.df.get(term) ?? 0;
    return Math.log(1 + (n - df + 0.5) / (df + 0.5));
  }

  /** Top `k` chunks for the query, best first, dropping scores below `minScore`. */
  search(query: string, { k = 4, minScore = 0 }: { k?: number; minScore?: number } = {}): SearchHit[] {
    const terms = [...new Set(tokenize(query))];
    if (terms.length === 0) return [];

    const hits: SearchHit[] = [];
    for (const doc of this.docs) {
      let score = 0;
      for (const term of terms) {
        const f = doc.tf.get(term);
        if (!f) continue;
        const norm = this.k1 * (1 - this.b + (this.b * doc.length) / this.avgLength);
        score += this.idf(term) * ((f * (this.k1 + 1)) / (f + norm));
      }
      if (score > 0 && score >= minScore) hits.push({ chunk: doc.chunk, score });
    }
    return hits.sort((a, b) => b.score - a.score).slice(0, k);
  }
}
