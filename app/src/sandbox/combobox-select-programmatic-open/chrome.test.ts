import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { expectVerticallyCentered } from "#app/test-utils/browser/scroll.ts";

// Focus is asserted only at the end, so the presentation assertion above it
// still runs against the unfixed behavior instead of being skipped by an
// earlier failure.
// https://github.com/ariakit/ariakit/issues/7068
test("presents options that arrive after the open", async () => {
  await userEvent.keyboard("{F2}");
  await expect.element(page.getByRole("listbox")).toBeVisible();
  // Pins that Onion registers after the open instead of being there all along,
  // which is the whole point of this test.
  await expect
    .element(page.getByRole("option", { name: "Onion" }))
    .toHaveLength(0);

  await page.getByRole("button", { name: "Load all vegetables" }).click();

  const onion = page.getByRole("option", { name: "Onion" });
  await expect.element(onion).toHaveAttribute("data-active-item");
  await expectVerticallyCentered(page.getByRole("listbox"), onion);
  await expect
    .element(page.getByRole("combobox", { name: "Vegetable" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7068
test("abandons the presentation when focus leaves before the options arrive", async () => {
  await userEvent.keyboard("{F2}");
  await expect
    .element(page.getByRole("combobox", { name: "Vegetable" }))
    .toHaveFocus();
  // The presentation is still waiting for its target, which is what makes the
  // focus move below an abandonment rather than a no-op.
  await expect
    .element(page.getByRole("option", { name: "Onion" }))
    .toHaveLength(0);

  await page.getByRole("textbox", { name: "Note" }).click();
  await page.getByRole("button", { name: "Load all vegetables" }).click();

  await expect
    .element(page.getByRole("option", { name: "Onion" }))
    .toHaveAttribute("data-active-item");
  await expect.element(page.getByRole("listbox")).toBeVisible();

  // An abandoned presentation has no positive state for its cancellation, so
  // cross the registration's frame checkpoint before sampling.
  await flushFrames();
  await expect
    .element(page.getByRole("textbox", { name: "Note" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("listbox"))
    .toHaveProperty("scrollTop", 0);
});

// A programmatic open is the app deciding to show the popup, so it takes focus
// like an interactive one instead of deferring to whoever held it.
// https://github.com/ariakit/ariakit/issues/7068
test("takes focus even when another element owns it", async () => {
  const note = page.getByRole("textbox", { name: "Note" });
  await note.click();
  await expect.element(note).toHaveFocus();

  await userEvent.keyboard("{F2}");

  await expect.element(page.getByRole("listbox")).toBeVisible();
  await expect
    .element(page.getByRole("combobox", { name: "Vegetable" }))
    .toHaveFocus();
});

// The select is the only control for this popup, so it stays the element that
// announces the open state no matter who held focus when the open happened.
// https://github.com/ariakit/ariakit/issues/7080
test("announces the select as expanded when another element owns focus", async () => {
  const select = page.getByRole("combobox", { name: "Vegetable" });
  const note = page.getByRole("textbox", { name: "Note" });
  await note.click();
  await expect.element(note).toHaveFocus();
  await expect.element(select).toHaveAttribute("aria-expanded", "false");

  await userEvent.keyboard("{F2}");

  await expect.element(page.getByRole("listbox")).toBeVisible();
  await expect.element(select).toHaveAttribute("aria-expanded", "true");
});
