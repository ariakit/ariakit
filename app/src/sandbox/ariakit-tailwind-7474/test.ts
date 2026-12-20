import { expect, test, beforeEach, describe } from "vitest";
import { page, commands } from "vitest/browser";

for (const colorScheme of ["light", "dark"] as const) {
  for (const contrast of ["no-preference", "more"] as const) {
    describe(`${colorScheme} ${contrast}`, () => {
      beforeEach(() => commands.emulateMedia({ colorScheme, contrast }));

      // https://github.com/ariakit/ariakit/issues/7474
      test("matches native disabled colors through the utility and its descendants", async () => {
        const native = page.getByRole("button", {
          name: "Native disabled Native badge Native colored text",
        });
        const label = page
          .getByText("Disabled upload", { exact: false })
          .filter({ has: page.getByText("Upload badge") });
        await expect.element(label).not.toHaveAttribute("disabled");
        await expect.element(label).not.toHaveAttribute("aria-disabled");
        for (const property of [
          "color",
          "background-color",
          "border-top-color",
        ]) {
          const expected = getComputedStyle(native.element()).getPropertyValue(
            property,
          );
          for (const element of [
            label,
            page.getByRole("button", { name: "ARIA disabled" }),
            page.getByRole("button", { name: "Both disabled paths" }),
          ]) {
            await expect
              .poll(() =>
                getComputedStyle(element.element()).getPropertyValue(property),
              )
              .toBe(expected);
          }
        }
        for (const name of ["badge", "colored text"]) {
          const properties =
            name === "badge" ? ["color", "background-color"] : ["color"];
          for (const property of properties) {
            const expected = getComputedStyle(
              page.getByText(`Native ${name}`).element(),
            ).getPropertyValue(property);
            await expect
              .poll(() =>
                getComputedStyle(
                  page.getByText(`Upload ${name}`).element(),
                ).getPropertyValue(property),
              )
              .toBe(expected);
          }
        }
        const enabledColor = getComputedStyle(
          page.getByRole("button", { name: "Enabled" }).element(),
        ).color;
        await expect
          .poll(() =>
            getComputedStyle(native.element()).getPropertyValue("color"),
          )
          .not.toBe(enabledColor);
      });
    });
  }
}
