import { withFramework } from "#app/test-utils/preview.ts";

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
});
