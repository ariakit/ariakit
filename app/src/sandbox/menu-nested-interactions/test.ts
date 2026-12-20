import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { center, movePointer } from "#app/test-utils/browser/pointer.ts";

test("show/hide submenu on click", async () => {
  const editMenu = page.getByRole("menu", { name: "Edit" });
  const button = page.getByRole("button", { name: "Edit" });
  const findMenu = page.getByRole("menu", { name: "Find" });
  const findItem = page.getByRole("menuitem", { name: "Find" });

  await expect.element(editMenu).not.toBeInTheDocument();
  await button.click();
  await expect.element(editMenu).toBeVisible();
  await expect.element(findMenu).not.toBeInTheDocument();
  await findItem.click();
  await expect.element(findMenu).toBeVisible();
  await expect.element(findItem).toHaveFocus();
  await findItem.click();
  await expect.element(findMenu).toBeVisible();
  await expect.element(findItem).toHaveFocus();
  await page.getByRole("menuitem", { name: "Find Next" }).click();
  await expect.element(editMenu).not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

test("show/hide submenu on enter", async () => {
  const findMenu = page.getByRole("menu", { name: "Find" });

  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard("f");
  await expect
    .element(page.getByRole("menuitem", { name: "Find" }))
    .toHaveFocus();
  await expect.element(findMenu).not.toBeInTheDocument();
  await userEvent.keyboard("{Enter}");
  await expect.element(findMenu).toBeVisible();
  await expect
    .element(page.getByRole("menuitem", { name: "Search the Web..." }))
    .toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("menu", { name: "Edit" }))
    .not.toBeInTheDocument();
  await expect.element(findMenu).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Edit" }))
    .toHaveFocus();
});

test("show/hide submenu on space", async () => {
  const speechMenu = page.getByRole("menu", { name: "Speech" });

  await userEvent.tab();
  await userEvent.keyboard(" ");
  await flushFrames();
  await userEvent.keyboard("s");
  await expect
    .element(page.getByRole("menuitem", { name: "Speech" }))
    .toHaveFocus();
  await expect.element(speechMenu).not.toBeInTheDocument();
  // Wait for typeahead delay
  await new Promise((resolve) => setTimeout(resolve, 600));
  await userEvent.keyboard(" ");
  await expect.element(speechMenu).toBeVisible();
  await expect
    .element(page.getByRole("menuitem", { name: "Start Speaking" }))
    .toHaveFocus();
  await userEvent.keyboard(" ");
  await expect
    .element(page.getByRole("menu", { name: "Edit" }))
    .not.toBeInTheDocument();
  await expect.element(speechMenu).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Edit" }))
    .toHaveFocus();
});

test("show/hide submenu on arrow keys", async () => {
  const menu = page.getByRole("menu", { name: "Find" });
  const searchTheWebItem = page.getByRole("menuitem", {
    name: "Search the Web...",
  });
  const findPreviousItem = page.getByRole("menuitem", {
    name: "Find Previous",
  });

  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard("f");
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(menu).not.toBeInTheDocument();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(menu).toBeVisible();
  await expect.element(searchTheWebItem).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(menu).toBeVisible();
  await expect.element(searchTheWebItem).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("menuitem", { name: "Find..." }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("menuitem", { name: "Find Next" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(findPreviousItem).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(findPreviousItem).toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect
    .element(page.getByRole("menuitem", { name: "Find" }))
    .toHaveFocus();
  await expect.element(menu).not.toBeInTheDocument();
});

test("show/hide submenu on mouse hover", async () => {
  const findItem = page.getByRole("menuitem", { name: "Find" });
  const findMenu = page.getByRole("menu", { name: "Find" });
  const findNextItem = page.getByRole("menuitem", { name: "Find Next" });
  const speechItem = page.getByRole("menuitem", { name: "Speech" });
  const speechMenu = page.getByRole("menu", { name: "Speech" });

  await page.getByRole("button", { name: "Edit" }).click();
  await findItem.hover();
  await expect.element(findItem).toHaveFocus();
  await expect.element(findMenu).not.toBeInTheDocument();
  await expect.element(findMenu).toBeVisible();
  await expect.element(findItem).toHaveFocus();
  await findNextItem.hover();
  await expect.element(findMenu).toBeVisible();
  await expect.element(findMenu).toHaveFocus();
  await expect.element(findNextItem).toHaveAttribute("data-active-item");
  await speechItem.hover();
  await expect.element(speechItem).toHaveFocus();
  await expect.element(findMenu).not.toBeInTheDocument();
  await expect.element(speechMenu).not.toBeInTheDocument();
  await expect.element(speechMenu).toBeVisible();
});

test("reopen a submenu on hover after ArrowLeft closes it", async () => {
  const menu = page.getByRole("menu", { name: "Find" });

  await page.getByRole("button", { name: "Edit" }).click();
  const find = page.getByRole("menuitem", { name: "Find" });
  await find.hover();
  await expect.element(menu).toBeVisible();
  await userEvent.keyboard("{ArrowRight}");
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(menu).not.toBeInTheDocument();
  // A mousemove at the same position must not reopen the submenu. Nothing shows
  // a pending open, so wait past the 150ms show timeout.
  await find.hover();
  await new Promise((resolve) => setTimeout(resolve, 200));
  await expect.element(menu).not.toBeInTheDocument();
  await find.hover({ position: { x: 4, y: 4 } });
  await expect.element(menu).toBeVisible();
});

test("hide submenu on escape", async () => {
  const button = page.getByRole("button", { name: "Edit" });

  await button.click();
  await page.getByRole("menuitem", { name: "Find" }).click();
  await page.getByRole("menuitem", { name: "Find Next" }).hover();
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("menu", { name: "Find" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("menu", { name: "Edit" }))
    .not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});

test("typeahead on submenu", async () => {
  await page.getByRole("button", { name: "Edit" }).click();
  await userEvent.keyboard("f");
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("menuitem", { name: "Search the Web..." }))
    .toHaveFocus();
  await userEvent.keyboard("f");
  await expect
    .element(page.getByRole("menuitem", { name: "Find..." }))
    .toHaveFocus();
  await userEvent.keyboard("fffff");
  await expect
    .element(page.getByRole("menuitem", { name: "Find Previous" }))
    .toHaveFocus();
});

test("blur submenu button on mouse leave after hovering over disabled submenu item", async () => {
  const speechItem = page.getByRole("menuitem", { name: "Speech" });

  await page.getByRole("button", { name: "Edit" }).click();
  await speechItem.hover();
  // Hover over the disabled item even though the menu receives the pointer.
  await page
    .getByRole("menuitem", { name: "Stop Speaking" })
    .hover({ force: true });
  await userEvent.pointer({ coords: { x: 8, y: 8 } });
  await expect
    .element(page.getByRole("menu", { name: "Speech" }))
    .not.toBeInTheDocument();
  await expect.element(speechItem).not.toHaveAttribute("data-active-item");
});

test("https://github.com/ariakit/ariakit/issues/4247", async () => {
  await page.getByRole("button", { name: "Edit" }).click();
  await expect.element(page.getByRole("menu", { name: "Edit" })).toBeVisible();
  const find = page.getByRole("menuitem", { name: "Find" });
  await find.hover();
  await expect.element(page.getByRole("menu", { name: "Find" })).toBeVisible();
  const box = page
    .getByRole("menuitem", { name: "Speech" })
    .element()
    .getBoundingClientRect();
  const { x, y } = box;
  await movePointer(center(find), { x: x + 10, y: y + 10 }, 2);
  await expect
    .element(page.getByRole("menu", { name: "Speech" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("menu", { name: "Find" }))
    .not.toBeInTheDocument();
});
