import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

async function hoverOutside() {
  await userEvent.pointer({ coords: { x: 10, y: 10 } });
}

const labels = [
  "default",
  "portal",
  "modal",
  "unmount portal",
  "unmount modal",
] as const;

const nonModalLabels = labels.filter((label) => !label.includes("modal"));

afterEach(async () => {
  await hoverOutside();
});

describe.each(labels)("%s", (label) => {
  test("show/hide tooltip on hover", async () => {
    const tooltip = page.getByRole("tooltip", { name: label });

    await page.getByRole("button", { name: label }).hover();
    await expect.element(tooltip).toBeVisible();
    await hoverOutside();
    await expect.element(tooltip).not.toBeInTheDocument();
  });

  test("hide tooltip by clicking on menu button", async () => {
    const button = page.getByRole("button", { name: label });
    const tooltip = page.getByRole("tooltip", { name: label });

    await button.hover();
    await expect.element(tooltip).toBeVisible();
    await button.click();
    await expect.element(page.getByRole("menu", { name: label })).toBeVisible();
    await expect.element(page.getByRole("menu", { name: label })).toHaveFocus();
    await expect.element(tooltip).not.toBeInTheDocument();
  });

  test("do not show tooltip on hover after clicking on menu button", async () => {
    const tooltip = page.getByRole("tooltip", { name: label });

    await page.getByRole("button", { name: label }).hover();
    await expect.element(tooltip).toBeVisible();
    await page.getByRole("button", { name: label }).click();
    await expect.element(page.getByRole("menu", { name: label })).toBeVisible();
    await expect.element(tooltip).not.toBeInTheDocument();
    // A modal backdrop covers the disclosure. Move over its real position and
    // let the browser determine which element receives the pointer.
    const button = page.getByRole("button", {
      name: label,
      includeHidden: true,
    });
    await button.hover({ force: true, position: { x: 4, y: 4 } });
    await button.hover({ force: true, position: { x: 8, y: 8 } });
    await expect.element(tooltip).not.toBeInTheDocument();
  });

  test("but show tooltip on hover after clicking on menu button and then hovering outside unless it's modal", async () => {
    const tooltip = page.getByRole("tooltip", { name: label });

    await page.getByRole("button", { name: label }).hover();
    await expect.element(tooltip).toBeVisible();
    await page.getByRole("button", { name: label }).click();
    await expect.element(page.getByRole("menu", { name: label })).toBeVisible();
    await expect.element(tooltip).not.toBeInTheDocument();
    await hoverOutside();
    // A modal backdrop covers the disclosure. Move over its real position and
    // let the browser determine which element receives the pointer.
    const button = page.getByRole("button", {
      name: label,
      includeHidden: true,
    });
    await button.hover({ force: true, position: { x: 4, y: 4 } });
    await button.hover({ force: true, position: { x: 8, y: 8 } });
    if (label.includes("modal")) {
      await expect.element(tooltip).not.toBeInTheDocument();
    } else {
      await expect.element(tooltip).toBeVisible();
    }
  });

  test("show tooltip again after closing menu with esc", async () => {
    await page.getByRole("button", { name: label }).click();
    await expect.element(page.getByRole("menu", { name: label })).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect
      .element(page.getByRole("menu", { name: label }))
      .not.toBeInTheDocument();
    await expect
      .element(page.getByRole("tooltip", { name: label }))
      .toBeVisible();
  });
});

describe.each(nonModalLabels)("%s", (label) => {
  test("tooltip closes when re-opening the menu", async () => {
    const button = page.getByRole("button", { name: label });
    const tooltip = page.getByRole("tooltip", { name: label });

    await button.hover();
    await expect.element(tooltip).toBeVisible();
    await button.click();
    await expect.element(page.getByRole("menu", { name: label })).toBeVisible();
    await expect.element(tooltip).not.toBeInTheDocument();
    await hoverOutside();
    await button.hover();
    await expect.element(tooltip).toBeVisible();
    await button.click();
    await button.click();
    await expect.element(page.getByRole("menu", { name: label })).toBeVisible();
    await expect.element(tooltip).not.toBeInTheDocument();
  });

  describe("with timeout", () => {
    beforeEach(async () => {
      await page.getByRole("textbox", { name: "Timeout" }).click();
      await userEvent.keyboard("200");
      await expect
        .element(page.getByRole("textbox", { name: "Timeout" }))
        .toHaveValue("200");
    });

    test("do not show tooltip with timeout after clicking on menu button before the tooltip is shown", async () => {
      const button = page.getByRole("button", { name: label });
      const tooltip = page.getByRole("tooltip", { name: label });

      await button.hover();
      await expect.element(tooltip).not.toBeInTheDocument();
      await button.click();
      await expect
        .element(page.getByRole("menu", { name: label }))
        .toBeVisible();
      await expect.element(tooltip).not.toBeInTheDocument();
      await button.hover();
      await new Promise((resolve) => setTimeout(resolve, 200));
      await expect.element(tooltip).not.toBeInTheDocument();
      // Can show tooltip after the mouse re-enters the anchor.
      await hoverOutside();
      await button.hover();
      await expect.element(tooltip).not.toBeInTheDocument();
      await expect.element(tooltip).toBeVisible();
    });
  });
});

test("compose VisuallyHidden, TooltipAnchor, and MenuButton", async () => {
  const tooltip = page.getByRole("tooltip", {
    name: "Accessibility Shortcuts",
  });
  const menu = page.getByRole("menu", { name: "Accessibility Shortcuts" });

  const button = page.getByRole("button", { name: "Accessibility Shortcuts" });
  expect(button.element().querySelector("span")).toMatchTextContent(
    "Accessibility Shortcuts",
  );

  await button.hover();
  await expect.element(tooltip).toBeVisible();
  await hoverOutside();
  await expect.element(tooltip).not.toBeInTheDocument();

  await button.hover();
  await button.click();
  await expect.element(menu).toBeVisible();
  await expect.element(menu).toHaveFocus();
  await expect.element(tooltip).not.toBeInTheDocument();
});
