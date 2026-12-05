import type { Page } from "@playwright/test";
import type { Pointer } from "./cursor";

/** What a scene can make happen outside the browser while it records, as the agent would. */
export interface Live {
  productionStepPasses: () => Promise<void>;
}

export interface Scene {
  /** The GIF's file name, in docs/gifs/. */
  name: string;
  /** Where it starts, in the shop demo. */
  path: string;
  play: (page: Page, pointer: Pointer, live: Live) => Promise<void>;
}

const SHOP = "/projects/shop-demo";

/** The dock of the projects running now: a tab opens the project's delivery now, and the delivery its machines. */
const runningNow: Scene = {
  name: "running-now",
  path: "/",
  play: async (page, p) => {
    const dock = page.getByRole("complementary", { name: "Running now" });
    await p.pause(1400);
    await p.click(dock.getByRole("button", { name: "Shop demo: Agent at work" }));
    await p.pause(2800);
    await p.click(dock.getByRole("region", { name: "Shop demo" }).getByRole("link", { name: "Open delivery" }));
    await page.waitForURL(/deliveries\/DLV-/);
    await p.pause(1600);
    await p.show(page.getByRole("heading", { name: "Machines", level: 2 }));
    await p.pause(2800);
  },
};

/** A delivery building: how far it is, its critics, a wave opened to its criteria, the script with OPEN. */
const deliveryDepth: Scene = {
  name: "delivery",
  path: `${SHOP}/deliveries/DLV-CHK01`,
  play: async (page, p) => {
    await p.pause(1800);
    await p.glide(page.getByText("came back · ok").first());
    await p.pause(1600);
    await p.show(page.getByRole("heading", { name: "Plan in waves", level: 2 }));
    await p.click(page.locator("summary").filter({ hasText: "REQ-CPN01" }));
    await p.pause(2200);
    await p.show(page.getByRole("heading", { name: "Test script", level: 2 }), "start");
    await p.glide(page.getByRole("link", { name: "Open" }).first());
    await p.pause(2400);
  },
};

/** The scope as a ladder of gates: answering the question asked closes its gate and opens the next. */
const scopeGates: Scene = {
  name: "scope",
  path: `${SHOP}/deliveries/DLV-STK01`,
  play: async (page, p) => {
    await p.show(page.getByText("Which rules must it keep?"));
    await p.pause(1600);
    await p.click(page.getByRole("button", { name: "Answer", exact: true }).first());
    const dialog = page.getByRole("dialog");
    await p.type(dialog.getByRole("textbox"), "Never sell a size with no stock; \"last units\" at 3, 2 or 1.");
    await p.pause(500);
    await p.click(dialog.getByRole("button", { name: "Answer", exact: true }));
    await dialog.waitFor({ state: "hidden" });
    await p.pause(3000);
  },
};

/** At the merge: the pull request at the head reviewed, a person's OK for that SHA, and the delivery can merge. */
const mergeOk: Scene = {
  name: "merge",
  path: `${SHOP}/deliveries/DLV-DRK01`,
  play: async (page, p) => {
    const ok = page.getByRole("button", { name: "Give the OK" });
    await p.pause(1400);
    await p.show(ok);
    await p.pause(1800);
    await p.click(ok);
    const dialog = page.getByRole("dialog");
    await p.pause(1600);
    await p.click(dialog.getByRole("button", { name: "Give the OK" }));
    await dialog.waitFor({ state: "hidden" });
    await p.pause(2400);
    await p.top();
    await p.glide(page.getByRole("button", { name: "Merge", exact: true }));
    await p.pause(2400);
  },
};

/** The check in production, live: the last automated step passes as the agent records it, and the delivery is done. */
const productionLive: Scene = {
  name: "production",
  path: `${SHOP}/deliveries/DLV-CRT01`,
  play: async (page, p, live) => {
    await p.show(page.getByRole("heading", { name: "Production, live", level: 2 }));
    await p.glide(page.getByRole("link", { name: "Enter" }));
    await p.pause(1800);
    await live.productionStepPasses();
    await page.getByText(/automated · 2 of 2/i).waitFor({ timeout: 15_000 });
    await p.pause(2200);
    await p.top();
    await p.click(page.getByRole("button", { name: "Move on" }));
    const dialog = page.getByRole("dialog");
    await p.pause(1300);
    await p.click(dialog.getByRole("button", { name: "Move on" }));
    await dialog.waitFor({ state: "hidden" });
    await p.pause(3000);
  },
};

/** In order: the scenes that change the demo come after the ones that show it as seeded. */
export const SCENES: Scene[] = [runningNow, deliveryDepth, scopeGates, mergeOk, productionLive];
