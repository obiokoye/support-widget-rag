/**
 * Loads the knowledge base: every .md file in /knowledge, chunked and indexed.
 *
 * The index is built once per server process and cached, like Laravel's
 * config cache. Edit the Markdown files and restart to pick up changes.
 */

import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { BM25Index } from "./bm25";
import { chunkMarkdown, type Chunk } from "./chunk";

export interface KnowledgeBase {
  index: BM25Index;
  docs: { doc: string; title: string; sections: number }[];
}

export function buildKnowledgeBase(files: { name: string; markdown: string }[]): KnowledgeBase {
  const chunks: Chunk[] = [];
  const docs: KnowledgeBase["docs"] = [];
  for (const file of [...files].sort((a, b) => a.name.localeCompare(b.name))) {
    const doc = file.name.replace(/\.md$/i, "");
    const docChunks = chunkMarkdown(doc, file.markdown);
    chunks.push(...docChunks);
    docs.push({ doc, title: docChunks[0]?.docTitle ?? doc, sections: docChunks.length });
  }
  return { index: new BM25Index(chunks), docs };
}

export function readKnowledgeDir(dir: string): { name: string; markdown: string }[] {
  return readdirSync(dir)
    .filter((name) => name.toLowerCase().endsWith(".md"))
    .map((name) => ({ name, markdown: readFileSync(path.join(dir, name), "utf8") }));
}

let cached: KnowledgeBase | undefined;

export function getKnowledgeBase(dir = process.env.KNOWLEDGE_DIR || path.join(process.cwd(), "knowledge")): KnowledgeBase {
  cached ??= buildKnowledgeBase(readKnowledgeDir(dir));
  return cached;
}
