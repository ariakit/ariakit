import { expect, test } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";

// Reads the pixel at a left corner of the button. When that corner is round,
// the pixel is outside its curve, where the hover surface must not show.
async function getCornerPixel(button: Locator, corner: "top" | "bottom") {
  const image = new Image();
  image.src =
    "data:image/png;base64," + (await button.screenshot({ save: false }));
  await image.decode();
  const context = new OffscreenCanvas(1, 1).getContext("2d");
  if (!context) {
    throw new Error("Missing 2D context");
  }
  context.drawImage(image, 0, corner === "top" ? 0 : 1 - image.height);
  return [...context.getImageData(0, 0, 1, 1).data];
}

test("closes the open section when another one opens", async () => {
  const delivery = page.getByRole("button", { name: /^When does my order/ });
  const returns = page.getByRole("button", { name: /^Can I return/ });
  await expect.element(page.getByRole("heading", { level: 3 })).toHaveLength(3);
  await delivery.click();
  await expect.element(page.getByText(/^Orders arrive/)).toBeVisible();
  await returns.click();
  await expect.element(page.getByText(/^Yes, you have 30 days/)).toBeVisible();
  await expect.element(page.getByText(/^Orders arrive/)).not.toBeVisible();
  await expect.element(delivery).toHaveAttribute("aria-expanded", "false");
  await returns.click();
  await expect.element(returns).toHaveAttribute("aria-expanded", "false");
});

test("turns the chevron of the open section", async () => {
  const delivery = page.getByRole("button", { name: /^When does my order/ });
  const returns = page.getByRole("button", { name: /^Can I return/ });
  const chevron = delivery.getByCss(".ui-disclosure-chevron");
  await expect.element(chevron).toHaveStyle({ rotate: "0deg" });
  await delivery.click();
  await expect.element(chevron).toHaveStyle({ rotate: "180deg" });
  await returns.click();
  await expect.element(chevron).toHaveStyle({ rotate: "0deg" });
});

for (const [corner, name] of [
  ["top", /^When does my order/],
  ["bottom", /^Do you wrap/],
] as const) {
  // The heading around the button used to lose the corners of the box.
  test(`keeps the hover surface inside the ${corner} corners of the box`, async () => {
    await commands.emulateMedia({
      colorScheme: "light",
      reducedMotion: "reduce",
    });
    const button = page.getByRole("button", { name });
    await userEvent.pointer({ coords: { x: 0, y: 0 } });
    const plainButton = await button.screenshot({ save: false });
    const plainPixel = await getCornerPixel(button, corner);
    await hoverOver(button);
    // The hover surface shows on the rest of the button.
    await expect
      .poll(() => button.screenshot({ save: false }))
      .not.toBe(plainButton);
    expect(await getCornerPixel(button, corner)).toEqual(plainPixel);
  });
}
