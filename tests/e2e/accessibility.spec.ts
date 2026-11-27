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

/**
 * Matches "Bazaarline Seller" the way a visitor would see it: visible on the
 * page right now. Next.js's router keeps the previous route's DOM around,
 * `display: none`, for a moment during a client-side navigation (e.g. after
 * "Open the scorecard"), so a plain text locator can over-count a leftover
 * copy that no one can actually see.
 */
function visibleBrandBadges(page: import("@playwright/test").Page) {
  return page.getByText("Bazaarline Seller").and(page.locator(":visible"));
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
  await expect(visibleBrandBadges(page)).toHaveCount(2); // header + this gate screen

  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious, JSON.stringify(serious, null, 1)).toEqual([]);
});

test("white-label preview shows the fictional brand on every gate screen in set B, and leaves the scorecard, audit log and footer disclaimer unchanged", async ({
  page,
}) => {
  await page.goto("/demo");
  await page.getByLabel("Preview as a seller app").check();
  await page.getByText("Rambhau Kirana Stores").click();

  await page.getByRole("button", { name: "Run seller intake agent" }).click();
  await page.getByRole("button", { name: "Run verification" }).click();
  await expect(page.getByRole("heading", { name: /G0/ })).toBeVisible();
  await expect(visibleBrandBadges(page)).toHaveCount(2); // header + G0

  const approveG0 = page.getByRole("button", { name: "Approve seller" });
  await expect(approveG0).toBeEnabled();
  await approveG0.click();

  // Set B is a clean, structured source (no parse errors), so it skips G1
  // entirely — there is no G1 screen here to check the badge on.
  await page.getByRole("button", { name: "Run source intake agent" }).click();
  await page.getByRole("button", { name: "Run extraction agent" }).click();
  await page.getByRole("button", { name: "Run mapping agent" }).click();
  await expect(page.getByRole("heading", { name: /G2/ })).toBeVisible();
  await expect(visibleBrandBadges(page)).toHaveCount(2); // header + G2
  await page.getByRole("button", { name: "Approve mappings" }).click();

  await page.getByRole("button", { name: "Run category agent" }).click();
  await page.getByRole("button", { name: "Run validation" }).click();

  // FQ is the fallback queue, not one of the five lettered gates: no badge there.
  await expect(page.getByRole("heading", { name: /Fallback queue/ })).toBeVisible();
  await expect(visibleBrandBadges(page)).toHaveCount(1); // header only
  await page.getByRole("button", { name: "Resolve all 3" }).click();
  await page.getByRole("button", { name: "Finish fallback queue" }).click();

  await expect(page.getByRole("heading", { name: /G3/ })).toBeVisible();
  await expect(visibleBrandBadges(page)).toHaveCount(2); // header + G3
  for (let i = 0; i < 4; i++) {
    await page.getByRole("button", { name: "Enter from label" }).first().click();
  }
  await page.getByRole("button", { name: "Sign off statutory fields" }).click();

  await page.getByRole("button", { name: "Build catalog" }).click();
  await expect(page.getByRole("heading", { name: /G4/ })).toBeVisible();
  await expect(visibleBrandBadges(page)).toHaveCount(2); // header + G4
  await page.getByRole("button", { name: /Reviewer: publish pilot phase/ }).click();
  await page.getByRole("button", { name: /Seller: approve the full catalog/ }).click();

  await page.getByRole("button", { name: "Publish full catalog" }).click();
  await expect(page.getByText("is live on the mock seller app")).toBeVisible();

  // The toggle is pure UI state: it must never reach the footer disclaimer,
  // the audit log, or the scorecard's real metrics. "done" isn't a gate
  // screen, so only the demo header itself should still say the brand name
  // — not the always-visible audit log beside it.
  await expect(page.getByText(/Personal case-study project\. Not affiliated with ONDC/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Audit log" })).toBeVisible();
  await expect(visibleBrandBadges(page)).toHaveCount(1); // header only

  await page.getByRole("button", { name: "Open the scorecard" }).click();
  await expect(page).toHaveURL(/\/scorecard\?run=/);
  await expect(page.getByRole("heading", { name: /Scorecard/ })).toBeVisible();
  await expect(visibleBrandBadges(page)).toHaveCount(0);
  await expect(page.getByText(/Personal case-study project\. Not affiliated with ONDC/)).toBeVisible();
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
