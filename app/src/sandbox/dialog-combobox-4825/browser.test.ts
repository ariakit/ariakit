import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("combobox input preserves scroll position when results change", async () => {
  const blueberryOption = page.getByRole("option", { name: "Blueberry" });

  const combobox = page.getByRole("combobox");
  await expect.element(combobox).toHaveFocus();

  // Type padding spaces followed by "b" to overflow and match multiple items.
  // "b" matches Banana and Blueberry. Adding "a" will change results to just
  // Banana, triggering the async autoSelect effect which causes the virtual
  // focus dance that resets scrollLeft.
  await userEvent.keyboard("                  b");

  await expect
    .element(page.getByRole("option", { name: "Banana" }))
    .toBeVisible();
  await expect.element(blueberryOption).toBeVisible();

  await expect
    .poll(() => (combobox.element() as HTMLInputElement).scrollLeft)
    .toBeGreaterThan(0);

  // Type "a" to change results from [Banana, Blueberry] to [Banana] only. This
  // triggers an async item change (via startTransition), which fires the
  // autoSelect effect and the virtual focus dance.
  await userEvent.keyboard("a");

  await expect.element(blueberryOption).not.toBeInTheDocument();

  await expect
    .poll(() => (combobox.element() as HTMLInputElement).scrollLeft)
    .toBeGreaterThan(0);
});
