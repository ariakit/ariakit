import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { tabInto } from "#app/test-utils/browser/ariakit-ui.ts";

// Firefox makes a row that overflows a tab stop, before its items. Safari
// leaves links out of the Tab order by default.
// https://github.com/ariakit/ariakit/issues/8757
test.each([
  ["Narrow", "radio"],
  ["Narrow tabs", "tab"],
  ["Narrow buttons", "link"],
  ["Narrow navigation", "link"],
] as const)("%s: moves focus to an item of the row", async (title, role) => {
  const box = page.getByRole("article", { name: title, exact: true });
  const row = box.getByCss("[data-scroller-overflow='x']");
  await expect.element(row).toBeInTheDocument();
  await tabInto(box);
  await expect
    .poll(() =>
      row
        .getByRole(role)
        .elements()
        .some((item) => item === document.activeElement),
    )
    .toBe(true);
});
