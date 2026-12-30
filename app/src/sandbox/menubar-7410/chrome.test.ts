import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/7410
test("arrow keys open and close the menus of a vertical menubar", async () => {
  const fileItem = page.getByRole("menuitem", { name: "File" });
  const fileMenu = page.getByRole("menu", { name: "File" });
  const newItem = page.getByRole("menuitem", { name: "New" });
  const editItem = page.getByRole("menuitem", { name: "Edit" });

  await userEvent.tab();
  await expect.element(fileItem).toHaveFocus();

  await userEvent.keyboard("{ArrowRight}");
  await expect.element(fileMenu).toBeVisible();
  await expect.element(newItem).toHaveFocus();

  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("menuitem", { name: "Open" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(newItem).toHaveFocus();

  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(fileMenu).not.toBeInTheDocument();
  await expect.element(fileItem).toHaveAttribute("aria-expanded", "false");
  await expect.element(fileItem).toHaveFocus();

  await userEvent.keyboard("{ArrowDown}");
  await expect.element(editItem).toHaveFocus();
  await expect.element(editItem).toHaveAttribute("aria-expanded", "false");
  await expect
    .element(page.getByRole("menu", { name: "Edit" }))
    .not.toBeInTheDocument();

  await userEvent.keyboard("{ArrowUp}");
  await expect.element(fileItem).toHaveFocus();
  await expect.element(fileItem).toHaveAttribute("aria-expanded", "false");
  await expect.element(fileMenu).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7410
test("submenus keep following their parent menu", async () => {
  const shareItem = page.getByRole("menuitem", { name: "Share" });
  const shareMenu = page.getByRole("menu", { name: "Share" });

  await userEvent.tab();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("menuitem", { name: "New" }))
    .toHaveFocus();

  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(shareItem).toHaveFocus();

  await userEvent.keyboard("{ArrowRight}");
  await expect.element(shareMenu).toBeVisible();
  await expect
    .element(page.getByRole("menuitem", { name: "Email" }))
    .toHaveFocus();

  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(shareMenu).not.toBeInTheDocument();
  await expect.element(page.getByRole("menu", { name: "File" })).toBeVisible();
  await expect.element(shareItem).toHaveFocus();

  await userEvent.keyboard("{ArrowLeft}");
  await expect
    .element(page.getByRole("menu", { name: "File" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("menuitem", { name: "File" }))
    .toHaveFocus();
});

// The popover settles its position asynchronously, so poll the geometry instead
// of sampling it once.
function expectGap(
  anchor: Locator,
  popover: Locator,
  getGap: (anchorBox: DOMRect, popoverBox: DOMRect) => number,
) {
  return expect
    .poll(() => {
      const anchorBox = anchor.element().getBoundingClientRect();
      const popoverBox = popover.element().getBoundingClientRect();
      return getGap(anchorBox, popoverBox);
    })
    .toBeGreaterThanOrEqual(0);
}

// https://github.com/ariakit/ariakit/issues/7410
test("menus open beside their vertical menubar item", async () => {
  const file = page.getByRole("menuitem", { name: "File" });
  const menu = page.getByRole("menu", { name: "File" });

  await userEvent.tab();
  await expect.element(file).toHaveFocus();
  // Enter already opens the menu, so this test isolates the placement from the
  // opening key that the test above covers.
  await userEvent.keyboard("{Enter}");
  await expect.element(menu).toBeVisible();
  await expect
    .element(page.getByRole("menuitem", { name: "New" }))
    .toHaveFocus();

  await expectGap(file, menu, (anchor, popover) => {
    return popover.x - (anchor.x + anchor.width - 1);
  });
});

// https://github.com/ariakit/ariakit/issues/7410
test("an explicit placement wins in a right-to-left menubar", async () => {
  const insert = page.getByRole("menuitem", { name: "Insert" });
  const menu = page.getByRole("menu", { name: "Insert" });

  await userEvent.tab();
  await userEvent.tab();
  await expect.element(insert).toHaveFocus();

  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(menu).toBeVisible();
  await expect
    .element(page.getByRole("menuitem", { name: "Image" }))
    .toHaveFocus();

  await expectGap(insert, menu, (anchor, popover) => {
    return anchor.x - (popover.x + popover.width - 1);
  });

  await userEvent.keyboard("{ArrowRight}");
  await expect.element(menu).not.toBeInTheDocument();
  await expect.element(insert).toHaveFocus();

  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("menuitem", { name: "Format" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("menu", { name: "Format" }))
    .not.toBeInTheDocument();
});
