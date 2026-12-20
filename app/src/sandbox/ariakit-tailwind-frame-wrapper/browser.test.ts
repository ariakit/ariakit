import { expect, test, beforeEach, describe } from "vitest";
import { page, commands } from "vitest/browser";
import type { Locator } from "vitest/browser";

async function getRadius(card: Locator, selector: string) {
  const frame = card.getByCss(selector);
  await expect.element(frame).toBeVisible();
  return getComputedStyle(frame.element()).borderStartStartRadius;
}

function getBox(card: Locator, selector: string) {
  const box = card.getByCss(selector).element().getBoundingClientRect();
  expect(box.width).toBeGreaterThan(0);
  return box;
}

test("keeps the radius that the nested frame has without the wrapper", async () => {
  const nested = ".ak-frame-md";
  // Half the card radius, 0.375rem.
  expect(
    await getRadius(page.getByRole("region", { name: "Nested frame" }), nested),
  ).toBe("6px");
  // The wrapper is square there, which would give the 0.125em minimum.
  expect(
    await getRadius(page.getByRole("region", { name: "Wrapper" }), nested),
  ).toBe("6px");
});

test("adds the wrapper margin to the distance", async () => {
  const nested = ".ak-frame-2xl\\/4";
  const expected = await getRadius(
    page.getByRole("region", { name: "Nested frame with a margin" }),
    nested,
  );
  // Without the margin, the distance would be 1rem, and the radius 8.89px.
  expect(expected).toBe("6px");
  expect(
    await getRadius(
      page.getByRole("region", { name: "Wrapper with a margin" }),
      nested,
    ),
  ).toBe(expected);
});

test("stretches a cover over the wrapper padding only", () => {
  const card = page.getByRole("region", { name: "Cover in a wrapper" });
  // The wrapper passes the card distance in the border context, which a cover
  // doesn't stretch over, so the cover fills the wrapper.
  const wrapper = getBox(card, ".ak-frame-p-2");
  const cover = getBox(card, ".ak-frame-cover");
  expect(cover.x).toBe(wrapper.x);
  expect(cover.width).toBe(wrapper.width);
});

test("follows the corners of a wrapper with a declared radius", async () => {
  const nested = ".ak-frame-md";
  // The panel declares 0.25rem, and the frame flush inside it follows it.
  expect(
    await getRadius(
      page.getByRole("region", { name: "Panel with a declared radius" }),
      nested,
    ),
  ).toBe("4px");
  // ak-frame-rounded-none declares square corners: the 0.125em minimum.
  expect(
    await getRadius(
      page.getByRole("region", { name: "Square wrapper" }),
      nested,
    ),
  ).toBe("2px");
  // So does ak-frame-force without a radius utility.
  expect(
    await getRadius(
      page.getByRole("region", { name: "Forced wrapper" }),
      nested,
    ),
  ).toBe("2px");
});

test("follows the corners of a panel with an edge", async () => {
  const nested = ".ak-frame-md";
  // The panel is 4px, and the frame flush inside it is concentric with its
  // inner edge. If the panel passed the card through, both frames would be 6px,
  // half the card radius.
  expect(
    await getRadius(
      page.getByRole("region", { name: "Panel with a border" }),
      nested,
    ),
  ).toBe("3px");
  // A ring doesn't count in the distance.
  expect(
    await getRadius(
      page.getByRole("region", { name: "Panel with a ring" }),
      nested,
    ),
  ).toBe("4px");
});

// The edge inherited from the card ring is a ring in the light scheme and a
// border in the dark scheme. If the panel passed the card through, the frame
// inside would be 6px in both.
for (const [colorScheme, radius] of [
  ["light", "4px"],
  ["dark", "3px"],
] as const) {
  describe(() => {
    beforeEach(() => commands.emulateMedia({ colorScheme }));

    test(`follows the corners of a panel with an inherited edge (${colorScheme})`, async () => {
      const region = page.getByRole("region", {
        name: "Panel with an inherited edge",
      });
      expect(await getRadius(region, ".ak-frame-md")).toBe(radius);
    });
  });
}

test("follows the corners of a cover", async () => {
  const region = page.getByRole("region", { name: "Cover over a ring" });
  // The cover border covers the card ring, so its corner is 16px.
  expect(await getRadius(region, ".ak-frame-cover")).toBe("16px");
  // Half of the cover corner. Through the cover, it would be half of the card's
  // 12px border box, 6px.
  expect(await getRadius(region, ".ak-frame-xl\\/2")).toBe("8px");
});

test("ignores the margin of a top-level wrapper", async () => {
  // No parent edge, so the nested frame is at the edge of the square wrapper:
  // the 0.125em minimum of a square parent. With the margin, it would be 6px.
  const region = page.getByRole("region", {
    name: "Top-level square wrapper with a margin",
  });
  expect(await getRadius(region, ".ak-frame-md")).toBe("2px");
});

test("keeps the declared radius under top-level wrappers without corners", async () => {
  const nested = ".ak-frame-md";
  // No frame with corners above, so the nested frame keeps its declared
  // 0.375rem. If a wrapper were a square parent, it would get the 0.125em
  // minimum, 2px.
  expect(
    await getRadius(
      page.getByRole("region", { name: "Top-level wrapper with a margin" }),
      nested,
    ),
  ).toBe("6px");
  expect(
    await getRadius(
      page.getByRole("region", { name: "Top-level wrapper with padding" }),
      nested,
    ),
  ).toBe("6px");
  expect(
    await getRadius(
      page.getByRole("region", { name: "Wrapper in a top-level wrapper" }),
      nested,
    ),
  ).toBe("6px");
});
