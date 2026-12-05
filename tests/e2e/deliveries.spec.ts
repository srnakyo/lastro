import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

// The seed (scripts/demo/seed-deliveries.ts) leaves DLV-E2E01 in its local test and DLV-E2E02 in its scope.

test("the project opens on its deliveries: each one where it is now and what it still misses (REQ-B0ARD)", async ({ page }) => {
  await signIn(page);
  await page.goto("/projects/e2e-demo");
  await expect(page.getByRole("heading", { name: "E2E demo", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: /In progress/ })).toBeVisible();
  const built = page.getByRole("link", { name: /DLV-E2E01/ });
  await expect(built.getByText("Local test")).toBeVisible();
  await expect(built.getByText("REQ-E2E03 AC-1 checked on the local build")).toBeVisible();
  const fresh = page.getByRole("link", { name: /DLV-E2E02/ });
  await expect(fresh.getByText("Scope", { exact: true })).toBeVisible();
  await expect(fresh.getByText("What problem it solves")).toBeVisible();
  await built.click();
  await expect(page).toHaveURL(/\/projects\/e2e-demo\/deliveries\/DLV-E2E01$/);
  await expect(page.getByRole("heading", { name: "Volume discount on the PDF", level: 1 })).toBeVisible();
});

test("a delivery shows its line once and per loop, NOW and MISSING, and its test script as steps (REQ-D3PV1)", async ({ page }) => {
  await signIn(page);
  await page.goto("/projects/e2e-demo/deliveries/DLV-E2E01");
  await expect(page.getByText("Once", { exact: true })).toBeVisible();
  await expect(page.getByText("Each loop · Loop 1")).toBeVisible();
  await expect(page.locator("[aria-current=step]")).toContainText("Local test");
  await expect(page.getByRole("heading", { name: "Local test", level: 2 })).toBeVisible();
  await expect(page.getByText("REQ-E2E03 AC-1 checked on the local build")).toBeVisible();
  await expect(page.getByText("Open the PDF of an invoice with 60 seats")).toBeVisible();
  await expect(page.getByRole("definition").filter({ hasText: 'A line "Volume discount 8%" above the total' })).toBeVisible();
  await expect(page.getByRole("button", { name: "Move on" })).toBeDisabled();
  await page.screenshot({ path: ".lastro/.out/screens/delivery.png", fullPage: true });
});
