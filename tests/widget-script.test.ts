// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";

const source = readFileSync(path.join(process.cwd(), "public/widget.js"), "utf8");

function install(attrs: Record<string, string> = {}) {
  document.head.innerHTML = "";
  document.body.innerHTML = "";
  delete (window as { SupportWidget?: unknown }).SupportWidget;
  const tag = document.createElement("script");
  tag.setAttribute("src", "https://widget.example.com/widget.js");
  for (const [k, v] of Object.entries(attrs)) tag.setAttribute(`data-${k}`, v);
  document.body.appendChild(tag);
  // Run the script's code as if the browser had loaded that tag.
  new Function(source)();
}

describe("public/widget.js (the embed script)", () => {
  beforeEach(() => install({ title: "Acme help", color: "#123456" }));

  it("adds a launcher button and loads the iframe only on first open", () => {
    const button = document.getElementById("sw-launcher")!;
    expect(button.getAttribute("aria-label")).toBe("Open Acme help");
    expect(document.querySelector("iframe")).toBeNull();

    button.click();
    const frame = document.querySelector("iframe")!;
    expect(frame.src).toBe("https://widget.example.com/embed?title=Acme+help&color=%23123456&greeting=");
    expect(document.getElementById("sw-panel")!.classList.contains("sw-open")).toBe(true);
  });

  it("only closes for messages from the widget's own origin", () => {
    document.getElementById("sw-launcher")!.click();
    const panel = document.getElementById("sw-panel")!;
    const send = (origin: string) =>
      window.dispatchEvent(new MessageEvent("message", { origin, data: { type: "support-widget:close" } }));

    send("https://evil.example");
    expect(panel.classList.contains("sw-open")).toBe(true);
    send("https://widget.example.com");
    expect(panel.classList.contains("sw-open")).toBe(false);
  });

  it("ignores an invalid colour", () => {
    install({ color: "red;}body{display:none" });
    expect(document.querySelector("style")!.textContent).toContain("background:#D9B45A");
  });
});
