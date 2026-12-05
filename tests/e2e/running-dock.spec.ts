import { expect, test } from "@playwright/test";
import { open, signIn } from "./helpers";

// The seed (scripts/demo/seed-deliveries.ts) leaves an agent at work on e2e-demo, on the machine e2e-runner.

test("the projects running now float at the bottom right, each opening its delivery now (REQ-RNW0K)", async ({ page }) => {
  await signIn(page);
  await open(page, "/");
  const dock = page.getByRole("complementary", { name: "Running now" });
  await dock.getByRole("button", { name: "E2E demo: Agent at work" }).click();
  const panel = dock.getByRole("region", { name: "E2E demo" });
  await expect(panel.getByText(/1 at work/)).toBeVisible();
  await expect(panel.getByText(/DLV-E2E0\d/)).toBeVisible();
  await expect(panel.getByText(/stage \d of 8 · \d+%/)).toBeVisible();
  await expect(panel.getByText("e2e-runner")).toBeVisible();
  await panel.getByRole("link", { name: "Open delivery" }).click();
  await expect(page).toHaveURL(/\/projects\/e2e-demo\/deliveries\/DLV-E2E0\d$/);
  await expect(page.getByRole("heading", { name: "Machines" })).toBeVisible();
  await expect(page.getByText("1 of 3 agents · 2 free")).toBeVisible();
});

test("a project hidden from the dock stays hidden until its agents move again (REQ-RNW0K)", async ({ page }) => {
  await signIn(page);
  await open(page, "/projects/e2e-demo");
  const dock = page.getByRole("complementary", { name: "Running now" });
  await expect(dock.getByRole("button", { name: "E2E demo: Agent at work" })).toBeVisible();
  await dock.getByRole("button", { name: "Hide until it moves again: E2E demo" }).click();
  await expect(page.getByRole("button", { name: "E2E demo: Agent at work" })).toHaveCount(0);
  await open(page, "/");
  await expect(page.getByRole("button", { name: "E2E demo: Agent at work" })).toHaveCount(0);
});
