import type { Locator, Page } from "@playwright/test";

/**
 * Draws a mouse pointer in the page, with a ring on each click: a recording from the browser shows no cursor.
 * Runs in the page before its scripts (plain JavaScript: the scripts' types know no DOM); it waits for React to
 * take over, so the page hydrates as it was served.
 */
export const CURSOR_SCRIPT = String.raw`(() => {
  const install = () => {
    if (document.getElementById("gif-cursor")) return;
    const cursor = document.createElement("div");
    cursor.id = "gif-cursor";
    cursor.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24"><path d="M5 3l14 8-6 1.6L10 19z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    const place = (x, y) => {
      cursor.style.transform = "translate(" + (x - 5) + "px, " + (y - 3) + "px)";
      sessionStorage.setItem("gif-cursor", x + "," + y);
    };
    Object.assign(cursor.style, { position: "fixed", left: "0", top: "0", zIndex: "2147483647", pointerEvents: "none" });
    const [x, y] = (sessionStorage.getItem("gif-cursor") || "-100,-100").split(",").map(Number);
    place(x, y);
    document.body.appendChild(cursor);
    document.addEventListener("mousemove", (e) => place(e.clientX, e.clientY), true);
    document.addEventListener("mousedown", (e) => {
      const ring = document.createElement("div");
      Object.assign(ring.style, { position: "fixed", left: e.clientX - 14 + "px", top: e.clientY - 14 + "px", width: "28px", height: "28px", borderRadius: "50%", border: "2px solid #3b82f6", zIndex: "2147483646", pointerEvents: "none", transition: "transform 450ms ease-out, opacity 450ms ease-out" });
      document.body.appendChild(ring);
      requestAnimationFrame(() => Object.assign(ring.style, { transform: "scale(1.8)", opacity: "0" }));
      setTimeout(() => ring.remove(), 500);
    }, true);
  };
  const ready = () => document.documentElement.hasAttribute("data-hydrated");
  const watch = () => {
    if (ready()) return install();
    new MutationObserver((_, observer) => {
      if (!ready()) return;
      observer.disconnect();
      install();
    }).observe(document.documentElement, { attributes: true });
  };
  // It runs before the document has its <html>: wait for it to be parsed.
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watch);
  else watch();
})();`;

/** Moves the mouse as a person would: gliding to what it is about to use, pausing, then clicking or typing. */
export class Pointer {
  constructor(private readonly page: Page) {}

  pause(ms: number) {
    return this.page.waitForTimeout(ms);
  }

  /** Scrolls smoothly back to the top of the page. */
  async top() {
    await this.page.locator("body").evaluate((body) => body.ownerDocument.defaultView?.scrollTo({ top: 0, behavior: "smooth" }));
    await this.pause(900);
  }

  /** Scrolls smoothly until the element is in view, where a person would look at it. */
  async show(target: Locator, block: "start" | "center" = "center") {
    await target.evaluate((el, b) => el.scrollIntoView({ behavior: "smooth", block: b }), block);
    await this.pause(900);
  }

  async glide(target: Locator) {
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    if (!box) throw new Error("nothing to point at");
    await this.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 28 });
    await this.pause(250);
  }

  async click(target: Locator) {
    await this.glide(target);
    await this.page.mouse.down();
    await this.pause(90);
    await this.page.mouse.up();
  }

  async type(target: Locator, text: string) {
    await this.click(target);
    await this.page.keyboard.type(text, { delay: 38 });
  }
}
