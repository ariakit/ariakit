import { expect, test, beforeEach } from "vitest";
import { page, commands } from "vitest/browser";
import { setChecked } from "#app/test-utils/browser.ts";
import { selectScenario } from "./browser.test-helper.ts";

beforeEach(() => page.viewport(1440, 900));

// https://github.com/ariakit/ariakit/issues/7532
test("keeps each seam on its facing side in forced colors, including RTL", async () => {
  await selectScenario("geometry");
  await commands.emulateMedia({ forcedColors: "active" });
  await page.getByRole("button", { name: "Toggle layout navigation" }).click();
  await page.getByRole("button", { name: "Toggle layout contents" }).click();
  for (const rtl of [false, true]) {
    await setChecked(
      page.getByRole("checkbox", { name: "Right to left" }),
      rtl,
    );
    const parts = [
      { element: page.getByRole("banner"), side: "bottom" },
      { element: page.getByRole("contentinfo"), side: "top" },
      {
        element: page.getByRole("navigation", { name: "Layout navigation" }),
        side: rtl ? "left" : "right",
      },
      {
        element: page.getByRole("navigation", { name: "Layout contents" }),
        side: rtl ? "right" : "left",
      },
    ];
    for (const { element, side } of parts) {
      await expect.element(element).toHaveStyle("box-shadow: none");
      for (const edge of ["top", "right", "bottom", "left"]) {
        await expect
          .poll(() =>
            getComputedStyle(element.element()).getPropertyValue(
              `border-${edge}-width`,
            ),
          )
          .toBe(edge === side ? "1px" : "0px");
      }
      await expect
        .poll(() =>
          getComputedStyle(element.element()).getPropertyValue(
            `border-${side}-style`,
          ),
        )
        .toBe("solid");
    }
  }
  await setChecked(page.getByRole("checkbox", { name: "Show seams" }), false);
  for (const element of [
    page.getByRole("banner"),
    page.getByRole("contentinfo"),
    page.getByRole("navigation", { name: "Layout navigation" }),
    page.getByRole("navigation", { name: "Layout contents" }),
  ]) {
    for (const side of ["top", "right", "bottom", "left"]) {
      await expect
        .poll(() =>
          getComputedStyle(element.element()).getPropertyValue(
            `border-${side}-width`,
          ),
        )
        .toBe("0px");
    }
  }
});
