import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox, hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";

// https://github.com/ariakit/ariakit/issues/8089
test("moves the shared tooltip to the next link on hover", async () => {
  const inbox = page.getByRole("link", { name: "Inbox" });
  const calendar = page.getByRole("link", { name: "Calendar" });
  await hoverOver(inbox);
  await expect
    .element(page.getByRole("tooltip", { name: "Inbox" }))
    .toBeVisible();
  await calendar.hover();
  const tooltip = page.getByRole("tooltip", { name: "Calendar" });
  await expect.element(tooltip).toBeVisible();
  // The links share one tooltip element.
  await expect.element(page.getByRole("tooltip")).toHaveLength(1);
  // The tooltip ends at the right side of the link, centered on it.
  await expect
    .poll(() => {
      const link = getBox(calendar);
      const box = getBox(tooltip);
      if (box.left <= link.right) return Number.POSITIVE_INFINITY;
      const linkCenter = link.y + link.height / 2;
      const boxCenter = box.y + box.height / 2;
      return Math.abs(linkCenter - boxCenter);
    })
    .toBeLessThan(1);
});

test("follows keyboard focus and hides on Escape", async () => {
  await userEvent.tab();
  await expect.element(page.getByRole("link", { name: "Inbox" })).toHaveFocus();
  await expect
    .element(page.getByRole("tooltip", { name: "Inbox" }))
    .toBeVisible();
  await userEvent.tab();
  await expect
    .element(page.getByRole("link", { name: "Calendar" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("tooltip", { name: "Calendar" }))
    .toBeVisible();
  await expect.element(page.getByRole("tooltip")).toHaveLength(1);
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("tooltip", { name: "Calendar" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("link", { name: "Calendar" }))
    .toHaveFocus();
});

test("marks the clicked section as the current page", async () => {
  await page.getByRole("link", { name: "Files" }).click();
  await expect
    .element(page.getByRole("link", { name: "Files" }))
    .toHaveAttribute("aria-current", "page");
  await expect
    .element(page.getByRole("heading", { name: "Files" }))
    .toBeVisible();
});
