import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

// The sandbox sets 20px text, so 1em is 20px and 0.1em is 2px. The spacing unit
// is 4px.
withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/issues/8699
  test("resolves arbitrary math values in frame margins", async ({ q }) => {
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
      await expect(q.group(label), label).toHaveCSS("margin-top", margin);
    }
  });

  // https://github.com/ariakit/ariakit/issues/8699
  test("resolves arbitrary math values in frame edge widths", async ({ q }) => {
    for (const [label, width] of [
      ["Border calc", "3px"],
      ["Border max", "2px"],
      ["Border number", "3px"],
    ] as const) {
      await expect(q.group(label), label).toHaveCSS("border-top-width", width);
    }
    for (const label of ["Ring calc", "Ring number"]) {
      await expect(q.group(label), label).toHaveCSS("--ak-frame-ring", "3px");
    }
    // The darkened layer makes the adaptive edge a border.
    for (const label of ["Bordering calc", "Bordering number"]) {
      await expect(q.group(label), label).toHaveCSS("border-top-width", "3px");
    }
    // Each divide draws only the side that faces the other one.
    await expect(q.group("Divide calc")).toHaveCSS(
      "border-bottom-width",
      "3px",
    );
    await expect(q.group("Divide number")).toHaveCSS("border-top-width", "3px");
  });

  // https://github.com/ariakit/ariakit/issues/8699
  test("resolves arbitrary math ring widths in forced colors", async ({
    page,
    q,
  }) => {
    await page.emulateMedia({ forcedColors: "active" });
    for (const label of ["Ring calc", "Ring number"]) {
      await expect(q.group(label), label).toHaveCSS("border-top-width", "3px");
    }
  });

  // An extra declaration on literal arbitrary lengths would sort their rules
  // before the other values of the utility, so these overrides would lose.
  // https://github.com/ariakit/ariakit/issues/8699
  test("keeps literal arbitrary lengths as overrides", async ({ q }) => {
    await expect(q.group("Margin override")).toHaveCSS("margin-top", "10px");
    await expect(q.group("Border override")).toHaveCSS(
      "border-top-width",
      "2px",
    );
  });
});
