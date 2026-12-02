/**
 * Chunking: split each help-doc Markdown file into one chunk per "## " section.
 *
 * Small, self-contained chunks retrieve better than whole documents: the
 * question "how much is a day pass?" should pull in the "Day pass" section,
 * not the entire pricing page. Each chunk keeps its doc title and section
 * heading so answers can cite "Plans and pricing › Day pass".
 */

export interface Chunk {
  /** Stable id, e.g. "pricing#day-pass". */
  id: string;
  /** File name without extension, e.g. "pricing". */
  doc: string;
  /** The document's "# " heading, e.g. "Plans and pricing". */
  docTitle: string;
  /** The section's "## " heading, e.g. "Day pass". */
  section: string;
  /** Section body as plain text. */
  text: string;
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

/** Split one Markdown document into section chunks. */
export function chunkMarkdown(doc: string, markdown: string): Chunk[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  let docTitle = doc;
  const chunks: Chunk[] = [];
  let section: string | null = null;
  let body: string[] = [];

  const flush = () => {
    const text = body.join(" ").replace(/\s+/g, " ").trim();
    if (text) {
      const name = section ?? docTitle;
      chunks.push({ id: `${doc}#${slugify(name)}`, doc, docTitle, section: name, text });
    }
    body = [];
  };

  for (const line of lines) {
    const h1 = /^#\s+(.+)$/.exec(line);
    const h2 = /^##\s+(.+)$/.exec(line);
    if (h1?.[1]) {
      flush();
      docTitle = h1[1].trim();
      section = null;
    } else if (h2?.[1]) {
      flush();
      section = h2[1].trim();
    } else {
      body.push(line);
    }
  }
  flush();
  return chunks;
}
