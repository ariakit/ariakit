import { expect, test, beforeEach, describe } from "vitest";
import { page, commands } from "vitest/browser";
import type { Locator } from "vitest/browser";

const CONTRAST_VALUES = [0, 5, 50, 100];

// Longhands that do nothing unless their partner utility is on the same
// element. `baseline` carries that partner with no longhands, so it isolates
// the longhand contribution: comparing against the parent instead would pass on
// the contrast bias alone, which any element carrying the partner picks up.
const INERT_LONGHANDS = [
  {
    label: "mix",
    baseline: "Direct mix default",
    inert: "Nested mix inputs",
    nested: "Nested mix",
    direct: "Direct mix",
  },
  {
    label: "contrast",
    baseline: "Direct contrast default",
    inert: "Nested contrast input",
    nested: "Nested contrast",
    direct: "Direct contrast",
  },
];

function getBackgroundColor(layer: Locator) {
  return getComputedStyle(layer.element()).backgroundColor;
}

function setContrast(layer: Locator, value: number) {
  layer.element().style.setProperty("--contrast", String(value));
}

for (const scheme of ["light", "dark"] as const) {
  describe(`${scheme} scheme`, () => {
    beforeEach(() => commands.emulateMedia({ colorScheme: scheme }));

    test("inherits the parent color in bare nested layers", async () => {
      const parent = page.getByRole("region", { name: "Parent layer" });
      const child = page.getByRole("region", { name: "Child layer" });
      const grandchild = page.getByRole("region", { name: "Grandchild layer" });

      for (const contrast of CONTRAST_VALUES) {
        setContrast(parent, contrast);
        const parentColor = getBackgroundColor(parent);

        await expect
          .poll(() => getBackgroundColor(child), {
            message: `Child should inherit at contrast ${contrast}`,
          })
          .toBe(parentColor);
        await expect
          .poll(() => getBackgroundColor(grandchild), {
            message: `Grandchild should inherit at contrast ${contrast}`,
          })
          .toBe(parentColor);
      }
    });

    test("preserves modifiers through a bare layer", () => {
      const parentColor = getBackgroundColor(
        page.getByRole("region", { name: "Parent layer" }),
      );
      const directOffsetColor = getBackgroundColor(
        page.getByRole("region", { name: "Direct layer offset" }),
      );
      const directStateColor = getBackgroundColor(
        page.getByRole("region", { name: "Direct state darken" }),
      );

      expect(directOffsetColor).not.toBe(parentColor);
      expect(directStateColor).not.toBe(parentColor);
      expect(
        getBackgroundColor(
          page.getByRole("region", { name: "Nested layer offset" }),
        ),
      ).toBe(directOffsetColor);
      expect(
        getBackgroundColor(
          page.getByRole("region", { name: "Nested state darken" }),
        ),
      ).toBe(directStateColor);
    });

    for (const longhand of INERT_LONGHANDS) {
      // https://github.com/ariakit/ariakit/issues/7392
      test(`inherits the parent color through inert ${longhand.label} longhands`, async () => {
        const parent = page.getByRole("region", { name: "Parent layer" });
        const inert = page.getByRole("region", { name: longhand.inert });

        for (const contrast of CONTRAST_VALUES) {
          setContrast(parent, contrast);
          const parentColor = getBackgroundColor(parent);

          await expect
            .poll(() => getBackgroundColor(inert), {
              message: `Should inherit at contrast ${contrast}`,
            })
            .toBe(parentColor);
        }
      });

      // https://github.com/ariakit/ariakit/issues/7392
      test(`keeps the ${longhand.label} longhands feeding their utility`, async () => {
        const parent = page.getByRole("region", { name: "Parent layer" });
        const nested = page.getByRole("region", { name: longhand.nested });
        const direct = page.getByRole("region", { name: longhand.direct });

        // Read this before the loop starts moving `--contrast`. The contrast
        // pair converges at a high enough `--contrast`, where `50` and the `30`
        // default resolve to the same color.
        const baselineColor = getBackgroundColor(
          page.getByRole("region", { name: longhand.baseline }),
        );
        expect(getBackgroundColor(direct)).not.toBe(baselineColor);

        for (const contrast of CONTRAST_VALUES) {
          setContrast(parent, contrast);

          // Both reads sit inside the poll. They are descendants of the element
          // that changed, so a reference read taken outside could capture the
          // color from before the change reached them.
          await expect
            .poll(
              () => {
                const nestedColor = getBackgroundColor(nested);
                const directColor = getBackgroundColor(direct);
                if (nestedColor === directColor) return "match";
                return `${nestedColor} != ${directColor}`;
              },
              {
                message: `Nested should match direct at contrast ${contrast}`,
              },
            )
            .toBe("match");
        }
      });
    }
  });
}
