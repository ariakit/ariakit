import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";

// `ak-layer-transparent` sets the alpha of the layer color instead of replacing
// the color, so Chrome keeps the OKLCH channels and serializes an unpainted
// element as `oklch(<l> <c> <h> / 0)`.
const UNPAINTED = /\/ 0\)$/;
// Chrome drops the alpha component of an opaque color.
const OPAQUE = /^oklch\([^/]*\)$/;

// The controls have no `ak-layer-transparent`, so they paint either way. An
// unpainted one means the layer color itself resolved transparent, which would
// make the comparison that follows pass with both buttons see-through.
async function getPaintedBackgroundColor(locator: Locator) {
  await expect.poll(() => getBackgroundColor(locator)).not.toMatch(UNPAINTED);
  return getBackgroundColor(locator);
}

function getBackgroundColor(locator: Locator) {
  return getComputedStyle(locator.element()).backgroundColor;
}

test("paints nothing until a modifier moves the layer color", async () => {
  await expect
    .poll(() =>
      getBackgroundColor(page.getByRole("button", { name: "Resting ghost" })),
    )
    .toMatch(UNPAINTED);
  // Bare `ak-layer` must keep painting: the new utility is opt-in.
  await expect
    .poll(() =>
      getBackgroundColor(page.getByRole("button", { name: "Plain layer" })),
    )
    .not.toMatch(UNPAINTED);
  const painted = await getPaintedBackgroundColor(
    page.getByRole("button", { name: "Modified control" }),
  );
  await expect
    .poll(() =>
      getBackgroundColor(page.getByRole("button", { name: "Modified ghost" })),
    )
    .toBe(painted);
  // Only the background is gated. Both buttons resolve the same layer, so the
  // edge the utility leaves alone must still match.
  const edge = getComputedStyle(
    page.getByRole("button", { name: "Plain layer" }).element(),
  ).borderTopColor;
  await expect
    .element(page.getByRole("button", { name: "Resting ghost" }))
    .toHaveStyle({ borderTopColor: edge });
});

// https://github.com/ariakit/ariakit/issues/7392
test("stays unpainted until ak-layer-mix joins the mix longhands", async () => {
  await expect
    .poll(() =>
      getBackgroundColor(page.getByRole("button", { name: "Mix input ghost" })),
    )
    .toMatch(UNPAINTED);
  const painted = await getPaintedBackgroundColor(
    page.getByRole("button", { name: "Mix control" }),
  );
  await expect
    .poll(() =>
      getBackgroundColor(page.getByRole("button", { name: "Mix ghost" })),
    )
    .toBe(painted);
});

// https://github.com/ariakit/ariakit/issues/7392
test("stays unpainted until ak-layer-contrast joins the contrast amount", async () => {
  await expect
    .poll(() =>
      getBackgroundColor(
        page.getByRole("button", { name: "Contrast input ghost" }),
      ),
    )
    .toMatch(UNPAINTED);
  const painted = await getPaintedBackgroundColor(
    page.getByRole("button", { name: "Contrast control" }),
  );
  await expect
    .poll(() =>
      getBackgroundColor(page.getByRole("button", { name: "Contrast ghost" })),
    )
    .toBe(painted);
});

test("paints a translucent layer color opaque", async () => {
  const control = page.getByRole("button", { name: "Translucent control" });
  // The fixture color has an alpha of 0.6, which the layer must not keep.
  await expect.poll(() => getBackgroundColor(control)).toMatch(OPAQUE);
  const painted = getBackgroundColor(control);
  await expect
    .poll(() =>
      getBackgroundColor(
        page.getByRole("button", { name: "Translucent ghost" }),
      ),
    )
    .toBe(painted);
});

test("paints while a state variant carries a modifier", async () => {
  const ghost = page.getByRole("button", { name: "Hovered ghost" });
  await expect.poll(() => getBackgroundColor(ghost)).toMatch(UNPAINTED);

  const control = page.getByRole("button", { name: "Hovered control" });
  const resting = getBackgroundColor(control);
  await control.hover();
  // Retry until the hover state paints, so the reference read below cannot
  // capture the resting color.
  await expect.poll(() => getBackgroundColor(control)).not.toBe(resting);
  const hovered = await getPaintedBackgroundColor(control);

  await ghost.hover();
  await expect.poll(() => getBackgroundColor(ghost)).toBe(hovered);

  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect.poll(() => getBackgroundColor(ghost)).toMatch(UNPAINTED);
});

test("paints while a class-gated modifier applies", async () => {
  const ghost = page.getByRole("button", { name: "Pin ghost" });
  const control = page.getByRole("button", { name: "Pin control" });
  await expect.poll(() => getBackgroundColor(ghost)).toMatch(UNPAINTED);

  await ghost.click();
  // Both buttons read the same state, so wait for it before the reference read
  // below.
  await expect.element(control).toHaveAttribute("aria-pressed", "true");
  const pressed = await getPaintedBackgroundColor(control);
  await expect.poll(() => getBackgroundColor(ghost)).toBe(pressed);
});

test("keeps a control unpainted through a state that carries no modifier", async () => {
  // The indicator these controls sit over is only visible because they paint
  // nothing, selected or not.
  await expect
    .poll(() => getBackgroundColor(page.getByCss("[data-indicator]")))
    .not.toMatch(UNPAINTED);
  for (const name of ["Overview", "Activity", "Settings"]) {
    await expect
      .poll(() => getBackgroundColor(page.getByRole("button", { name })))
      .toMatch(UNPAINTED);
  }

  await page.getByRole("button", { name: "Settings" }).click();
  await expect
    .element(page.getByRole("button", { name: "Settings" }))
    .toHaveAttribute("aria-pressed", "true");
  // The click leaves the pointer on the control, and hover paints on purpose.
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect
    .poll(() =>
      getBackgroundColor(page.getByRole("button", { name: "Settings" })),
    )
    .toMatch(UNPAINTED);
});
