/**
 * Citation checking. Models sometimes cite a source that doesn't exist
 * ("[7]" when there were 3). We parse every [n] in the answer and keep
 * only the ones that point at a real source, so the UI never links to
 * nothing and we can tell whether the answer was grounded at all.
 */

const CITATION = /\[(\d+(?:\s*,\s*\d+)*)\]/g;

export interface CitationCheck {
  /** Valid source numbers, in the order they first appear. */
  cited: number[];
  /** Numbers the model cited that don't match any source. */
  invalid: number[];
}

export function checkCitations(answer: string, sourceCount: number): CitationCheck {
  const cited: number[] = [];
  const invalid: number[] = [];
  for (const match of answer.matchAll(CITATION)) {
    for (const part of (match[1] ?? "").split(",")) {
      const n = Number(part.trim());
      const bucket = n >= 1 && n <= sourceCount ? cited : invalid;
      if (!bucket.includes(n)) bucket.push(n);
    }
  }
  return { cited, invalid };
}

/** Split text into plain parts and citation numbers, for rendering chips. */
export function splitCitations(text: string): (string | number)[] {
  const parts: (string | number)[] = [];
  let last = 0;
  for (const match of text.matchAll(CITATION)) {
    const index = match.index ?? 0;
    if (index > last) parts.push(text.slice(last, index));
    for (const part of (match[1] ?? "").split(",")) parts.push(Number(part.trim()));
    last = index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}
