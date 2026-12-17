import { expect } from "@playwright/test";
import type { Locator } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

async function getRadius(card: Locator, selector: string) {
  const frame = card.locator(selector);
  await expect(frame).toBeVisible();
  return frame.evaluate(
    (element) => getComputedStyle(element).borderStartStartRadius,
  );
}

async function getBox(card: Locator, selector: string) {
  const box = await card.locator(selector).boundingBox();
  expect(box).not.toBeNull();
  return box;
}

withFramework(import.meta.dirname, async ({ test }) => {
  test("keeps the radius that the nested frame has without the wrapper", async ({
    q,
  }) => {
    const nested = ".ak-frame-md";
    // Half the card radius, 0.375rem.
    expect(await getRadius(q.region("Nested frame"), nested)).toBe("6px");
    // The wrapper is square there, which would give the 0.125em minimum.
    expect(await getRadius(q.region("Wrapper"), nested)).toBe("6px");
  });

  test("adds the wrapper margin to the distance", async ({ q }) => {
    const nested = ".ak-frame-2xl\\/4";
    const expected = await getRadius(
      q.region("Nested frame with a margin"),
      nested,
    );
    // Without the margin, the distance would be 1rem, and the radius 8.89px.
    expect(expected).toBe("6px");
    expect(await getRadius(q.region("Wrapper with a margin"), nested)).toBe(
      expected,
    );
  });

  test("stretches a cover over the wrapper padding only", async ({ q }) => {
    const card = q.region("Cover in a wrapper");
    // The wrapper passes the card distance in the border context, which a cover
    // doesn't stretch over, so the cover fills the wrapper.
    const wrapper = await getBox(card, ".ak-frame-p-2");
    const cover = await getBox(card, ".ak-frame-cover");
    expect(cover?.x).toBe(wrapper?.x);
    expect(cover?.width).toBe(wrapper?.width);
  });

  test("follows the corners of a wrapper with a declared radius", async ({
    q,
  }) => {
    const nested = ".ak-frame-md";
    // The panel declares 0.25rem, and the frame flush inside it follows it.
    expect(
      await getRadius(q.region("Panel with a declared radius"), nested),
    ).toBe("4px");
    // ak-frame-rounded-none declares square corners: the 0.125em minimum.
    expect(await getRadius(q.region("Square wrapper"), nested)).toBe("2px");
    // So does ak-frame-force without a radius utility.
    expect(await getRadius(q.region("Forced wrapper"), nested)).toBe("2px");
  });

  test("follows the corners of a panel with an edge", async ({ q }) => {
    const nested = ".ak-frame-md";
    // The panel is 4px, and the frame flush inside it is concentric with its
    // inner edge. If the panel passed the card through, both frames would be
    // 6px, half the card radius.
    expect(await getRadius(q.region("Panel with a border"), nested)).toBe(
      "3px",
    );
    // A ring doesn't count in the distance.
    expect(await getRadius(q.region("Panel with a ring"), nested)).toBe("4px");
  });

  // The edge inherited from the card ring is a ring in the light scheme and a
  // border in the dark scheme. If the panel passed the card through, the frame
  // inside would be 6px in both.
  for (const [colorScheme, radius] of [
    ["light", "4px"],
    ["dark", "3px"],
  ] as const) {
    test.describe(() => {
      test.use({ colorScheme });

      test(`follows the corners of a panel with an inherited edge (${colorScheme})`, async ({
        q,
      }) => {
        const region = q.region("Panel with an inherited edge");
        expect(await getRadius(region, ".ak-frame-md")).toBe(radius);
      });
    });
  }

  test("follows the corners of a cover", async ({ q }) => {
    const region = q.region("Cover over a ring");
    // The cover border covers the card ring, so its corner is 16px.
    expect(await getRadius(region, ".ak-frame-cover")).toBe("16px");
    // Half of the cover corner. Through the cover, it would be half of the
    // card's 12px border box, 6px.
    expect(await getRadius(region, ".ak-frame-xl\\/2")).toBe("8px");
  });

  test("ignores the margin of a top-level wrapper", async ({ q }) => {
    // No parent edge, so the nested frame is at the edge of the square wrapper:
    // the 0.125em minimum of a square parent. With the margin, it would be 6px.
    const region = q.region("Top-level square wrapper with a margin");
    expect(await getRadius(region, ".ak-frame-md")).toBe("2px");
  });

  test("keeps the declared radius under top-level wrappers without corners", async ({
    q,
  }) => {
    const nested = ".ak-frame-md";
    // No frame with corners above, so the nested frame keeps its declared
    // 0.375rem. If a wrapper were a square parent, it would get the 0.125em
    // minimum, 2px.
    expect(
      await getRadius(q.region("Top-level wrapper with a margin"), nested),
    ).toBe("6px");
    expect(
      await getRadius(q.region("Top-level wrapper with padding"), nested),
    ).toBe("6px");
    expect(
      await getRadius(q.region("Wrapper in a top-level wrapper"), nested),
    ).toBe("6px");
  });
});
