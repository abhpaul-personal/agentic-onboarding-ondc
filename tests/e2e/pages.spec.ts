import { test, expect } from "@playwright/test";

test("landing page shows the problem statement and nav", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("ONDC");
  await expect(page.getByRole("link", { name: "Run the demo" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Read the case study" })).toBeVisible();
});

test("landing page explains SNP and lakh, states the 0.60-0.89 rule, and links the PRD", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Full PRD" })).toHaveAttribute("href", /docs\/PRD\.md/);
  await expect(page.getByText(/An SNP is the seller app/)).toBeVisible();
  await expect(page.getByText(/1 lakh = 100,000/)).toBeVisible();
  await expect(page.getByText(/a confidence from 0\.60 to 0\.89 goes to a human at G2/)).toBeVisible();
});

test("kit page lists all seven sets with working download links", async ({ page, request }) => {
  await page.goto("/kit");
  for (const id of ["A", "B", "C", "D", "E", "F", "G"]) {
    await expect(page.getByRole("cell", { name: id, exact: true })).toBeVisible();
  }
  const zipHref = await page.getByRole("link", { name: "Download the full kit (.zip)" }).getAttribute("href");
  expect(zipHref).toBeTruthy();
  const res = await request.get(zipHref!);
  expect(res.status()).toBe(200);
});

test("case study page links the PRD, demo and kit", async ({ page }) => {
  await page.goto("/case-study");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Agentic AI Onboarding for ONDC Sellers");
  await expect(page.getByRole("link", { name: "Full PRD" })).toHaveAttribute("href", /docs\/PRD\.md/);
});

test("case study page labels set C's GSTIN misread as a deliberate replay of an earlier prompt", async ({ page }) => {
  await page.goto("/case-study");
  await expect(page.getByText(/first attempt now deliberately replays that original \(v1\) prompt/)).toBeVisible();
});

test("scorecard page without a run shows the placeholder", async ({ page }) => {
  await page.goto("/scorecard");
  await expect(page.getByText(/Finish a run in "Run the demo"/)).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Run the demo" })).toBeVisible();
});

test("pilot request form offers Gmail (to/su/body, + preserved), an email-app link, and a copy fallback", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.getByRole("button", { name: "Request a pilot" }).click();

  await page.getByLabel("Name").fill("Asha Verma");
  await page.getByLabel("Seller app or company").fill("QuickKart Seller App");
  await page.getByLabel("Sellers onboarded per month").fill("300");
  await page.getByLabel("WhatsApp").check();
  await page.getByLabel("Message").fill("Interested in a 3-month pilot across 20 sellers.");
  await page.getByRole("button", { name: "Continue" }).click();

  // The address is shown as plain text on this step (both inline and in the
  // preview block below), not just embedded in the links.
  await expect(page.getByText("pilot+test@example.com").first()).toBeVisible();

  const gmailHref = await page.getByRole("link", { name: "Send with Gmail" }).getAttribute("href");
  expect(gmailHref).toBeTruthy();
  const gmailUrl = new URL(gmailHref!);
  expect(gmailUrl.origin + gmailUrl.pathname).toBe("https://mail.google.com/mail/");
  // The raw query string must carry "%2B" for the "+", never a bare "+"
  // (which a form-urlencoded parser, like Gmail's, would read as a space).
  expect(gmailHref).toContain("to=pilot%2Btest%40example.com");
  // And URLSearchParams.get() itself decodes percent-encoding, so reading
  // "to" back out proves the address round-trips correctly, not just that
  // the raw query string happens to look right.
  expect(gmailUrl.searchParams.get("to")).toBe("pilot+test@example.com");
  expect(gmailUrl.searchParams.get("su")).toBe("Pilot request from QuickKart Seller App");
  const gmailBody = gmailUrl.searchParams.get("body") ?? "";
  expect(gmailBody).toContain("Name: Asha Verma");
  expect(gmailBody).toContain("Seller app or company: QuickKart Seller App");
  expect(gmailBody).toContain("Sellers onboarded per month: 300");
  expect(gmailBody).toContain("Catalog sources: WhatsApp");
  expect(gmailBody).toContain("Interested in a 3-month pilot across 20 sellers.");

  const mailHref = await page.getByRole("link", { name: "Use my email app" }).getAttribute("href");
  expect(mailHref).toBe(
    `mailto:pilot+test@example.com?subject=${encodeURIComponent("Pilot request from QuickKart Seller App")}&body=${encodeURIComponent(gmailBody)}`,
  );

  await page.getByRole("button", { name: "Copy details" }).click();
  await expect(page.getByText("Copied.")).toBeVisible();
  const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
  expect(clipboardText).toContain("To: pilot+test@example.com");
  expect(clipboardText).toContain("Subject: Pilot request from QuickKart Seller App");
  expect(clipboardText).toContain("Name: Asha Verma");
});

test("footer appears on every page with the required disclaimer, worded the same everywhere", async ({ page }) => {
  for (const path of ["/", "/demo", "/scorecard", "/kit", "/case-study"]) {
    await page.goto(path);
    await expect(page.getByText(/Personal case-study project\. Not affiliated with ONDC/)).toBeVisible();
    await expect(page.getByText(/ONDC attribute keys are modelled on the public retail v1\.2 specs/)).toBeVisible();
  }
});
