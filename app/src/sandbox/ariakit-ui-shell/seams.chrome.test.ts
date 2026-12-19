import { expect, test, beforeEach } from "vitest";
import { page } from "vitest/browser";
import { setChecked } from "#app/test-utils/browser.ts";
import { getSidebar, selectScenario } from "./browser.test-helper.ts";

beforeEach(() => page.viewport(1440, 900));

beforeEach(async () => {
  await selectScenario("geometry");
  await page.getByRole("button", { name: "Toggle layout navigation" }).click();
  await page.getByRole("button", { name: "Toggle layout contents" }).click();
  await expect
    .element(getSidebar("Layout navigation"))
    .toHaveStyle("width: 192px");
  await expect
    .element(getSidebar("Layout contents"))
    .toHaveStyle("width: 160px");
});

// https://github.com/ariakit/ariakit/issues/7532
test("inherits the parent border width and color on every facing side", async () => {
  await setChecked(page.getByRole("checkbox", { name: "Inherit seams" }), true);
  const color = getComputedStyle(
    page.getByCss(".ui-shell").element(),
  ).borderBottomColor;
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
      await expect
        .poll(() =>
          getComputedStyle(element.element()).getPropertyValue(
            `border-${side}-width`,
          ),
        )
        .toBe("3px");
      await expect
        .poll(() =>
          getComputedStyle(element.element()).getPropertyValue(
            `border-${side}-color`,
          ),
        )
        .toBe(color);
    }
  }
});

// https://github.com/ariakit/ariakit/issues/7532
test("resolves a raw edge color from a variable on the public sidebar body", async () => {
  await setChecked(
    page.getByRole("checkbox", { name: "Custom sidebar color" }),
    true,
  );
  const body = page.getByRole("navigation", { name: "Layout navigation" });
  const column = getSidebar("Layout navigation");
  expect(body.element().style.getPropertyValue("--sidebar-edge")).toBe(
    "rgb(180 40 80)",
  );
  expect(
    getComputedStyle(column.element()).getPropertyValue("--sidebar-edge"),
  ).toBe("");
  for (const rtl of [false, true]) {
    await setChecked(
      page.getByRole("checkbox", { name: "Right to left" }),
      rtl,
    );
    const style = getComputedStyle(body.element());
    const color = rtl ? style.borderLeftColor : style.borderRightColor;
    // Raw colors can serialize as oklab. Decode the displayed color rather than
    // require one CSS serialization from every engine.
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Missing canvas context");
    }
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    const channels = [...context.getImageData(0, 0, 1, 1).data];
    expect(channels).toEqual([180, 40, 80, 255]);
  }
});
