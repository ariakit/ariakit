import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

async function hoverOutside() {
  await userEvent.pointer({ coords: { x: 10, y: 10 } });
}

test("shows the instant tooltip on hover and focus", async () => {
  const tooltip = page.getByRole("tooltip", { name: "Instant tooltip" });

  const anchor = page.getByRole("button", { name: "Instant anchor" });
  await anchor.hover();
  await expect.element(tooltip).toBeVisible();
  await hoverOutside();
  await expect.element(tooltip).not.toBeInTheDocument();
  await userEvent.tab();
  await expect.element(anchor).toHaveFocus();
  await expect.element(tooltip).toBeVisible();
});

test("keeps the label tooltip open when its anchor is clicked", async () => {
  const tooltip = page.getByRole("tooltip", { name: "Bold label" });

  const anchor = page.getByRole("button", { name: "Bold" });
  await anchor.hover();
  await expect.element(tooltip).toBeVisible();
  await anchor.click();
  await expect.element(tooltip).toBeVisible();
  await hoverOutside();
  await expect.element(tooltip).not.toBeInTheDocument();
});

test("keeps the hover-triggered tooltip mounted during leave", async () => {
  const animatedTooltip = page.getByRole("tooltip", {
    name: "Animated tooltip",
  });

  const anchor = page.getByRole("link", { name: "Animated anchor" });
  await anchor.hover();
  await expect.element(animatedTooltip).toBeVisible();
  await hoverOutside();
  await expect
    .element(
      page.getByRole("tooltip", {
        name: "Animated tooltip",
        includeHidden: true,
      }),
    )
    .toBeVisible();
  await expect.element(animatedTooltip).not.toBeInTheDocument();
});

test("keeps the focus-triggered tooltip mounted during leave", async () => {
  const animatedTooltip = page.getByRole("tooltip", {
    name: "Animated tooltip",
  });

  const anchor = page.getByRole("link", { name: "Animated anchor" });
  await userEvent.tab();
  await userEvent.tab();
  await userEvent.tab();
  await expect.element(anchor).toHaveFocus();
  await expect.element(animatedTooltip).toBeVisible();
  await page.getByRole("button", { name: "Bold" }).click();
  await expect
    .element(
      page.getByRole("tooltip", {
        name: "Animated tooltip",
        includeHidden: true,
      }),
    )
    .toBeVisible();
  await expect.element(animatedTooltip).not.toBeInTheDocument();
});

test("Escape from animated tooltip content restores the anchor", async () => {
  const tooltip = page.getByRole("tooltip", { name: "Animated tooltip" });

  const anchor = page.getByRole("link", { name: "Animated anchor" });
  await anchor.hover();
  await expect.element(tooltip).toBeVisible();
  await tooltip.click();
  await userEvent.keyboard("{Escape}");
  await expect.element(anchor).toHaveFocus();
  await expect.element(tooltip).not.toBeInTheDocument();
});

// The tooltips of the sandbox show after 20ms.
const TIMEOUT = 20;

test("hideOnClick hides the tooltip until the pointer leaves the anchor", async () => {
  const anchor = page.getByRole("button", { name: "Italic" });
  const tooltip = page.getByRole("tooltip", { name: "Italic label" });
  await anchor.hover();
  await expect.element(tooltip).toBeVisible();
  await anchor.click();
  await expect.element(tooltip).not.toBeInTheDocument();
  // The pointer moves on the anchor, which doesn't show the tooltip again. The
  // tooltip would show after its timeout, and no state shows that the timeout
  // passed without it.
  await anchor.hover({ position: { x: 2, y: 2 } });
  await anchor.hover({ position: { x: 4, y: 4 } });
  await new Promise((resolve) => setTimeout(resolve, TIMEOUT + 100));
  await expect.element(tooltip).not.toBeInTheDocument();
  // Once the pointer leaves the anchor, the anchor shows it again.
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await anchor.hover();
  await expect.element(tooltip).toBeVisible();
});
