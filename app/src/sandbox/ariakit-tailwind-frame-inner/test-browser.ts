import { expect } from "@playwright/test";
import type { Locator } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

async function getRadius(frame: Locator) {
  await expect(frame).toBeVisible();
  return frame.evaluate(
    (element) => getComputedStyle(element).borderStartStartRadius,
  );
}

function getList(example: Locator) {
  return getRadius(example.locator("[data-list]"));
}

function getItem(example: Locator, name = "lg") {
  return getRadius(example.locator(`[data-item="${name}"]`));
}

withFramework(import.meta.dirname, async ({ test }) => {
  test("adds the padding and the border to the declared radius", async ({
    q,
  }) => {
    const example = q.region("Inner radius");
    // lg is 8px, the padding 4px, and the border 1px.
    expect(await getList(example)).toBe("13px");
    expect(await getItem(example)).toBe("8px");
    const variable = q.region("Variable radius");
    expect(await getList(variable)).toBe("10px");
    expect(await getItem(variable)).toBe("6px");
  });

  test("lets a larger item keep its own radius at a large padding", async ({
    q,
  }) => {
    const example = q.region("Large padding");
    expect(await getList(example)).toBe("40px");
    expect(await getItem(example)).toBe("8px");
    // The item is farther from the list edge than half the list radius, so it
    // moves to its own xl radius.
    expect(await getItem(example, "xl")).toBe("12px");
  });

  test("leaves out a ring, which takes no room", async ({ q }) => {
    const example = q.region("Ring");
    expect(await getList(example)).toBe("12px");
    expect(await getItem(example)).toBe("8px");
  });

  test("forces the sum with ak-frame-force", async ({ q }) => {
    const example = q.region("Forced in a card");
    // Without the sum, the forced radius would be 8px.
    expect(await getList(example)).toBe("13px");
    expect(await getItem(example)).toBe("8px");
  });

  // https://github.com/ariakit/ariakit/pull/8784
  test("keeps the sum at any margin of a frame without a parent frame", async ({
    q,
  }) => {
    for (const label of ["Margin", "Negative margin"]) {
      const example = q.region(label);
      expect(await getList(example)).toBe("13px");
      expect(await getItem(example)).toBe("8px");
    }
  });

  test("keeps the corners square in a square theme", async ({ q }) => {
    const example = q.region("Square theme");
    // The padding and the border alone would round the list to 5px.
    expect(await getList(example)).toBe("0px");
    expect(await getItem(example)).toBe("0px");
  });
});
