import type { Locator } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

/**
 * Reads a computed color with its channels rounded, because two paths to the
 * same color can differ in the last digits.
 */
function readColor(locator: Locator, property: "background-color" | "color") {
  return locator.evaluate((element, property) => {
    const color = getComputedStyle(element).getPropertyValue(property);
    return color.replace(/\d+\.\d+(e-\d+)?/g, (channel) =>
      String(Math.round(Number(channel) * 1000) / 1000),
    );
  }, property);
}

withFramework(import.meta.dirname, async ({ test, query }) => {
  // Outside any ak-layer, an outline inside another outline reads the quantized
  // canvas lightness that the outer outline provides. Firefox and Safari match
  // style() without a value on a registered property at its initial value, so
  // only a query on the layer context id finds the missing layer there.
  // https://github.com/ariakit/ariakit/pull/8861#discussion_r4937351264
  test("an outline inside another outline pushes away from the canvas", async ({
    page,
  }) => {
    const frame = page.frameLocator("iframe[title='Page without layers']");
    const plan = query(query(frame.locator("body")).region("Selected plan"));
    // The white canvas of the light scheme quantizes to a lightness of 1, which
    // pushes the outline to a lightness of 0.5.
    await test
      .expect(plan.button("Change plan"))
      .toHaveCSS("outline-color", /^oklch\(0\.5 /);
  });

  // https://github.com/ariakit/ariakit/issues/8926
  for (const { label, border, padding } of [
    { label: "Outermost tab", border: "3px", padding: "16px" },
    { label: "Outermost tab in a dark section", border: "2px", padding: "4px" },
  ]) {
    test(`ak-outset on a child of an outermost layer reads the canvas: ${label}`, async ({
      page,
    }) => {
      const frame = page.frameLocator("iframe[title='Page without layers']");
      const tab = query(query(frame.locator("body")).region(label));
      for (const [name, property] of [
        ["bar", "background-color"],
        ["note", "color"],
      ] as const) {
        const color = await readColor(tab.text(`Canvas ${name}`), property);
        await test.expect
          .poll(() => readColor(tab.text(`Outset ${name}`), property))
          .toBe(color);
      }
      const bar = tab.text("Outset bar");
      await test.expect(bar).toHaveCSS("border-bottom-width", border);
      await test.expect(bar).toHaveCSS("padding-inline-start", padding);
    });
  }
});
