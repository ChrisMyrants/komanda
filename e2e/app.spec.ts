import { expect, test } from "@playwright/test";

test("shows the app name as the main heading", async ({ page }) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { level: 1, name: "komanda", exact: true }),
  ).toBeVisible();
});
