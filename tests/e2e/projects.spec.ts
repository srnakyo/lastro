import { expect, test } from "@playwright/test";
import { open, signIn } from "./helpers";

test("the projects page searches, filters by gate and pages, keeping it all in the address (REQ-PR0J5 AC-3)", async ({ page }) => {
  await signIn(page);
  await open(page, "/?size=2");
  await expect(page.getByText(/^1–2 of \d+$/)).toBeVisible();
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByText(/^3–4 of \d+$/)).toBeVisible();

  await open(page, "/");
  await page.getByPlaceholder("Search name, key or description").fill("shop-demo");
  await expect(page).toHaveURL(/q=shop-demo/);
  await expect(page.getByRole("tab", { name: "All 1" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Failing 1" })).toBeVisible();
  await page.getByRole("tab", { name: /^Passing/ }).click();
  await expect(page).toHaveURL(/filter=passing/);
  await expect(page.getByText("No project matches this search and filter.")).toBeVisible();
  await page.getByRole("button", { name: "Clear search and filter" }).click();
  await expect(page).not.toHaveURL(/q=|filter=/);
  await expect(page.getByText("shop-demo")).toBeVisible();

  await page.getByRole("combobox", { name: "Sort by" }).selectOption("coverage");
  await expect(page).toHaveURL(/sort=coverage/);
});

test("the projects show as a table too, and the next visit opens on it (REQ-PR0J5 AC-3)", async ({ page }) => {
  await signIn(page);
  await page.getByRole("radio", { name: "Table" }).click();
  const table = page.getByRole("table");
  await expect(table.getByRole("columnheader", { name: "Project" })).toBeVisible();
  await expect(table.getByRole("link", { name: "Shop demo" })).toBeVisible();
  await open(page, "/");
  await expect(page.getByRole("radio", { name: "Table" })).toHaveAttribute("aria-checked", "true");
  await page.getByRole("table").getByRole("link", { name: "Shop demo" }).click();
  await expect(page).toHaveURL(/\/projects\/shop-demo$/);
});
