import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("composite items merged with menu buttons are reachable via arrow keys", async () => {
  // The menu button in the first row must be reachable with ArrowRight from its
  // preceding sibling. It's a `CompositeItem` wrapped in a `MenuProvider`, so
  // before the fix it was registered in the menu's own composite store instead
  // of the outer composite store, and arrow navigation skipped it.
  page.getByRole("button", { name: "Button A1" }).element().focus();
  await expect
    .element(page.getByRole("button", { name: "Button A1" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("button", { name: "Menu A2" }))
    .toHaveFocus();

  // Two-dimensional navigation: moving down a row and then right must also
  // reach the menu button in the second row.
  page.getByRole("button", { name: "Button A1" }).element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("button", { name: "Button B1" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("button", { name: "Menu B2" }))
    .toHaveFocus();
});
