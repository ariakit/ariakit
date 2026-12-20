import { expect, test, beforeEach, describe } from "vitest";
import { page, commands } from "vitest/browser";

function paintedShadows(shadow: string) {
  // Discard transparent layers across RGB/OKLCH and inset serialization.
  return shadow.replace(
    /(?:oklch\([^)]* \/ 0\)|rgba\(0, 0, 0, 0\)) 0px 0px 0px 0px(?: inset)?(?:, )?/g,
    "",
  );
}

for (const colorScheme of ["light", "dark"] as const) {
  describe(colorScheme, () => {
    beforeEach(() => commands.emulateMedia({ colorScheme }));

    // https://github.com/ariakit/ariakit/issues/7476
    // https://github.com/ariakit/ariakit/pull/7500#discussion_r3997271869
    test("keeps explicit ring boundaries in forced colors", async () => {
      await commands.emulateMedia({ forcedColors: "active" });
      for (const [label, width] of [
        ["Default ring", 1],
        ["Wide ring", 4],
        ["Fractional ring", 1],
        ["Variable ring", 2],
        ["Inset ring", 4],
        ["Zero ring", 0],
        ["Inherited ring", 4],
        ["Covered ring", 2],
      ] as const) {
        const button = page.getByRole("button", { name: label });
        await expect
          .poll(() =>
            getComputedStyle(button.element()).getPropertyValue(
              "border-top-width",
            ),
          )
          .toBe(`${width}px`);
        await expect.element(button).toHaveStyle("box-shadow: none");
        await expect
          .poll(() =>
            getComputedStyle(button.element()).getPropertyValue(
              "--ak-frame-ring",
            ),
          )
          .toBe("0px");
      }
      const button = page.getByRole("button", { name: "Wide ring" });
      button.element().focus();
      await expect.element(button).toHaveStyle("outline-width: 2px");
      await expect.element(button).toHaveStyle("border-top-width: 4px");
    });

    // https://github.com/ariakit/ariakit/issues/7476
    test("keeps adaptive boundaries in forced colors", async () => {
      await commands.emulateMedia({ forcedColors: "active" });
      for (const direction of ["Darkening", "Lightening"]) {
        for (const [variant, width] of [
          ["Default", 1],
          ["Explicit", 4],
          ["Inherited", 4],
          ["Fractional", 1],
          ["Zero", 0],
          ["Inset", 4],
        ] as const) {
          const button = page.getByRole("button", {
            name: `${direction} ${variant}`,
          });
          await expect
            .poll(() =>
              getComputedStyle(button.element()).getPropertyValue(
                "border-top-width",
              ),
            )
            .toBe(`${width}px`);
          await expect.element(button).toHaveStyle("box-shadow: none");
        }
      }
    });

    // https://github.com/ariakit/ariakit/issues/7470
    test("suppresses zero-width ring paint and preserves frame geometry", () => {
      let borders = 0;
      let rings = 0;
      for (const direction of ["Darkening", "Lightening"]) {
        for (const [variant, width] of [
          ["Default", 1],
          ["Explicit", 4],
          ["Inherited", 4],
          ["Fractional", 0.5],
          ["Zero", 0],
          ["Inset", 4],
          ["Theme", 4],
        ] as const) {
          const button = page.getByRole("button", {
            name: `${direction} ${variant}`,
          });
          const element = button.element();
          const style = getComputedStyle(element);
          const border = Number.parseFloat(style.borderTopWidth);
          const ringWidth = style.getPropertyValue("--ak-frame-ring");
          const ring = Number.parseFloat(ringWidth);
          const shadow = style.boxShadow;
          // The buttons are at least 1rem inside the 16px radius of their
          // parent, so they take half that radius.
          expect(style.borderTopLeftRadius).toBe("8px");
          expect(style.paddingTop).toBe("8px");
          if (ring > 0) {
            rings += 1;
            expect(ring).toBe(width);
            expect(border).toBe(0);
            const color =
              style.getPropertyValue("--tw-ring-color") ||
              style.getPropertyValue("--default-ring-color");
            const inset = style.getPropertyValue("--tw-ring-inset");
            // Compare colors in one space without changing their alpha.
            element.style.setProperty(
              "--tw-ring-shadow",
              `${inset} 0 0 0 ${ringWidth} oklch(from ${color} l c h)`,
            );
            const originalShadow = style.boxShadow;
            element.style.removeProperty("--tw-ring-shadow");
            expect(shadow).toBe(originalShadow);
            continue;
          }
          borders += 1;
          // Browsers quantize fractional border widths to physical pixels.
          expect(border).toBe(width === 0.5 ? 1 : width);
          element.style.setProperty("--tw-ring-shadow", "0 0 #0000");
          const withoutRing = style.boxShadow;
          element.style.removeProperty("--tw-ring-shadow");
          // The diagnostic removes only the ring term, preserving other
          // shadows.
          expect(paintedShadows(shadow)).toBe(paintedShadows(withoutRing));
        }
      }
      expect(borders).toBeGreaterThan(0);
      expect(rings).toBeGreaterThan(0);
    });

    // https://github.com/ariakit/ariakit/issues/7470
    test("preserves focus rings and composed shadows", async () => {
      const button = page.getByRole("button", { name: "Darkening Explicit" });
      const element = button.element();
      const style = getComputedStyle(element);
      const shadows = () => [
        style.getPropertyValue("--tw-shadow"),
        style.getPropertyValue("--tw-inset-shadow"),
      ];
      const before = shadows();
      element.focus();
      await expect.element(button).toHaveFocus();
      expect(style.boxShadow).toContain(
        "oklch(0.546 0.245 262.881) 0px 0px 0px 4px",
      );
      expect(style.getPropertyValue("--tw-ring-offset-width")).toBe("2px");
      expect(shadows()).toEqual(before);
    });
  });
}
