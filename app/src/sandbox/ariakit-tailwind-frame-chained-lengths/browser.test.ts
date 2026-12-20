import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";

interface ExpectFrameLengthsParams {
  panel: Locator;
  // Half an em or half a line of the 20px/30px frame text. Half of the
  // 16px/24px panel text would be 8px or 12px.
  length: string;
}

function expectFrameLengths({ panel, length }: ExpectFrameLengthsParams) {
  const style = (name: string) =>
    getComputedStyle(panel.getByRole("group", { name }).element());
  expect(style("Padding").paddingTop).toBe(length);
  expect(style("Frame padding").paddingTop).toBe(length);
  expect(style("Margin").marginTop).toBe(length);
  expect(style("Negative margin").marginTop).toBe("-" + length);
  expect(style("Forced radius").borderTopLeftRadius).toBe(length);
  expect(style("Forced frame radius").borderTopLeftRadius).toBe(length);
  expect(style("Border").borderTopWidth).toBe(length);
  expect(style("Ring").boxShadow).toMatch(
    new RegExp(" 0px 0px 0px " + length + "\\b"),
  );
  // On a darker layer, the adaptive edge is a border.
  expect(style("Bordering").borderTopWidth).toBe(length);
  expect(style("Divide").borderTopWidth).toBe(length);
  expect(style("Divide").borderBottomWidth).toBe(length);
}

// https://github.com/ariakit/ariakit/issues/8637
test("resolves an em that reaches each frame length through custom properties against the frame text", () => {
  const panel = page.getByRole("region", { name: "Em in a frame panel" });
  expectFrameLengths({ panel, length: "10px" });
});

// https://github.com/ariakit/ariakit/issues/8637
test("resolves an lh that reaches each frame length through custom properties against the frame line height", () => {
  const panel = page.getByRole("region", { name: "Line in a frame panel" });
  expectFrameLengths({ panel, length: "15px" });
});

// https://github.com/ariakit/ariakit/issues/8637
// https://github.com/ariakit/ariakit/issues/8699
test("resolves an em that reaches an arbitrary math frame length through custom properties against the frame text", async () => {
  const panel = page.getByRole("region", { name: "Em math in a frame panel" });
  await expect
    .element(panel.getByRole("group", { name: "Margin" }))
    .toHaveStyle("margin-top: 10px");
  await expect
    .element(panel.getByRole("group", { name: "Negative margin" }))
    .toHaveStyle("margin-top: -10px");
  await expect
    .element(panel.getByRole("group", { name: "Border" }))
    .toHaveStyle("border-top-width: 10px");
  await expect
    .poll(() =>
      getComputedStyle(
        panel.getByRole("group", { name: "Ring" }).element(),
      ).getPropertyValue("box-shadow"),
    )
    .toMatch(/ 0px 0px 0px 10px\b/);
  await expect
    .element(panel.getByRole("group", { name: "Bordering" }))
    .toHaveStyle("border-top-width: 10px");
  await expect
    .element(panel.getByRole("group", { name: "Divide" }))
    .toHaveStyle("border-top-width: 10px");
  await expect
    .element(panel.getByRole("group", { name: "Divide" }))
    .toHaveStyle("border-bottom-width: 10px");
});

// https://github.com/ariakit/ariakit/issues/8637
test("resolves an em that reaches the padding and radius of a frame without a frame parent against the frame text", async () => {
  const panel = page.getByRole("region", { name: "Em without a frame parent" });
  await expect
    .element(panel.getByRole("group", { name: "Padding" }))
    .toHaveStyle("padding-top: 10px");
  await expect
    .element(panel.getByRole("group", { name: "Radius" }))
    .toHaveStyle("border-top-left-radius: 10px");
  await expect
    .element(panel.getByRole("group", { name: "Frame radius" }))
    .toHaveStyle("border-top-left-radius: 10px");
});
