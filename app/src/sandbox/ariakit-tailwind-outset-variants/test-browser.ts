import type { Locator } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

const LIGHT = "3px";
const DARK = "2px";
const LIGHT_HIGH = "16px";
const LIGHT_LOW = "12px";
const DARK_LOW = "8px";
const DARK_HIGH = "4px";
const NOT_DARK = "underline";
const DARK_LINE = "none";

/**
 * Reads a computed color with its channels rounded, because two paths to the
 * same color can differ in the last digits.
 */
function readColor(
  locator: Locator,
  property: "background-color" | "border-top-color" | "color",
  pseudo?: "::before" | "::after",
) {
  return locator.evaluate(
    (element, { property, pseudo }) => {
      const style = getComputedStyle(element, pseudo);
      return style
        .getPropertyValue(property)
        .replace(/\d+\.\d+(e-\d+)?/g, (channel) =>
          String(Math.round(Number(channel) * 1000) / 1000),
        );
    },
    { property, pseudo },
  );
}

// The ak-outset-* variants set the bottom border, the padding, and the
// underline. The regular variants set the top border.
withFramework(import.meta.dirname, async ({ test, query }) => {
  test("ak-outset variants read the outer layer where ak-outset applies", async ({
    q,
  }) => {
    const darkTab = query(q.region("Outset bar under a dark tab"));
    const darkTabBar = darkTab.text("Bar");
    await test.expect(darkTabBar).toHaveCSS("border-bottom-width", LIGHT);
    await test.expect(darkTabBar).toHaveCSS("padding-inline-start", LIGHT_HIGH);
    await test.expect(darkTabBar).toHaveCSS("text-decoration-line", NOT_DARK);

    const lightTab = query(q.region("Outset bar under a light tab"));
    const lightTabBar = lightTab.text("Bar");
    await test.expect(lightTabBar).toHaveCSS("border-bottom-width", DARK);
    await test.expect(lightTabBar).toHaveCSS("padding-inline-start", DARK_HIGH);
    await test.expect(lightTabBar).toHaveCSS("text-decoration-line", DARK_LINE);
  });

  test("regular variants read the parent layer on an ak-outset element", async ({
    q,
  }) => {
    const darkTab = query(q.region("Outset bar under a dark tab"));
    await test.expect(darkTab.text("Bar")).toHaveCSS("border-top-width", DARK);
    await test
      .expect(darkTab.text("Tab label"))
      .toHaveCSS("border-top-width", DARK);

    const lightTab = query(q.region("Outset bar under a light tab"));
    await test
      .expect(lightTab.text("Bar"))
      .toHaveCSS("border-top-width", LIGHT);
    await test
      .expect(lightTab.text("Tab label"))
      .toHaveCSS("border-top-width", LIGHT);
  });

  test("ak-outset variants split like the regular variants on the outer layer", async ({
    q,
  }) => {
    const cyan = query(q.region("Outset bar on a vivid cyan surface"));
    const surfaceText = cyan.text("Surface text");
    await test.expect(surfaceText).toHaveCSS("border-top-width", LIGHT);
    await test.expect(surfaceText).toHaveCSS("padding-inline-end", DARK_LOW);
    await test.expect(cyan.text("Bar")).toHaveCSS("border-bottom-width", LIGHT);
    await test
      .expect(cyan.text("Bar"))
      .toHaveCSS("padding-inline-start", DARK_LOW);
  });

  test("ak-outset variants match the low bands of the outer layer", async ({
    q,
  }) => {
    const darkLow = query(q.region("Outset bar on a dark low surface"));
    await test
      .expect(darkLow.text("Bar"))
      .toHaveCSS("padding-inline-start", DARK_LOW);

    const lightLow = query(q.region("Outset bar on a light low surface"));
    await test
      .expect(lightLow.text("Bar"))
      .toHaveCSS("padding-inline-start", LIGHT_LOW);
  });

  test("ak-outset variants read the nearest layer where the parent isn't a layer", async ({
    q,
  }) => {
    const darkTab = query(q.region("Outset bar under a dark tab"));
    const nested = darkTab.text("Nested text");
    await test.expect(nested).toHaveCSS("border-bottom-width", DARK);
    await test.expect(nested).toHaveCSS("padding-inline-start", DARK_HIGH);
    await test.expect(nested).toHaveCSS("text-decoration-line", DARK_LINE);

    const lightTab = query(q.region("Outset bar under a light tab"));
    await test
      .expect(lightTab.text("Nested text"))
      .toHaveCSS("border-bottom-width", LIGHT);
  });

  test("ak-outset variants read the outer layer where a conditional ak-outset doesn't apply", async ({
    q,
  }) => {
    const over = query(q.region("Bar over a dark tab"));
    const bar = over.text("Bar");
    await test.expect(bar).toHaveCSS("padding-inline-start", LIGHT_HIGH);
    await test.expect(bar).toHaveCSS("text-decoration-line", NOT_DARK);
    // The regular variants that the bar adds for this case read the tab.
    await test.expect(bar).toHaveCSS("border-bottom-width", DARK);
  });

  test("a bare layer with ak-outset takes the color of the outer layer", async ({
    q,
  }) => {
    for (const label of [
      "Outset bar under a dark tab",
      "Outset bar under a light tab",
    ]) {
      const surface = q.region(label);
      const surfaceColor = await surface.evaluate(
        (element) => getComputedStyle(element).backgroundColor,
      );
      await test
        .expect(query(surface).text("Bar"))
        .toHaveCSS("background-color", surfaceColor);
    }
  });

  // https://github.com/ariakit/ariakit/issues/8926
  for (const label of [
    "Outset bar in an outset frame",
    "Outset bar in an important outset frame",
  ]) {
    test(`ak-outset in an ak-outset layer reads the surface around both: ${label}`, async ({
      q,
    }) => {
      const frame = query(q.region(label));
      for (const [name, property] of [
        ["bar", "background-color"],
        ["note", "color"],
      ] as const) {
        const color = await readColor(frame.text(`Surface ${name}`), property);
        await test.expect
          .poll(() => readColor(frame.text(`Outset ${name}`), property))
          .toBe(color);
      }
    });
  }

  // https://github.com/ariakit/ariakit/issues/8926
  test("ak-outset reads the nearest layer where the parent isn't a layer", async ({
    q,
  }) => {
    const wrapper = query(q.region("Outset elements in a wrapper"));
    const color = await readColor(wrapper.text("Tab bar"), "background-color");
    await test.expect
      .poll(() => readColor(wrapper.text("Wrapped bar"), "background-color"))
      .toBe(color);
  });

  // ak-outset changes the parent color that ak-layer reads, so it must work
  // wherever each one comes from.
  // https://github.com/ariakit/ariakit/issues/8926
  for (const label of [
    "Applied layer bar",
    "Applied outset bar",
    "Important layer bar",
    "Responsive layer bar",
    "Important layer bar with an applied outset",
    "Important applied layer bar",
  ]) {
    test(`ak-outset reads the outer layer in the cascade: ${label}`, async ({
      q,
    }) => {
      const bars = query(q.region("Outset bars in the cascade"));
      const color = await readColor(
        bars.text("Surface bar"),
        "background-color",
      );
      await test.expect
        .poll(() => readColor(bars.text(label), "background-color"))
        .toBe(color);
    });
  }

  // https://github.com/ariakit/ariakit/issues/8926
  test("ak-outset reads the outer layer on pseudo-elements", async ({ q }) => {
    const region = query(q.region("Outset pseudo-elements"));
    const tab = region.text("Pseudo tab");
    const noteColor = await readColor(region.text("Surface note"), "color");
    await test.expect
      .poll(() => readColor(tab, "color", "::before"))
      .toBe(noteColor);
    const barColor = await readColor(
      region.text("Surface bar"),
      "background-color",
    );
    await test.expect
      .poll(() => readColor(tab, "background-color", "::after"))
      .toBe(barColor);
  });

  // An ak-outset element without ak-layer doesn't start a layer, so the parent
  // color that it inherits must reach the elements inside it.
  // https://github.com/ariakit/ariakit/issues/8926
  test("ak-outset text keeps the parent layer color for its descendants", async ({
    q,
  }) => {
    const surface = q.region("Outset elements in a wrapper");
    const color = await readColor(surface, "background-color");
    await test.expect
      .poll(() => readColor(query(surface).text("Badge"), "border-top-color"))
      .toBe(color);
  });

  // A body layer paints the canvas, so there is no other surface around it.
  // https://github.com/ariakit/ariakit/issues/8926
  test("ak-outset on a child of a body layer reads the body", async ({
    page,
    q,
  }) => {
    await page.evaluate(() => {
      document.body.classList.add("ak-layer", "ak-layer-l-20");
      for (const [text, className] of [
        ["Body bar", "ak-layer ak-layer-contrast"],
        [
          "Outset body bar",
          "ak-layer ak-layer-contrast ak-outset ak-outset-dark:border-b-[2px] ak-outset-dark-high:ps-1",
        ],
      ] as const) {
        const bar = document.createElement("div");
        bar.className = className;
        bar.textContent = text;
        document.body.append(bar);
      }
    });
    const color = await readColor(q.text("Body bar"), "background-color");
    await test.expect
      .poll(() => readColor(q.text("Outset body bar"), "background-color"))
      .toBe(color);
    const outsetBar = q.text("Outset body bar");
    await test.expect(outsetBar).toHaveCSS("border-bottom-width", DARK);
    await test.expect(outsetBar).toHaveCSS("padding-inline-start", DARK_HIGH);
  });
});
