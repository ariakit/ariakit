import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";

// Mouse clicks at a point reach only the viewport, so the element scrolls into
// view first.
function getBox(locator: Locator) {
  const element = locator.element();
  element.scrollIntoView({ block: "nearest", inline: "nearest" });
  const box = element.getBoundingClientRect();
  expect(box.width).toBeGreaterThan(0);
  expect(box.height).toBeGreaterThan(0);
  return box;
}

test("gives the pointer in the gap to the button after it", async () => {
  // A gap class on a group with $gap="unset" sets the gap of the frame too.
  for (const name of ["Wide gap", "Gap class"]) {
    await page.mark(name, async () => {
      const group = page.getByRole("group", { name });
      const bold = getBox(group.getByRole("button", { name: "Bold" }));
      const italic = getBox(group.getByRole("button", { name: "Italic" }));
      const gap = italic.x - (bold.x + bold.width);
      expect(gap).toBeGreaterThan(8);
      await userEvent.pointer({
        coords: {
          x: bold.x + bold.width + gap / 2,
          y: italic.y + italic.height / 2,
        },
        keys: "[MouseLeft]",
      });
      await expect
        .element(group.getByRole("button", { name: "Italic" }))
        .toHaveAttribute("aria-pressed", "true");
      await expect
        .element(group.getByRole("button", { name: "Bold" }))
        .toHaveAttribute("aria-pressed", "false");
    });
  }
});

// Firefox resolved the em of a named step against the text around the group, so
// the hit area of Italic reached into Bold.
// https://github.com/ariakit/ariakit/issues/8637
test("keeps the pointer of a small group on its own button", async () => {
  const group = page.getByRole("group", { name: "Small text" });
  const bold = getBox(group.getByRole("button", { name: "Bold" }));
  await userEvent.pointer({
    coords: { x: bold.x + bold.width - 2, y: bold.y + bold.height / 2 },
    keys: "[MouseLeft]",
  });
  await expect
    .element(group.getByRole("button", { name: "Bold" }))
    .toHaveAttribute("aria-pressed", "true");
  await expect
    .element(group.getByRole("button", { name: "Italic" }))
    .toHaveAttribute("aria-pressed", "false");
});

test("keeps the pointer of a group without a gap on its own button", async () => {
  const group = page.getByRole("group", { name: "Unset gap" });
  const bold = getBox(group.getByRole("button", { name: "Bold" }));
  const italic = getBox(group.getByRole("button", { name: "Italic" }));
  // The frame around the group has a 24px gap. A point on Bold that close to
  // Italic must stay on Bold.
  await userEvent.pointer({
    coords: {
      x: Math.min(bold.x + bold.width, italic.x) - 4,
      y: bold.y + bold.height / 2,
    },
    keys: "[MouseLeft]",
  });
  await expect
    .element(group.getByRole("button", { name: "Bold" }))
    .toHaveAttribute("aria-pressed", "true");
  await expect
    .element(group.getByRole("button", { name: "Italic" }))
    .toHaveAttribute("aria-pressed", "false");
});

test("keeps the pointer of a group that isn't a frame on its own button", async () => {
  for (const name of ["No frame", "No frame or gap"]) {
    await page.mark(name, async () => {
      const group = page.getByRole("group", { name });
      const bold = getBox(group.getByRole("button", { name: "Bold" }));
      // The frame around the group has a 24px gap, wider than the gap of the
      // group.
      await userEvent.pointer({
        coords: { x: bold.x + bold.width - 4, y: bold.y + bold.height / 2 },
        keys: "[MouseLeft]",
      });
      await expect
        .element(group.getByRole("button", { name: "Bold" }))
        .toHaveAttribute("aria-pressed", "true");
      await expect
        .element(group.getByRole("button", { name: "Italic" }))
        .toHaveAttribute("aria-pressed", "false");
    });
  }
});
