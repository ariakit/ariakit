import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

// Firefox starts the next Tab from the place of the press, so only these
// engines can show whether the strip took focus.
// https://github.com/ariakit/ariakit/issues/8757
test("moves focus to the selected tab after a press on empty space", async () => {
  const list = page.getByRole("tablist", { name: "Documentation" });
  await expect.element(list).toHaveAttribute("tabindex", "-1");
  const selected = page.getByRole("tab", { name: "Overview" });
  const listBox = getBox(list);
  const tabBox = getBox(selected);
  // The strip is taller than its tabs, so the space below them is the strip.
  const tabBottom = tabBox.bottom - listBox.top;
  expect(tabBottom).toBeLessThan(listBox.height - 2);
  await list.click({
    position: { x: tabBox.width / 2, y: (tabBottom + listBox.height) / 2 },
  });
  await expect.element(list).not.toHaveFocus();
  await userEvent.tab();
  await expect.element(selected).toHaveFocus();
});
