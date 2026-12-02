import Script from "next/script";
import { isDemoMode } from "@/lib/llm/providers";

export const dynamic = "force-dynamic";

const PLANS = [
  { name: "Day pass", price: "₦8,000", unit: "/day", perks: ["Hot desk, 8am–8pm", "Wi-Fi, tea & coffee", "1 hour of meeting room"] },
  { name: "Hot desk", price: "₦95,000", unit: "/month", perks: ["Any open desk, 24/7", "5 hours meeting rooms", "20% off for students"] },
  { name: "Dedicated desk", price: "₦150,000", unit: "/month", perks: ["Your own desk + monitor", "10 hours meeting rooms", "Mail handling"] },
];

/**
 * A pretend customer website (a fictional coworking space) that embeds
 * the widget with one <script> tag, exactly as a real site would.
 */
export default function HostDemoPage() {
  const demo = isDemoMode();
  return (
    <div className="host">
      <div className="host-banner">
        <strong>Day 23 · Support Widget RAG</strong>
        <span>
          This is a fictional demo site. The chat bubble in the corner is the embeddable widget.
          {demo && " Demo mode: scripted AI replies."}
        </span>
      </div>

      <nav className="host-nav">
        <span className="host-logo">
          <b>▲</b> Acme Cowork
        </span>
        <span className="host-links">
          <a href="#plans">Plans</a>
          <a href="#embed">Embed</a>
        </span>
      </nav>

      <main>
        <section className="host-hero">
          <p className="eyebrow">Coworking · Lagos</p>
          <h1>Desks, rooms and fast Wi-Fi, by the day or the month.</h1>
          <p className="lead">
            Questions about plans, meeting rooms or billing? Ask the assistant in the corner. It answers from our help
            docs and shows its sources.
          </p>
          <button type="button" className="host-cta" data-open-widget>
            Ask a question
          </button>
        </section>

        <section id="plans" className="plans">
          {PLANS.map((p) => (
            <article key={p.name} className="plan">
              <h2>{p.name}</h2>
              <p className="price">
                {p.price}
                <span>{p.unit}</span>
              </p>
              <ul>
                {p.perks.map((perk) => (
                  <li key={perk}>{perk}</li>
                ))}
              </ul>
            </article>
          ))}
        </section>

        <section id="embed" className="embed-box">
          <h2>Add the widget to any website</h2>
          <p>One script tag. It loads a chat bubble; the chat itself runs in an iframe from this app.</p>
          <pre>
            <code>{`<script src="https://YOUR-APP.vercel.app/widget.js"
        data-title="Acme Cowork help"
        data-color="#D9B45A" defer></script>`}</code>
          </pre>
        </section>
      </main>

      <Script src="/widget.js" data-title="Acme Cowork help" data-color="#D9B45A" strategy="afterInteractive" />
      <Script id="cta" strategy="afterInteractive">
        {`document.querySelector("[data-open-widget]")?.addEventListener("click", () => window.SupportWidget?.open());`}
      </Script>
    </div>
  );
}
