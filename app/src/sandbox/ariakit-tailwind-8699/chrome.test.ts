import { expect, test } from "vitest";
import { page, commands } from "vitest/browser";

// The sandbox sets 20px text, so 1em is 20px and 0.1em is 2px. The spacing unit
// is 4px.

// https://github.com/ariakit/ariakit/issues/8699
test("resolves arbitrary math values in frame margins", async () => {
  for (const [label, margin] of [
    ["Margin calc", "22px"],
    ["Margin variable", "10px"],
    ["Margin min", "20px"],
    ["Negative margin calc", "-22px"],
    ["Margin number", "8px"],
    ["Margin decimal", "6px"],
    ["Negative margin number", "-8px"],
    ["Margin number hint", "8px"],
  ] as const) {
    await expect
      .poll(
        () =>
          getComputedStyle(
            page.getByRole("group", { name: label }).element(),
          ).getPropertyValue("margin-top"),
        { message: label },
      )
      .toBe(margin);
  }
});

// https://github.com/ariakit/ariakit/issues/8699
test("resolves arbitrary math values in frame edge widths", async () => {
  for (const [label, width] of [
    ["Border calc", "3px"],
    ["Border max", "2px"],
    ["Border number", "3px"],
  ] as const) {
    await expect
      .poll(
        () =>
          getComputedStyle(
            page.getByRole("group", { name: label }).element(),
          ).getPropertyValue("border-top-width"),
        { message: label },
      )
      .toBe(width);
  }
  for (const label of ["Ring calc", "Ring number"]) {
    await expect
      .poll(
        () =>
          getComputedStyle(
            page.getByRole("group", { name: label }).element(),
          ).getPropertyValue("--ak-frame-ring"),
        { message: label },
      )
      .toBe("3px");
  }
  // The darkened layer makes the adaptive edge a border.
  for (const label of ["Bordering calc", "Bordering number"]) {
    await expect
      .element(page.getByRole("group", { name: label }), { message: label })
      .toHaveStyle("border-top-width: 3px");
  }
  // Each divide draws only the side that faces the other one.
  await expect
    .element(page.getByRole("group", { name: "Divide calc" }))
    .toHaveStyle("border-bottom-width: 3px");
  await expect
    .element(page.getByRole("group", { name: "Divide number" }))
    .toHaveStyle("border-top-width: 3px");
});

// https://github.com/ariakit/ariakit/issues/8699
test("resolves arbitrary math ring widths in forced colors", async () => {
  await commands.emulateMedia({ forcedColors: "active" });
  for (const label of ["Ring calc", "Ring number"]) {
    await expect
      .element(page.getByRole("group", { name: label }), { message: label })
      .toHaveStyle("border-top-width: 3px");
  }
});

// An extra declaration on literal arbitrary lengths would sort their rules
// before the other values of the utility, so these overrides would lose.
// https://github.com/ariakit/ariakit/issues/8699
test("keeps literal arbitrary lengths as overrides", async () => {
  await expect
    .element(page.getByRole("group", { name: "Margin override" }))
    .toHaveStyle("margin-top: 10px");
  await expect
    .element(page.getByRole("group", { name: "Border override" }))
    .toHaveStyle("border-top-width: 2px");
});
