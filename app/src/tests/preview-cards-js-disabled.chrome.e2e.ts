import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { gotoAndSettle } from "#app/test-utils/preview.ts";

// Without JavaScript, the page keeps the server markup, and the code of a card
// can't open.
test.use({ javaScriptEnabled: false });

// The address keeps the room of the code label in narrow browser chrome.
test("Next.js preview cards hide the prompt label without scripts", async ({
  page,
}) => {
  await page.setViewportSize({ width: 480, height: 800 });
  await gotoAndSettle(page, "/react/recipes/tabs/");
  const card = page.getByRole("region", {
    name: "Tabs with the Next.js App Router",
  });
  const copyPrompt = card.getByRole("button", { name: "Copy prompt" });
  // Without its label, the button is as wide as it is high.
  const getLabelRoom = async () => {
    const box = await copyPrompt.boundingBox();
    return box && box.width - box.height;
  };
  await expect.poll(getLabelRoom).toBeLessThanOrEqual(1);
});
