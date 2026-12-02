/*!
 * Support widget embed script. Add one tag to any website:
 *
 *   <script src="https://YOUR-APP.vercel.app/widget.js"
 *           data-title="Acme Cowork help" data-color="#D9B45A" defer></script>
 *
 * It adds a chat bubble in the corner. Clicking it opens the chat in an
 * iframe served from this app, so the host page's CSS and JavaScript can't
 * break the widget, and the widget can't read the host page.
 */
(function () {
  "use strict";
  var script =
    document.currentScript || document.querySelector('script[src*="widget.js"][data-title], script[src*="widget.js"]');
  if (!script || window.SupportWidget) return;

  var origin = new URL(script.src, location.href).origin;
  var data = script.dataset || {};
  var color = /^#[0-9a-f]{6}$/i.test(data.color || "") ? data.color : "#D9B45A";
  var title = (data.title || "Help").slice(0, 40);
  var params = new URLSearchParams({ title: title, color: color, greeting: data.greeting || "" });

  var css =
    "#sw-launcher{position:fixed;right:20px;bottom:20px;z-index:2147483000;width:60px;height:60px;border-radius:50%;" +
    "border:0;cursor:pointer;background:" + color + ";color:#0E1834;box-shadow:0 10px 30px rgba(14,24,52,.35);" +
    "display:grid;place-items:center;transition:transform .15s ease}" +
    "#sw-launcher:hover{transform:scale(1.06)}#sw-launcher:focus-visible{outline:3px solid #0E1834;outline-offset:3px}" +
    "#sw-launcher svg{width:28px;height:28px}" +
    "#sw-panel{position:fixed;right:20px;bottom:92px;z-index:2147483000;width:390px;height:620px;" +
    "max-height:calc(100vh - 112px);border-radius:18px;overflow:hidden;box-shadow:0 24px 60px rgba(14,24,52,.45);" +
    "background:#0E1834;opacity:0;transform:translateY(12px);pointer-events:none;transition:opacity .18s,transform .18s}" +
    "#sw-panel.sw-open{opacity:1;transform:none;pointer-events:auto}" +
    "#sw-panel iframe{width:100%;height:100%;border:0;display:block}" +
    "@media (max-width:480px){#sw-panel{inset:0;width:auto;height:auto;max-height:none;border-radius:0}" +
    "#sw-panel.sw-open~#sw-launcher{display:none}}";

  var chatIcon =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>';
  var closeIcon =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">' +
    '<path d="M6 6l12 12M18 6L6 18"/></svg>';

  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  var panel = document.createElement("div");
  panel.id = "sw-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", title);

  var button = document.createElement("button");
  button.id = "sw-launcher";
  button.type = "button";
  button.setAttribute("aria-label", "Open " + title);
  button.innerHTML = chatIcon;

  document.body.appendChild(panel);
  document.body.appendChild(button);

  var isOpen = false;
  function open() {
    // The iframe is created on first open, so the widget costs nothing until it's used.
    if (!panel.firstChild) {
      var frame = document.createElement("iframe");
      frame.src = origin + "/embed?" + params.toString();
      frame.title = title;
      panel.appendChild(frame);
    }
    isOpen = true;
    panel.classList.add("sw-open");
    button.innerHTML = closeIcon;
    button.setAttribute("aria-label", "Close " + title);
  }
  function close() {
    isOpen = false;
    panel.classList.remove("sw-open");
    button.innerHTML = chatIcon;
    button.setAttribute("aria-label", "Open " + title);
    button.focus();
  }

  button.addEventListener("click", function () {
    isOpen ? close() : open();
  });

  // The iframe's close button asks us to close. Only trust messages from the widget's own origin.
  window.addEventListener("message", function (event) {
    if (event.origin !== origin) return;
    if (event.data && event.data.type === "support-widget:close") close();
  });

  window.SupportWidget = { open: open, close: close };
  if (data.open === "true") open();
})();
