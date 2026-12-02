"use client";

import { Fragment, type ReactNode } from "react";
import type { SourceInfo } from "@/lib/answer";
import { splitCitations } from "@/lib/citations";

interface Props {
  email: string;
  message: {
    content: string;
    sources?: SourceInfo[];
    cited?: number[];
    handoff?: boolean;
    status?: "searching" | "streaming" | "done" | "error";
  };
}

/** **bold** → <strong>. Rendered through React, so model text can never inject HTML. */
function bold(text: string, key: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={`${key}-${i}`}>{part.slice(2, -2)}</strong>
    ) : (
      <Fragment key={`${key}-${i}`}>{part}</Fragment>
    ),
  );
}

export function Answer({ message, email }: Props) {
  const { content, sources = [], cited, status, handoff } = message;
  const valid = new Set(sources.map((s) => s.n));
  const used = cited ? sources.filter((s) => cited.includes(s.n)) : [];

  if (status === "error") return <div className="bubble error">{content}</div>;

  return (
    <div className="answer">
      <div className="retrieval">
        {status === "searching" ? (
          <>
            <span className="spinner" /> Searching help docs…
          </>
        ) : sources.length > 0 ? (
          <>🔎 Found {sources.length} matching {sources.length === 1 ? "section" : "sections"}</>
        ) : (
          <>🔎 No matching help docs</>
        )}
      </div>

      {(content || status === "streaming") && (
        <div className="bubble">
          {splitCitations(content).map((part, i) =>
            typeof part === "number" ? (
              valid.has(part) ? (
                <sup key={i} className="cite" title={sources.find((s) => s.n === part)?.title}>
                  {part}
                </sup>
              ) : null
            ) : (
              bold(part, String(i))
            ),
          )}
          {status === "streaming" && <span className="caret" />}
        </div>
      )}

      {used.length > 0 && (
        <ol className="sources">
          {used.map((s) => (
            <li key={s.id}>
              <details>
                <summary>
                  <span className="n">{s.n}</span>
                  <span className="t">{s.title}</span>
                </summary>
                <p>{s.snippet}</p>
              </details>
            </li>
          ))}
        </ol>
      )}

      {handoff && status === "done" && (
        <a className="handoff" href={`mailto:${email}`}>
          ✉️ Email a person
        </a>
      )}
    </div>
  );
}
