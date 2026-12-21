import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";

// Without JavaScript, the page keeps the server markup, and the code of a card
// can't open.
test.use({ javaScriptEnabled: false });

// The address keeps the room of the code label in narrow browser chrome.
test("Next.js preview cards hide the code label without scripts", async ({
  page,
}) => {
  await page.setViewportSize({ width: 480, height: 800 });
  await gotoAndSettle(page, "/react/recipes/tabs/");
  const card = page.getByRole("region", {
    name: "Tabs with the Next.js App Router",
    exact: true,
  });
  const label = card
    .getByRole("button", { name: "Get code", exact: true })
    .getByText("Get code", { exact: true });
  const getLabelWidth = async () => (await label.boundingBox())?.width;
  await expect.poll(getLabelWidth).toBeLessThanOrEqual(1);
});
