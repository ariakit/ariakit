import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
import { testClipboard } from "#app/test-utils/browser/clipboard.ts";

test("expands from a click anywhere on the collapsed code", async () => {
  const code = page.getByCss("pre");
  // Expanded code can still scroll inside, up to the height of the screen, so
  // the height of the area tells the states apart.
  const getHeight = () => code.element().clientHeight;
  const collapsedHeight = getHeight();
  // The top of the code is far from the button at the bottom.
  const box = getBox(code);
  await userEvent.pointer({
    coords: { x: box.x + 80, y: box.y + 40 },
    keys: "[MouseLeft]",
  });
  await expect
    .element(page.getByRole("region", { name: "use-users.ts" }))
    .toHaveFocus();
  await expect.poll(getHeight).toBeGreaterThan(collapsedHeight);
  await page.getByRole("button", { name: "Show fewer lines" }).click();
  await expect
    .element(page.getByRole("button", { name: "Show all 36 lines" }))
    .toHaveFocus();
  await expect.poll(getHeight).toBe(collapsedHeight);
});

test("skips the collapsed code in the tab order", async () => {
  await expect.element(page.getByCss("pre")).toHaveAttribute("tabindex", "-1");
  await expect
    .element(page.getByRole("button", { name: "Show all 36 lines" }))
    .toHaveAttribute("aria-expanded", "false");
  // The collapsed code comes first on the page, so the first tab stop shows
  // that it's skipped. The copy button in the code comes before the expand
  // button.
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Copy use-users.ts" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Show all 36 lines" }))
    .toHaveFocus();
});

testClipboard(
  "copies the collapsed code without expanding it",
  async ({ clipboard }) => {
    // The copy button is in the scroll area, and the click target of the expand
    // button covers the scroll area, so the copy button stays above it.
    await page.getByRole("button", { name: "Copy use-users.ts" }).click();
    await expect
      .element(page.getByRole("button", { name: "Copied" }))
      .toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Show all 36 lines" }))
      .toBeVisible();
    const copied = await clipboard.readText();
    expect(copied.split("\n")).toHaveLength(36);
  },
);

test("doesn't scroll the expanded code when the copy button takes the focus", async () => {
  const code = page.getByCss("pre");
  const getScrollTop = () => code.element().scrollTop;
  await page.getByRole("button", { name: "Show all 36 lines" }).click();
  await expect
    .element(page.getByRole("region", { name: "use-users.ts" }))
    .toHaveFocus();
  code.element().scrollTop = 60;
  // The copy button sticks to the corner of the code, inside its padding, so a
  // scroll padding would scroll the code a bit more on each focus.
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Copy use-users.ts" }))
    .toHaveFocus();
  await userEvent.tab({ shift: true });
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Copy use-users.ts" }))
    .toHaveFocus();
  expect(getScrollTop()).toBe(60);
});

test("puts the collapse button after the code and its copy button in the tab order", async () => {
  await page.getByRole("button", { name: "Show all 36 lines" }).click();
  await expect
    .element(page.getByRole("region", { name: "use-users.ts" }))
    .toHaveFocus();
  // The copy button is in the panel of the code, and the collapse button is in
  // a row under it.
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Copy use-users.ts" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Show fewer lines" }))
    .toHaveFocus();
});

test("fits the expanded block on the screen", async () => {
  // All 36 lines are taller than the screen, so the code scrolls inside and the
  // title and the collapse button stay in view.
  await page.getByRole("button", { name: "Show all 36 lines" }).click();
  await expect
    .element(page.getByText("use-users.ts"))
    .toBeInViewport({ ratio: 1 });
  await expect
    .element(page.getByRole("button", { name: "Show fewer lines" }))
    .toBeInViewport({ ratio: 1 });
});

test("shows the first lines again after a scroll inside the expanded code", async () => {
  const code = page.getByCss("pre");
  const firstLine = code.getByCss(".line").first();
  await page.getByRole("button", { name: "Show all 36 lines" }).click();
  // The expanded code stops at a height that follows the screen and scrolls
  // inside, so a wheel over it scrolls the code, not the page.
  await code.wheel({ delta: { y: 2000 } });
  await expect.element(firstLine).not.toBeInViewport();
  await page.getByRole("button", { name: "Show fewer lines" }).click();
  await expect.element(firstLine).toBeInViewport();
});

test("moves the focus to the code that the buttons control", async () => {
  const code = page.getByCss("pre").element();
  await expect
    .element(page.getByRole("button", { name: "Show all 36 lines" }))
    .toHaveAttribute("aria-controls", code.id);
  await page.getByRole("button", { name: "Show all 36 lines" }).click();
  await expect
    .element(page.getByRole("region", { name: "use-users.ts" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("button", { name: "Show fewer lines" }))
    .toHaveAttribute("aria-expanded", "true");
  await expect
    .element(page.getByRole("button", { name: "Show fewer lines" }))
    .toHaveAttribute("aria-controls", code.id);
});

test("collapses with the button below the code", async () => {
  await page.getByRole("button", { name: "Show all 36 lines" }).click();
  await page.getByRole("button", { name: "Show fewer lines" }).click();
  await expect
    .element(page.getByRole("button", { name: "Show all 36 lines" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("button", { name: "Show fewer lines" }))
    .not.toBeInTheDocument();
});
