import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
import { movePointer } from "#app/test-utils/browser/pointer.ts";
import { getGrowthGap } from "./browser.test-helper.ts";

test("brings a new note into view at the end of a full row", async () => {
  await page.viewport(900, 500);
  const newNote = page.getByRole("button", { name: "New note" });
  for (let count = 1; count <= 5; count++) {
    await newNote.click();
  }
  const tab = page.getByRole("tab", { name: "Note 5" });
  await expect.element(tab).toHaveAttribute("aria-selected", "true");
  // The strip clips the tabs that are out of its view.
  await expect.element(tab).toBeInViewport({ ratio: 1 });
});

test("keeps the selected note whole in view while the row gets narrower", async () => {
  await page.viewport(900, 500);
  const newNote = page.getByRole("button", { name: "New note" });
  for (let count = 1; count <= 5; count++) {
    await newNote.click();
  }
  const tab = page.getByRole("tab", { name: "Note 5" });
  await expect.element(tab).toBeInViewport({ ratio: 1 });
  // The note shows whole while it grows in too, and the strip then scrolls to
  // the grown note on its own.
  await expect
    .poll(() => getGrowthGap(tab, page.getByRole("tab", { name: "Note 4" })))
    .toBeLessThan(0.5);
  // The tabs are as wide as the window at most, so a narrower window makes the
  // strip narrower in steps, like a sidebar that opens beside it.
  for (const width of [480, 440, 400, 360]) {
    await page.viewport(width, 500);
    await expect
      .poll(
        () => getBox(page.getByRole("tablist", { name: "Open notes" })).right,
      )
      .toBeLessThanOrEqual(width);
    await expect.element(tab).toBeInViewport({ ratio: 1 });
  }
});

test("moves a note to the place where the pointer drops it", async () => {
  const tab = page.getByRole("tab", { name: "Workshop" });
  const next = page.getByRole("tab", { name: "Trip" });
  await expect.element(tab).toHaveAttribute("aria-selected", "false");
  const from = getBox(tab);
  const to = getBox(next);

  const y = from.y + from.height / 2;
  const start = { x: from.x + from.width / 2, y };
  const end = { x: to.x + to.width / 2, y };
  await userEvent.pointer({ coords: start, keys: "[MouseLeft>]" });
  await movePointer(start, end, 8);
  // The other note makes room before the drop.
  await expect.poll(() => getBox(next).x).toBeCloseTo(from.x, 0);
  await userEvent.pointer("[/MouseLeft]");
  await expect
    .poll(() =>
      page
        .getByRole("tab")
        .elements()
        .map((element) => element.textContent),
    )
    .toEqual(["Groceries", "Trip", "Workshop"]);
  // The drag selects the note.
  await expect.element(tab).toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "Workshop" }))
    .toBeVisible();
});
