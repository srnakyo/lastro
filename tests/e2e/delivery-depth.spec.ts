import { expect, test } from "@playwright/test";
import { open, signIn } from "./helpers";

// The seed (scripts/demo/seed-deliveries.ts): DLV-E2E01 in its local test, DLV-E2E02 in its scope, DLV-E2E05 at
// the merge with a clean pull request at the head reviewed, DLV-E2E06 in production with its check running.

test("a delivery shows how far it is overall and its scope as gates, closed one by one (REQ-DPTH2)", async ({ page }) => {
  await signIn(page);
  await open(page, "/projects/e2e-demo/deliveries/DLV-E2E02");
  await expect(page.getByText("Overall", { exact: true })).toBeVisible();
  await expect(page.getByText("stage 1 of 8")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Scope, gate by gate" })).toBeVisible();
  await expect(page.getByText("In question", { exact: true })).toHaveCount(1);
  await expect(page.getByText("Waits for the gate before", { exact: true })).toHaveCount(4);
  await expect(page.getByText("Closes when the five gates are closed and the delivery moves on.")).toBeVisible();
});

test("the waves say when they start and open to each criterion; the script opens the screen (REQ-DPTH2)", async ({ page }) => {
  await signIn(page);
  await open(page, "/projects/e2e-demo/deliveries/DLV-E2E01");
  await expect(page.getByText("Starts with the build")).toBeVisible();
  const requirement = page.locator("details").filter({ hasText: "REQ-E2E03" });
  await requirement.locator("summary").click();
  await expect(requirement.getByText('A line "Volume discount 8%" above the total')).toBeVisible();
  await expect(requirement.getByRole("img", { name: "Its tests pass" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open" })).toHaveAttribute("href", "http://localhost:5173");
});

test("the check in production runs live: where, as which account, each automated step (REQ-DPTH2)", async ({ page }) => {
  await signIn(page);
  await open(page, "/projects/e2e-demo/deliveries/DLV-E2E06");
  await expect(page.getByRole("heading", { name: "Production, live" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Enter" })).toHaveAttribute("href", "https://billing.example.com");
  await expect(page.getByText("Test account: qa-owner")).toBeVisible();
  await expect(page.getByText("Automated · 0 of 1")).toBeVisible();
  await expect(page.getByText("Running", { exact: true })).toBeVisible();
});

test("at the merge, a person gives the OK for the head reviewed and the delivery can merge (REQ-DPTH2)", async ({ page, isMobile }) => {
  test.skip(isMobile, "changes data: runs once, on desktop");
  await signIn(page);
  await open(page, "/projects/e2e-demo/deliveries/DLV-E2E05");
  await expect(page.getByRole("link", { name: "#42" })).toBeVisible();
  await expect(page.getByText("No conflict")).toBeVisible();
  await expect(page.getByText("CI green")).toBeVisible();
  await expect(page.getByText("· the commit reviewed")).toBeVisible();
  await expect(page.getByText("Conditions · 5 of 6")).toBeVisible();
  await expect(page.getByText("came back · ok")).toBeVisible();
  await page.getByRole("button", { name: "Give the OK" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Give the OK" }).click();
  await expect(page.getByText("Can merge", { exact: true })).toBeVisible();
  await expect(page.getByText("OK given for abc1234")).toBeVisible();
  await expect(page.getByText("gh pr merge 42 --merge --match-head-commit abc1234def")).toBeVisible();
});
