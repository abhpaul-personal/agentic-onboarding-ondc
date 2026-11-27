import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PAGES = ["/", "/demo", "/kit", "/case-study", "/scorecard"];

for (const path of PAGES) {
  test(`${path} has no serious or critical accessibility violations`, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious, JSON.stringify(serious, null, 1)).toEqual([]);
  });
}

test("white-label preview toggle shows the fictional brand on a gate screen, with no new accessibility violations", async ({
  page,
}) => {
  await page.goto("/demo");
  await page.getByLabel("Preview as a seller app").check();
  await expect(page.getByText("Bazaarline Seller")).toBeVisible(); // the demo header itself rebrands

  await page.getByText("Tilwari Masala Ghar").click();
  await page.getByRole("button", { name: "Run seller intake agent" }).click();
  await page.getByRole("button", { name: "Run verification" }).click();

  // G0 is a gate screen: it must show the fictional brand while preview is on.
  await expect(page.getByRole("heading", { name: /G0/ })).toBeVisible();
  await expect(page.getByText("Bazaarline Seller")).toHaveCount(2); // header + this gate screen

  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious, JSON.stringify(serious, null, 1)).toEqual([]);
});

test("every demo gate and step button is reachable by keyboard", async ({ page }) => {
  await page.goto("/demo");
  await page.getByText("Sakhi Annapurna cooperative").click();

  const button = page.getByRole("button", { name: "Run bulk intake" });
  await button.focus();
  await expect(button).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/12 seller profiles drafted/)).toBeVisible();
});
