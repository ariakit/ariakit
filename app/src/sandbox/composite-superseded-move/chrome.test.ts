import { expect, test } from "vitest";
import { page } from "vitest/browser";

/**
 * Asks for a tool that has not loaded yet. The move counts as a request like
 * any other, but nothing can carry it out until the item registers.
 */
async function askForZoom() {
  await page.getByRole("button", { name: "Focus zoom tool" }).click();
  await expect
    .element(page.getByRole("option", { name: "Zoom" }))
    .not.toBeInTheDocument();
}

function handOffControl() {
  return page.getByRole("checkbox", { name: "Hand off composite behavior" });
}

async function handOff() {
  await handOffControl().click();
  await expect.element(handOffControl()).toBeChecked();
}

async function takeBack() {
  await handOffControl().click();
  await expect.element(handOffControl()).not.toBeChecked();
}

// Pins the harness: with no move behind it, the `composite` prop switching off
// and on moves nothing on its own.
test("keeps focus when untouched composite behavior comes back", async () => {
  await handOff();

  await takeBack();

  await expect.element(handOffControl()).toHaveFocus();
});

// Pins the other half: with nothing taking the request over, it stays pending
// and the tool takes focus once it loads.
test("focuses a tool that loads after being asked for", async () => {
  await askForZoom();

  await page.getByRole("button", { name: "Load zoom tool" }).click();

  await expect
    .element(page.getByRole("option", { name: "Zoom" }))
    .toHaveFocus();
});

// Pins the handoff on its own, so the test below cannot pass merely because
// handing composite behavior over and back spends a pending request. It does
// not: the request is still waiting, so it survives.
test("focuses a tool that loads after composite behavior comes back", async () => {
  await askForZoom();
  await handOff();
  await takeBack();

  await page.getByRole("button", { name: "Load zoom tool" }).click();

  await expect
    .element(page.getByRole("option", { name: "Zoom" }))
    .toHaveFocus();
});

// The palette taking focus replaces the pending request with its own, which
// spends it. A spent request is not left behind for the next effect instance,
// so taking composite behavior back moves nothing.
// https://github.com/ariakit/ariakit/issues/7360
test("keeps focus when composite behavior comes back after the palette took the request over", async () => {
  await askForZoom();
  // The center of the palette is the Pen option. Click its padded edge.
  await page
    .getByRole("listbox", { name: "Tools" })
    .click({ position: { x: 8, y: 8 } });
  await expect
    .element(page.getByRole("listbox", { name: "Tools" }))
    .toHaveFocus();

  await handOff();
  await takeBack();

  await expect.element(handOffControl()).toHaveFocus();
});

// The palette doesn't act on moves while composite behavior is handed off, but
// a request still has to follow its tool to a new ID.
// https://github.com/ariakit/ariakit/pull/9061#discussion_r5044181056
test.each(["changes", "changes back"])(
  "focuses a tool whose ID %s while composite behavior is handed off",
  async (change) => {
    const zoom = page.getByRole("option", { name: "Zoom" });
    const reverse = page.getByRole("button", { name: "Reverse zoom tool" });
    await page.getByRole("button", { name: "Load zoom tool" }).click();
    await handOff();
    await page.getByRole("button", { name: "Focus zoom tool" }).click();
    await reverse.click();
    await expect.element(zoom).toHaveAttribute("id", "zoom-out");
    await expect.element(zoom).toHaveAttribute("data-active-item");
    if (change === "changes back") {
      await reverse.click();
      await expect.element(zoom).toHaveAttribute("id", "zoom");
      await expect.element(zoom).toHaveAttribute("data-active-item");
    }
    await expect.element(reverse).toHaveFocus();

    await takeBack();

    await expect.element(zoom).toHaveFocus();
  },
);

// https://github.com/ariakit/ariakit/pull/9061#discussion_r5044926951
test("focuses a tool that was asked for after its ID changed", async () => {
  const zoom = page.getByRole("option", { name: "Zoom" });
  await page.getByRole("button", { name: "Load zoom tool" }).click();
  await page.getByRole("button", { name: "Reverse zoom tool" }).click();
  await expect.element(zoom).toHaveAttribute("id", "zoom-out");

  await page.getByRole("button", { name: "Focus zoom tool" }).click();

  await expect.element(zoom).toHaveFocus();
});
