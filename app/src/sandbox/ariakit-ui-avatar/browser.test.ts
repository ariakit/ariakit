import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

function getLineHeight(element: Locator) {
  return Number.parseFloat(getComputedStyle(element.element()).lineHeight);
}

function getFontSize(element: Locator) {
  return Number.parseFloat(getComputedStyle(element.element()).fontSize);
}

/** Waits until the element is a square with sides of `size` pixels. */
async function expectSquare(element: Locator, size: number) {
  await expect
    .poll(() => {
      const box = getBox(element);
      return [box.width, box.height];
    })
    .toEqual([expect.closeTo(size, 0), expect.closeTo(size, 0)]);
}

/** Returns the width of the text of an avatar, without the avatar box. */
function getTextWidth(avatar: Locator) {
  const node = avatar.element();
  const range = node.ownerDocument.createRange();
  range.selectNodeContents(node);
  return range.getBoundingClientRect().width;
}

test("takes two lines of the text around it by default", async () => {
  const box = page.getByRole("article", { name: "Default" });
  const lineHeight = getLineHeight(box.getByText("Hana Kobayashi"));
  await expectSquare(box.getByText("HK"), lineHeight * 2);
});

test("follows the font size with a number size", async () => {
  const avatars = page
    .getByRole("article", { name: "Size follows text" })
    .getByText("HK");
  // The default size is two lines, so it grows with the text.
  await expectSquare(avatars.nth(0), getLineHeight(avatars.nth(0)) * 2);
  await expectSquare(avatars.nth(1), getLineHeight(avatars.nth(1)) * 2);
  // $size={8} is eight spacing steps, which is two times the font size.
  await expectSquare(avatars.nth(2), getFontSize(avatars.nth(2)) * 2);
});

test("fits the initials inside the avatar at each size", () => {
  const avatars = [
    ...page.getByRole("article", { name: "Sizes" }).getByText("HK").all(),
    page.getByRole("article", { name: "Initials" }).getByText("WW"),
    page.getByRole("article", { name: "Initials" }).getByText("+12"),
  ];
  for (const avatar of avatars) {
    const { width } = getBox(avatar);
    const textWidth = getTextWidth(avatar);
    expect(textWidth).toBeGreaterThan(0);
    expect(textWidth).toBeLessThan(width);
  }
});

// The photo is an SVG with only a viewBox. A failed image has a natural width
// of 0, so the photo must not report 0 in any engine.
test("keeps a loaded SVG photo", async () => {
  // The photo is decorative, so it has no role to query.
  const photos = page
    .getByRole("article", { name: "Photo" })
    .getByRole("img", { name: "Maya Rivera" })
    .getByCss("img");
  await expect.element(photos).toHaveLength(1);
  await expect
    .poll(() => [
      (photos.element() as HTMLImageElement).complete,
      (photos.element() as HTMLImageElement).naturalWidth > 0,
    ])
    .toEqual([true, true]);
});

test("keeps the line height of running text", async () => {
  const paragraph = page
    .getByRole("article", { name: "In running text" })
    .getByText(/^Assigned to/);
  const lineHeight = getLineHeight(paragraph);
  await expectSquare(paragraph.getByText("HK"), lineHeight);
  await expect.poll(() => getBox(paragraph).height).toBeCloseTo(lineHeight, 0);
});

test("fills the height of a box slot", async () => {
  const box = page.getByRole("article", { name: "In a control" });
  const lineHeight = getLineHeight(box.getByText("Maya Rivera"));
  await expectSquare(box.getByText("MR"), lineHeight);
  // A full slot takes the height of the button.
  const button = getBox(box.getByRole("button", { name: "Noah Patel" }));
  await expectSquare(box.getByText("NP"), button.height);
});

for (const [title, name] of [
  ["Group", "Project members"],
  ["Group with wrapped avatars", "Wrapped members"],
  ["Group in right-to-left text", "Right-to-left members"],
] as const) {
  test(`overlaps the avatars of a group: ${title}`, () => {
    const group = page
      .getByRole("article", { name: title })
      .getByRole("group", { name });
    const rtl = title === "Group in right-to-left text";
    const boxes = [];
    for (const initials of ["HK", "TB", "RD", "OW"]) {
      boxes.push(getBox(group.getByText(initials)));
    }
    for (const [index, box] of boxes.entries()) {
      const previous = boxes[index - 1];
      if (!previous) continue;
      expect(box.width).toBeCloseTo(previous.width, 0);
      // Each avatar starts inside the one before it and ends after it.
      const gap = rtl
        ? previous.x - (box.x + box.width)
        : box.x - (previous.x + previous.width);
      expect(gap).toBeLessThan(0);
      expect(Math.abs(gap)).toBeLessThan(box.width / 2);
    }
  });
}

test("sets the size of the avatars in a group", async () => {
  const box = page.getByRole("article", { name: "Group sizes" });
  // A size step is a quarter of the font size.
  const step = getFontSize(box.getByRole("group", { name: "Small group" })) / 4;
  await expectSquare(
    box.getByRole("group", { name: "Small group" }).getByText("HK"),
    step * 7,
  );
  await expectSquare(
    box.getByRole("group", { name: "Large group" }).getByText("HK"),
    step * 14,
  );
  // An avatar with its own size keeps it.
  const mixed = box.getByRole("group", { name: "Mixed group" });
  await expectSquare(mixed.getByText("HK"), step * 8);
  await expectSquare(mixed.getByText("TB"), step * 12);
});
