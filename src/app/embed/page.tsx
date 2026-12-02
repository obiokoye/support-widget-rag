import { Widget } from "@/components/Widget";
import { getKnowledgeBase } from "@/lib/kb/load";
import { DEMO_PROMPTS } from "@/lib/llm/demo";
import { isDemoMode } from "@/lib/llm/providers";
import { SUPPORT_EMAIL } from "@/lib/prompt";
import { widgetOptions } from "@/lib/validation";

export const dynamic = "force-dynamic";

/** The chat UI that lives inside the widget's iframe. */
export default async function EmbedPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const options = widgetOptions(await searchParams);
  const kb = getKnowledgeBase();
  const sections = kb.docs.reduce((sum, d) => sum + d.sections, 0);
  return (
    <Widget
      {...options}
      demo={isDemoMode()}
      suggestions={DEMO_PROMPTS.slice(0, 3)}
      supportEmail={SUPPORT_EMAIL}
      kbLabel={`${kb.docs.length} help docs · ${sections} sections`}
    />
  );
}
