import { expect, type Page } from "@playwright/test";

export const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:4317";

export const DEV_USER = { email: "dev@lastro.local", password: "lastro-dev-password" };

/** The theme of the condition under test (lastro.yml: light-theme, dark-theme set E2E_THEME). */
const THEME = process.env.E2E_THEME === "light" || process.env.E2E_THEME === "dark" ? process.env.E2E_THEME : null;

/** Waits until React has taken over the page (useHydrationMark): a click before it does nothing. */
export async function hydrated(page: Page) {
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

/** Opens a page and waits until it can be used: loaded, quiet, hydrated. */
export async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await hydrated(page);
}

export async function signIn(page: Page, lang: "en" | "pt-BR" = "en") {
  await page.context().addCookies([{ name: "lastro_lang", value: lang, url: BASE_URL }, ...(THEME ? [{ name: "lastro_theme", value: THEME, url: BASE_URL }] : [])]);
  await page.goto("/sign-in");
  await page.waitForLoadState("networkidle");
  await hydrated(page);
  await page.fill("#email", DEV_USER.email);
  await page.fill("#password", DEV_USER.password);
  await page.click("button[type=submit]");
  await expect(page).toHaveURL(/\/$/);
}

/** The visible things that act on a click (buttons, tabs, radios, selects, links) but show the arrow instead of the hand. */
export async function arrowsOnClickables(page: Page): Promise<string[]> {
  return page.locator("a[href], button:not(:disabled), select:not(:disabled), [role=tab], [role=radio], [role=button], [role=option], [role=menuitem]").evaluateAll((elements) =>
    elements
      // Runs in the page: the tests' own types know no DOM, so the window is read from the element.
      .filter((el) => el.getClientRects().length > 0 && el.ownerDocument.defaultView?.getComputedStyle(el).cursor !== "pointer")
      .map((el) => `${el.tagName.toLowerCase()} "${(el.textContent ?? el.getAttribute("aria-label") ?? "").trim().slice(0, 40)}"`),
  );
}
