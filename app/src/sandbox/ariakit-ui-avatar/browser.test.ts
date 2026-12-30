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
  // The font size of the avatar itself counts too.
  await expect.element(avatars.nth(3)).toHaveClass("text-xl");
  await expectSquare(avatars.nth(3), getFontSize(avatars.nth(3)) * 2);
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

// The image takes its box from the height of the photo, so a photo that is not
// square could leave a gap or overflow the avatar.
// https://github.com/ariakit/ariakit/issues/8729
test.each([
  ["wide", 80, 20],
  ["tall", 20, 80],
])("fills the avatar with a %s photo", async (_, width, height) => {
  const avatar = page
    .getByRole("article", { name: "Photo" })
    .getByRole("img", { name: "Maya Rivera" });
  // The photo is decorative, so it has no role to query.
  const photo = avatar.getByCss("img").element() as HTMLImageElement;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"/>`;
  photo.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  await expect.poll(() => photo.naturalHeight).toBe(height);
  const avatarBox = avatar.element().getBoundingClientRect();
  // Compare plain objects, because toEqual ignores the getters of a DOMRect.
  await expect
    .poll(() => photo.getBoundingClientRect().toJSON())
    .toEqual(avatarBox.toJSON());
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

test("keeps the line between avatars in a button group", () => {
  const avatar = page
    .getByRole("article", { name: "Group in a button group" })
    .getByText("HK")
    .first();
  // The line is a shadow without a blur, and its last length is the width.
  const { boxShadow } = getComputedStyle(avatar.element());
  const width = Number(boxShadow.match(/([\d.]+)px$/)?.[1]);
  expect(width).toBeCloseTo(getBox(avatar).width / 16, 1);
});

/** Returns the point in the middle of an element. */
function getCenter(element: Locator) {
  const box = getBox(element);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Returns the distance from the middle of the avatar to that of its slot. */
function getSlotDistance(avatar: Locator) {
  const center = getCenter(avatar);
  // The avatar is one image, so its slot has no role to query.
  const slot = getCenter(avatar.getByCss(".ui-avatar-slot"));
  return { x: slot.x - center.x, y: slot.y - center.y };
}

test("puts slots on the edge of the avatar", () => {
  const box = page.getByRole("article", { name: "Slot places" });
  const places = {
    "top-start": [-1, -1],
    top: [0, -1],
    "top-end": [1, -1],
    "bottom-start": [-1, 1],
    bottom: [0, 1],
    "bottom-end": [1, 1],
  } as const;
  for (const [place, [x, y]] of Object.entries(places)) {
    const round = box.getByRole("img", { name: `full ${place}`, exact: true });
    const radius = getBox(round).width / 2;
    // On a round avatar, a corner slot sits on the curve, which is this part of
    // the radius away on each axis.
    const scale = x && y ? Math.SQRT1_2 : 1;
    const distance = getSlotDistance(round);
    expect(Math.abs(distance.x - x * radius * scale)).toBeLessThanOrEqual(1);
    expect(Math.abs(distance.y - y * radius * scale)).toBeLessThanOrEqual(1);
    const square = box.getByRole("img", { name: `lg ${place}`, exact: true });
    const squareDistance = getSlotDistance(square);
    expect(Math.abs(squareDistance.x - x * radius)).toBeLessThanOrEqual(1);
    expect(Math.abs(squareDistance.y - y * radius)).toBeLessThanOrEqual(1);
  }
});

test("sizes slots from the avatar and grows them with a count", () => {
  const sizes = page.getByRole("article", { name: "Slot sizes" });
  for (const name of [
    "Size 24",
    "Size 14",
    "Size 10",
    "Size 8",
    // The font size and the line height of the avatar itself count too.
    "Large text",
    "Dot",
  ]) {
    const avatar = sizes.getByRole("img", { name, exact: true });
    const slot = getBox(avatar.getByCss(".ui-avatar-slot"));
    // An even size keeps an icon in the middle.
    expect(slot.width).toBeCloseTo(slot.height, 2);
    expect(slot.width % 2).toBeCloseTo(0, 2);
    const difference = slot.width - getBox(avatar).width * 0.36;
    expect(Math.abs(difference)).toBeLessThanOrEqual(1);
  }
  const counts = page.getByRole("article", { name: "Slot counts" });
  const getWidths = (name: string) => {
    const avatar = counts.getByRole("img", { name });
    const slot = getBox(avatar.getByCss(".ui-avatar-slot"));
    const textWidth = getTextWidth(avatar.getByCss(".ui-avatar-slot"));
    return { width: slot.width, height: slot.height, textWidth };
  };
  const digit = getWidths("3 unread");
  expect(digit.width).toBeCloseTo(digit.height, 2);
  // A slot with its own text styles still takes its sizes from the avatar.
  const smallText = getWidths("Small text");
  expect(smallText.width).toBeCloseTo(digit.width, 2);
  expect(smallText.height).toBeCloseTo(digit.height, 2);
  expect(smallText.textWidth).toBeCloseTo(digit.textWidth, 0);
  const digits = getWidths("99+ unread");
  expect(digits.height).toBeCloseTo(digit.height, 2);
  expect(digits.width).toBeGreaterThan(digit.width);
});

test("draws the focus ring outside of the avatar ring", async () => {
  const link = page
    .getByRole("article", { name: "Ring in controls and groups" })
    .getByRole("link", { name: "New story" });
  link.element().focus();
  await expect.element(link).toHaveFocus();
  const { outlineOffset } = getComputedStyle(link.element());
  const ring = getComputedStyle(link.element(), "::before");
  // The inset is negative, because the ring is outside of the avatar.
  expect(Number.parseFloat(outlineOffset)).toBeGreaterThan(
    -Number.parseFloat(ring.top),
  );
});
