import { expect, test, beforeEach } from "vitest";
import { page } from "vitest/browser";
import { setChecked } from "#app/test-utils/browser.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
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
test("draws each border on its facing side and removes it when disabled", async () => {
  for (const type of ["border", "dashed", "none"]) {
    await page.getByRole("combobox", { name: "Seam type" }).selectOptions(type);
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
        await expect
          .element(element)
          .toHaveStyle("border-top-left-radius: 0px");
        for (const edge of ["top", "right", "bottom", "left"]) {
          await expect
            .poll(() =>
              getComputedStyle(element.element()).getPropertyValue(
                `border-${edge}-width`,
              ),
            )
            .toBe(edge === side && type !== "none" ? "1px" : "0px");
        }
        if (type !== "none") {
          await expect
            .poll(() =>
              getComputedStyle(element.element()).getPropertyValue(
                `border-${side}-style`,
              ),
            )
            .toBe(type === "dashed" ? "dashed" : "solid");
        }
      }
    }
  }
  await page
    .getByRole("combobox", { name: "Seam type" })
    .selectOptions("border");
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

test("keeps sidebar bodies without a covering navigation inside the seam", async () => {
  for (const rtl of [false, true]) {
    await setChecked(
      page.getByRole("checkbox", { name: "Right to left" }),
      rtl,
    );
    for (const [name, seamOnRight] of [
      ["Layout navigation", !rtl],
      ["Layout contents", rtl],
    ] as const) {
      // Only a body that holds a covering navigation reaches over the seam, so
      // this body stays on the padding box of its panel.
      const panel = page.getByRole("navigation", { name });
      const body = panel.getByCss(".ui-shell-sidebar-body");
      await expect
        .poll(() => {
          const box = getBox(body);
          const frame = getBox(panel);
          const style = getComputedStyle(panel.element());
          const side = seamOnRight ? "Right" : "Left";
          const inset =
            Number.parseFloat(style[`border${side}Width`]) +
            Number.parseFloat(style[`padding${side}`]);
          const offset = seamOnRight
            ? frame.x + frame.width - box.x - box.width
            : box.x - frame.x;
          return Math.round(offset - inset);
        })
        .toBe(0);
    }
  }
});

test("places sticky sidebars below the header and the width of its seam", async () => {
  const contents = page.getByRole("navigation", { name: "Layout contents" });
  // The header is 64px tall without its seam, and the shell adds the width that
  // the header publishes for each seam setting.
  const cases = [
    { type: "border", show: true, inherit: false, top: 65 },
    { type: "dashed", show: true, inherit: false, top: 65 },
    { type: "none", show: true, inherit: false, top: 64 },
    { type: "border", show: false, inherit: false, top: 64 },
    { type: "border", show: true, inherit: true, top: 67 },
  ];
  for (const { type, show, inherit, top } of cases) {
    await page.getByRole("combobox", { name: "Seam type" }).selectOptions(type);
    await setChecked(page.getByRole("checkbox", { name: "Show seams" }), show);
    await setChecked(
      page.getByRole("checkbox", { name: "Inherit seams" }),
      inherit,
    );
    window.scrollTo(0, 500);
    await expect.poll(() => getBox(contents).y).toBe(top);
    window.scrollTo(0, 0);
  }
});

// https://github.com/ariakit/ariakit/issues/7532
// https://github.com/ariakit/ariakit/pull/7533#discussion_r4013947662
test("keeps sidebar borders facing main when their text direction differs", async () => {
  for (const rtl of [false, true]) {
    await setChecked(
      page.getByRole("checkbox", { name: "Right to left" }),
      rtl,
    );
    await page
      .getByRole("combobox", { name: "Sidebar text direction" })
      .selectOptions(rtl ? "ltr" : "rtl");
    for (const { name, side } of [
      { name: "Layout navigation", side: rtl ? "left" : "right" },
      { name: "Layout contents", side: rtl ? "right" : "left" },
    ]) {
      const body = page.getByRole("navigation", { name });
      await expect
        .poll(() =>
          getComputedStyle(body.element()).getPropertyValue("direction"),
        )
        .toBe(rtl ? "ltr" : "rtl");
      for (const edge of ["top", "right", "bottom", "left"]) {
        await expect
          .poll(() =>
            getComputedStyle(body.element()).getPropertyValue(
              `border-${edge}-width`,
            ),
          )
          .toBe(edge === side ? "1px" : "0px");
      }
    }
  }
});

for (const rtl of [false, true]) {
  // https://github.com/ariakit/ariakit/issues/7532
  test(`keeps both sidebar bodies against their folding edge without reflow in ${rtl ? "RTL" : "LTR"}`, async () => {
    await setChecked(
      page.getByRole("checkbox", { name: "Right to left" }),
      rtl,
    );
    for (const { name, toggle, width, side } of [
      {
        name: "Layout navigation",
        toggle: "Toggle layout navigation",
        width: 192,
        side: "start",
      },
      {
        name: "Layout contents",
        toggle: "Toggle layout contents",
        width: 160,
        side: "end",
      },
    ]) {
      const column = getSidebar(name);
      const body = page.getByRole("navigation", { name, includeHidden: true });
      await expect
        .poll(() =>
          getComputedStyle(column.element()).getPropertyValue("width"),
        )
        .toBe(`${width}px`);
      const panel = body.element();
      const link = panel.querySelector("a");
      if (!link) throw new Error("Missing sidebar link");
      const panelWidth = panel.getBoundingClientRect().width;
      const linkHeight = link.getBoundingClientRect().height;
      for (const open of [false, true]) {
        // Pause the width transition when it starts so CI load cannot skip the
        // intermediate geometry that this test inspects.
        const node = column.element();
        const started = new Promise<Animation>((resolve, reject) => {
          node.addEventListener("transitionrun", function onTransition(event) {
            if (event.target !== node) return;
            if (!("propertyName" in event) || event.propertyName !== "width")
              return;
            node.removeEventListener("transitionrun", onTransition);
            const animation = node
              .getAnimations()
              .find(
                (animation) =>
                  "transitionProperty" in animation &&
                  animation.transitionProperty === "width",
              );
            if (!animation) {
              reject(new Error("Missing width transition"));
              return;
            }
            animation.pause();
            resolve(animation);
          });
        });

        await page.getByRole("button", { name: toggle }).click();
        const animation = await started;
        const duration = Number(animation.effect?.getTiming().duration);
        if (!duration) throw new Error("Missing fold duration");
        const edge = (side === "start") !== rtl ? "right" : "left";
        try {
          for (const progress of [0.25, 0.5, 0.75]) {
            animation.currentTime = duration * progress;
            const bodyBox = panel.getBoundingClientRect();
            const columnBox = node.getBoundingClientRect();
            expect(columnBox.width).toBeGreaterThan(0);
            expect(columnBox.width).toBeLessThan(width);
            // Some engines remove the body before the closing fold finishes.
            if (!open && bodyBox.width === 0) continue;
            expect(bodyBox[edge]).toBeCloseTo(columnBox[edge], 0);
            expect(bodyBox.width).toBeCloseTo(panelWidth, 0);
            expect(link.getBoundingClientRect().height).toBeCloseTo(
              linkHeight,
              0,
            );
          }
        } finally {
          animation.finish();
        }
        await expect
          .poll(() =>
            getComputedStyle(column.element()).getPropertyValue("width"),
          )
          .toBe(`${open ? width : 0}px`);
      }
    }
  });
}
