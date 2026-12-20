import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const midwayToShowTimeout = 250;

// https://github.com/ariakit/ariakit/issues/8089
test("moves a shared tooltip to the next anchor while it is active", async () => {
  await userEvent.pointer({ coords: { x: 0, y: 0 } });

  await page.getByRole("button", { name: "Shared first anchor" }).hover();
  await expect
    .element(page.getByRole("tooltip", { name: "Shared first tooltip" }))
    .toBeVisible();

  const secondAnchor = page.getByRole("button", {
    name: "Shared second anchor",
  });
  await secondAnchor.hover();
  const secondTooltip = page.getByRole("tooltip", {
    name: "Shared second tooltip",
  });
  await expect
    .element(secondTooltip, { timeout: midwayToShowTimeout })
    .toBeVisible();
  await expect
    .poll(() => {
      const anchorBox = secondAnchor.element().getBoundingClientRect();
      const tooltipBox = secondTooltip.element().getBoundingClientRect();
      const anchorCenterX = anchorBox.x + anchorBox.width / 2;
      const tooltipCenterX = tooltipBox.x + tooltipBox.width / 2;
      return Math.abs(tooltipCenterX - anchorCenterX);
    })
    .toBeLessThan(1);
});

// https://github.com/ariakit/ariakit/issues/8093
test("marks tooltips that show or hide at once because of the skip window", async () => {
  const boldButton = page.getByRole("button", { name: "Bold" });

  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  const boldTooltip = page.getByRole("tooltip", { name: "Bold tooltip" });
  const italicTooltip = page.getByRole("tooltip", { name: "Italic tooltip" });

  boldButton.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await boldButton.hover();
  await expect.element(boldTooltip).toBeVisible();
  await expect.element(boldTooltip).not.toHaveAttribute("data-instant");

  await page.getByRole("button", { name: "Italic" }).hover();
  await expect.element(italicTooltip).toBeVisible();
  await expect.element(italicTooltip).toHaveAttribute("data-instant");
  // The style rule for data-instant skips the 2s exit transition of the
  // replaced tooltip, so it hides well before that transition would end.
  await expect.element(boldTooltip, { timeout: 1000 }).not.toBeInTheDocument();

  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect.element(italicTooltip).toHaveAttribute("data-leave");
  // A normal hide removes the mark at once, so the exit transition runs.
  await expect
    .element(italicTooltip, { timeout: 100 })
    .not.toHaveAttribute("data-instant");
  await expect
    .element(italicTooltip, { timeout: 3000 })
    .not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/8093
test("marks a leaving tooltip when another tooltip replaces it", async () => {
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  const bold = page.getByRole("button", { name: "Bold" });
  const boldTooltip = page.getByRole("tooltip", { name: "Bold tooltip" });

  bold.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await bold.hover();
  await expect.element(boldTooltip).toHaveStyle("opacity: 1");

  // Moving through the gap between the anchors starts the normal exit
  // transition before the next tooltip shows.
  const box = bold.element().getBoundingClientRect();
  await userEvent.pointer({
    coords: { x: box.x + box.width + 20, y: box.y + box.height / 2 },
  });
  await expect.element(boldTooltip).toHaveAttribute("data-leave");
  await expect.element(boldTooltip).not.toHaveAttribute("data-instant");

  await page.getByRole("button", { name: "Italic" }).hover();
  await expect
    .element(page.getByRole("tooltip", { name: "Italic tooltip" }))
    .toHaveAttribute("data-instant");
  await expect.element(boldTooltip).toHaveAttribute("data-instant");
  // The style rule for data-instant cancels the running 2s exit transition.
  await expect.element(boldTooltip, { timeout: 600 }).toHaveStyle("opacity: 0");
});
