import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";
import { SHOW_TIMEOUT, watchOpening } from "#app/test-utils/browser/tooltip.ts";

test("names the icon buttons and shows their shortcuts", async () => {
  const bold = page.getByRole("button", { name: "Bold" });
  const apple = /Mac|iPhone|iPad/.test(navigator.platform);
  await expect
    .element(bold)
    .toHaveAttribute("aria-keyshortcuts", apple ? "Meta+B" : "Control+B");
  await hoverOver(bold);
  const name = apple ? /^Bold\s*⌘\s*B$/ : /^Bold\s*Ctrl\+\s*B$/;
  await expect.element(page.getByRole("tooltip", { name })).toBeVisible();
});

test("shows the next tooltip at once while the pointer moves along the toolbar", async () => {
  const bold = page.getByRole("button", { name: "Bold" });
  const italic = page.getByRole("button", { name: "Italic" });
  await hoverOver(bold);
  await expect
    .element(page.getByRole("tooltip", { name: /^Bold/ }))
    .toBeVisible();
  const opening = watchOpening(italic, "Italic");
  await italic.hover();
  const { delay, animations } = await opening();
  // Without the skip window, the tooltip would wait for the show timeout.
  expect(delay).toBeLessThan(SHOW_TIMEOUT);
  // The tooltip still plays its enter animation.
  expect(animations).toBeGreaterThan(0);
  // The replaced tooltip skips its exit transition, so the two tooltips don't
  // overlap: it is already unmounted, or it no longer paints. A retrying
  // assertion would also pass after a fade.
  const boldOpacities = page
    .getByRole("tooltip", { name: /^Bold/, includeHidden: true })
    .elements()
    .map((element) => getComputedStyle(element).opacity);
  expect(boldOpacities.filter((opacity) => opacity !== "0")).toEqual([]);
  await expect
    .element(page.getByRole("tooltip", { name: /^Italic/ }))
    .toBeVisible();
  await expect.element(page.getByRole("tooltip")).toHaveLength(1);
});

test("shows the tooltip on keyboard focus and hides it on Escape", async () => {
  await userEvent.tab();
  const bold = page.getByRole("button", { name: "Bold" });
  await expect.element(bold).toHaveFocus();
  await expect
    .element(page.getByRole("tooltip", { name: /^Bold/ }))
    .toBeVisible();
  // The toolbar moves focus with the arrow keys, and the tooltip follows.
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("button", { name: "Italic" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("tooltip", { name: /^Italic/ }))
    .toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("tooltip", { name: /^Italic/ }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Italic" }))
    .toHaveFocus();
});
