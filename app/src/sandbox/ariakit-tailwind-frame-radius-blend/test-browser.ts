import type { query as getQuery } from "@ariakit/test/playwright";
import { expect } from "@playwright/test";
import type { Locator } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

type Query = ReturnType<typeof getQuery>;

const DISTANCES = ["4px", "8px", "12px", "16px", "20px", "24px"];
// Each engine has its own largest length, so a pill radius has no exact value.
const PILL_RADIUS = 1e6;
// The buttons without a border are 40px tall.
const HALF_HEIGHT = 20;

// Each engine serializes fractions of a pixel with its own precision.
function round(radius: number) {
  return Math.round(radius * 100) / 100;
}

async function getButtonRadii(panel: Locator) {
  const buttons = panel.locator("[data-button]");
  await expect(buttons.first()).toBeVisible();
  return buttons.evaluateAll((elements) =>
    elements.map((element) => {
      return Number.parseFloat(getComputedStyle(element).borderTopLeftRadius);
    }),
  );
}

// Returns the button radius at each distance from the panel edge.
async function getSweepRadii(q: Query, name: string) {
  const radii: number[] = [];
  for (const distance of DISTANCES) {
    const [radius] = await getButtonRadii(q.region(`${name}, ${distance}`));
    if (radius == null) {
      throw new Error(`Button not found in ${name}, ${distance}`);
    }
    radii.push(radius);
  }
  return radii;
}

withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/issues/8629
  test("keeps half the parent radius and then brings back the declared radius at twice the parent radius", async ({
    q,
  }) => {
    // The radius is concentric down to half the parent radius, which it keeps
    // until a line from 0 at half the parent radius passes it. The line reaches
    // the declared radius at twice the parent radius.
    const radii = await getSweepRadii(q, "12px panel, 12px button");
    expect(radii.map(round)).toEqual([8, 6, 6, 6.67, 9.33, 12]);
    // Half the parent radius is the declared radius here.
    expect(await getSweepRadii(q, "24px panel, 12px button")).toEqual([
      20, 16, 12, 12, 12, 12,
    ]);
  });

  // https://github.com/ariakit/ariakit/issues/8629
  test("keeps a concentric radius that is larger than the declared radius", async ({
    q,
  }) => {
    // No step to the declared radius at any distance.
    expect(await getSweepRadii(q, "32px panel, 8px button")).toEqual([
      28, 24, 20, 16, 12, 8,
    ]);
    expect(
      await getSweepRadii(q, "12px panel, button without a radius"),
    ).toEqual([8, 4, 0, 0, 0, 0]);
    // A button in a pill stays a pill.
    for (const radius of await getSweepRadii(q, "Full panel, 8px button")) {
      expect(radius).toBeGreaterThan(PILL_RADIUS);
    }
  });

  // https://github.com/ariakit/ariakit/issues/8629
  test("brings back a pill at the parent radius", async ({ q }) => {
    // From 12px, the radius is at least half the button height.
    const fullRadii = await getSweepRadii(q, "12px panel, full button");
    expect(fullRadii.map(round)).toEqual([8, 6.67, 20, 33.33, 46.67, 60]);
    // Before it is a pill, the radius stays at least half the parent radius.
    const largeRadii = await getSweepRadii(q, "28px panel, full button");
    expect(largeRadii.map(round)).toEqual([24, 20, 16, 14, 14, 14.29]);
  });

  // https://github.com/ariakit/ariakit/issues/8629
  test("brings back the declared radius at 0.5em in a square parent", async ({
    q,
  }) => {
    // A square parent counts as a 0.25em parent radius, which is 4px here.
    expect(await getSweepRadii(q, "Square panel, 12px button")).toEqual([
      4, 12, 12, 12, 12, 12,
    ]);
  });

  // https://github.com/ariakit/ariakit/issues/8629
  test("treats a declared radius of half the height as a pill", async ({
    q,
  }) => {
    const fullRadii = await getSweepRadii(q, "12px panel, full button");
    const halfHeightRadii = await getSweepRadii(q, "12px panel, 20px button");
    expect(halfHeightRadii.map(round)).toEqual(
      fullRadii.map((radius) => round(Math.min(radius, HALF_HEIGHT))),
    );
  });

  // https://github.com/ariakit/ariakit/issues/8629
  test("speeds up the line with the roundness of the button", async ({ q }) => {
    // At three quarters of the half height, the line ends at twice the parent
    // radius, and at the half height, it ends at the parent radius, here 12px.
    // The speed changes without a jump between them.
    const radii = await Promise.all(
      ["15px button", "17.5px button", "20px button"].map(async (name) => {
        const [radius] = await getButtonRadii(q.region(`12px panel, ${name}`));
        return radius;
      }),
    );
    expect(radii.map((radius) => round(radius ?? 0))).toEqual([6, 11.67, 20]);
  });

  // https://github.com/ariakit/ariakit/issues/8629
  test("counts the border in the half height of a pill", async ({ q }) => {
    // With its 4px border, the button is 48px tall, so it is a pill at 24px,
    // which it reaches at the parent radius, here 12px.
    const radii = await getButtonRadii(
      q.region("12px panel, full button with a border"),
    );
    expect(radii.map(round)).toEqual([24]);
  });

  // https://github.com/ariakit/ariakit/issues/8629
  test("matches the documented radii of the default tokens", async ({ q }) => {
    // The panel and the button declare 12px. The values are 0.5rem, 0.375rem,
    // and 0.75rem.
    expect(await getButtonRadii(q.region("ak-frame-xl/1"))).toEqual([8]);
    expect(await getButtonRadii(q.region("ak-frame-xl/3"))).toEqual([6]);
    expect(await getButtonRadii(q.region("ak-frame-xl/6"))).toEqual([12]);
  });

  test("measures the distance with the frame margin and the parent border", async ({
    q,
  }) => {
    expect(await getButtonRadii(q.region("Forced radius"))).toEqual([12]);
    // Each button is 12px from the edge of a 32px panel, so its radius is the
    // concentric 20px. A distance counted once too often or not at all gives
    // another radius.
    expect(await getButtonRadii(q.region("Frame margin"))).toEqual([20]);
    expect(await getButtonRadii(q.region("Panel border"))).toEqual([20]);
    // The ring is outside the panel, so it does not count.
    expect(await getButtonRadii(q.region("Panel ring"))).toEqual([20]);
  });

  test("uses the radius of each parent frame in nested frames", async ({
    q,
  }) => {
    // The cover takes the panel radius, and its button is 10px from its edge.
    expect(await getButtonRadii(q.region("Cover frame"))).toEqual([24, 14]);
    // The inner button follows the 16px radius of the outer button.
    expect(await getButtonRadii(q.region("Three levels"))).toEqual([16, 8]);
  });

  test("keeps the concentric radius of a frame without a declared radius", async ({
    q,
  }) => {
    // The inner frame is 16px from the edge of the 24px outer button, through
    // the button padding and its own margin, so its radius is the concentric
    // 8px, not a radius from the 12px that the outer button declares.
    expect(await getButtonRadii(q.region("Frame without a radius"))).toEqual([
      24, 8,
    ]);
  });

  test("resolves an em padding that comes through custom properties against the frame text", async ({
    q,
  }) => {
    // A parent declares the em, and the button reads it through its own custom
    // property. Half an em of the 20px button text is 10px, and of the 16px
    // parent text, 8px.
    for (const name of [
      "Inherited em padding in a frame panel",
      "Inherited em padding without a frame parent",
    ]) {
      const button = q.region(name).locator("[data-button]");
      await expect(button).toHaveCSS("padding-top", "10px");
    }
  });
});
