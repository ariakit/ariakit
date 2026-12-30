import type { Locator } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import { flushFrames, gotoAndSettle } from "#app/test-utils/preview.ts";
import {
  getPreviewViewport,
  getViewportEdge,
  waitForFrameHydration,
  waitForShownFrame,
} from "./preview-cards.e2e-helper.ts";

// Chrome and Firefox clear a search field with an Escape that the page doesn't
// prevent, after the keydown event. A read-only field keeps its value. WebKit
// in Playwright keeps the value of any field.
async function addSearchFields(container: Locator) {
  await container.evaluate((element) => {
    const doc = element.ownerDocument;
    for (const label of ["Search", "Read-only search"]) {
      const input = doc.createElement("input");
      input.type = "search";
      input.value = "query";
      input.readOnly = label !== "Search";
      input.setAttribute("aria-label", label);
      element.append(input);
    }
  });
}

test("Escape keeps preview card frames active while it clears a search field", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/combobox-group/");
  const iframe = page.locator('iframe[title="Combobox Group"]');
  const frame = await waitForFrameHydration(iframe);
  const root = frame.locator("html");

  await expect(iframe.locator("xpath=..")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  // A click in the frame below the example is outside the popup that the
  // example opened, which would take each Escape.
  const frameBox = await iframe.boundingBox();
  if (!frameBox) throw new Error("The frame has no box");
  await iframe.click({ position: { x: 8, y: frameBox.height - 8 } });
  await expect(frame.getByRole("listbox")).not.toBeVisible();
  await addSearchFields(frame.locator("body"));
  const search = frame.getByRole("searchbox", { name: "Search", exact: true });
  const readOnlySearch = frame.getByRole("searchbox", {
    name: "Read-only search",
  });

  await search.click();
  await expect(root).toHaveAttribute("data-preview-active", "");
  await page.keyboard.press("Escape");
  await expect(search).toHaveValue("");
  // An Escape that the page doesn't handle makes the frame inactive after a
  // task that checks the field, a message to the card, and one back.
  await flushFrames(page);
  await expect(root).toHaveAttribute("data-preview-active", "");
  // With the field empty, the next Escape makes the frame inactive.
  await page.keyboard.press("Escape");
  await expect(root).not.toHaveAttribute("data-preview-active", "");

  // The browser keeps the value of a read-only field, so the Escape makes the
  // frame inactive.
  await readOnlySearch.click();
  await expect(root).toHaveAttribute("data-preview-active", "");
  await page.keyboard.press("Escape");
  await expect(root).not.toHaveAttribute("data-preview-active", "");
  await expect(readOnlySearch).toHaveValue("query");
});

test("Escape keeps inline previews active while it clears a search field", async ({
  page,
}) => {
  await gotoAndSettle(page, "/react/recipes/breadcrumb/");
  const article = page.getByRole("region", {
    name: "Whole-Step Select for Switching Neighbors",
  });
  await article.scrollIntoViewIfNeeded();
  // Astro removes the ssr attribute of the island before React finishes the
  // hydration, which drops the fields that the test adds to the viewport. The
  // card measures the range of its resize handle only after that.
  await article
    .getByRole("separator", { name: "Resize preview", includeHidden: true })
    .and(page.locator(":not([aria-valuemax='0'])"))
    .waitFor({ state: "attached" });
  const viewport = await getPreviewViewport(article);
  const inactiveEdge = await getViewportEdge(viewport);
  await addSearchFields(viewport);
  const search = article.getByRole("searchbox", {
    name: "Search",
    exact: true,
  });
  const readOnlySearch = article.getByRole("searchbox", {
    name: "Read-only search",
  });

  await search.click();
  await expect.poll(() => getViewportEdge(viewport)).not.toBe(inactiveEdge);
  await page.keyboard.press("Escape");
  await expect(search).toHaveValue("");
  // An Escape that the example doesn't handle makes the preview inactive after
  // a task that checks the field, and the card updates its border on the next
  // frame.
  await flushFrames(page);
  expect(await getViewportEdge(viewport)).not.toBe(inactiveEdge);
  // With the field empty, the next Escape makes the preview inactive.
  await page.keyboard.press("Escape");
  await expect.poll(() => getViewportEdge(viewport)).toBe(inactiveEdge);

  // The browser keeps the value of a read-only field, so the Escape makes the
  // preview inactive.
  await readOnlySearch.click();
  await expect.poll(() => getViewportEdge(viewport)).not.toBe(inactiveEdge);
  await page.keyboard.press("Escape");
  await expect.poll(() => getViewportEdge(viewport)).toBe(inactiveEdge);
  await expect(readOnlySearch).toHaveValue("query");
});

test("preview cards keep the docs page in place while their examples open dialogs", async ({
  page,
}) => {
  // Safari doesn't run this test. It runs the animation frames of a frame below
  // the screen only every few seconds, so its card takes long to show it.
  await page.setViewportSize({ width: 1440, height: 800 });
  await gotoAndSettle(page, "/react/recipes/dialog/");
  // The elements that these dialogs focus are below the screen. A card shows
  // its frame once the dialog opens, and this wait doesn't scroll to the card.
  for (const title of ["Header with Icon", "Destructive Confirmation"]) {
    const iframe = await waitForShownFrame(page, title);
    const dialog = iframe.contentFrame().locator("[role$=dialog]");
    await expect(dialog).toBeVisible();
  }
  // A dialog scrolls the element that it focuses into view right after it
  // shows, which no page state reports.
  await flushFrames(page);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
