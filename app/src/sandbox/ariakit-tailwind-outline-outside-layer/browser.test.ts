import { expect, test } from "vitest";
import { page } from "vitest/browser";

// Outside any ak-layer, an outline inside another outline reads the quantized
// canvas lightness that the outer outline provides. Firefox and Safari match
// style() without a value on a registered property at its initial value, so
// only a query on the layer context id finds the missing layer there.
// https://github.com/ariakit/ariakit/pull/8861#discussion_r4937351264
test("an outline inside another outline pushes away from the canvas", async () => {
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Page without layers']"),
  );
  const plan = frame
    .getByCss("body")
    .getByRole("region", { name: "Selected plan" });
  // The white canvas of the light scheme quantizes to a lightness of 1, which
  // pushes the outline to a lightness of 0.5.
  await expect
    .poll(() =>
      getComputedStyle(
        plan.getByRole("button", { name: "Change plan" }).element(),
      ).getPropertyValue("outline-color"),
    )
    .toMatch(/^oklch\(0\.5 /);
});

// https://github.com/ariakit/ariakit/issues/8926
test.each([
  { name: "Outermost tab", border: "3px", padding: "16px" },
  { name: "Outermost tab in a dark section", border: "2px", padding: "4px" },
])(
  "ak-outset on a child of an outermost layer reads the canvas: $name",
  async ({ name, border, padding }) => {
    const frame = page.frameLocator(
      page.getByCss("iframe[title='Page without layers']"),
    );
    const tab = frame
      .getByCss("body")
      .getByRole("region", { name, exact: true });
    // Two paths to the same color can differ in the last digits. The hue of a
    // gray comes only from those digits, so it can be any angle.
    const readColor = (text: string, property: "backgroundColor" | "color") => {
      const style = getComputedStyle(tab.getByText(text).element());
      const color = style[property].replace(/\d+\.\d+(e-\d+)?/g, (channel) =>
        String(Math.round(Number(channel) * 1000) / 1000),
      );
      return color.replace(/^(oklch\(\S+ 0) [^ )]+/, "$1 0");
    };
    await expect
      .poll(() => getComputedStyle(tab.getByText("Outset bar").element()))
      .toMatchObject({
        borderBottomWidth: border,
        paddingInlineStart: padding,
      });
    expect(readColor("Outset bar", "backgroundColor")).toBe(
      readColor("Canvas bar", "backgroundColor"),
    );
    expect(readColor("Outset note", "color")).toBe(
      readColor("Canvas note", "color"),
    );
  },
);
