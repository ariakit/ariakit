import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { getBox, hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";

function getExample(name: string) {
  return page.getByRole("article", { name, exact: true });
}

function getColor(locator: Locator) {
  const { backgroundColor } = getComputedStyle(locator.element());
  // Safari and Firefox round the steps of a blend, which changes the last
  // digits.
  return backgroundColor.replace(/\d+\.\d+/g, (value) =>
    Number(value).toFixed(2),
  );
}

/** The space between the edges of a part and the edges of its tag. */
function getSpace(part: Locator, tag: Locator) {
  const partBox = getBox(part);
  const tagBox = getBox(tag);
  return {
    top: partBox.top - tagBox.top,
    bottom: tagBox.bottom - partBox.bottom,
    start: partBox.left - tagBox.left,
  };
}

test("puts the same space above and below the content of a tag", () => {
  const box = getExample("Avatars");
  const field = box.getByRole("group", { name: "Recipients" });
  const tag = box.getByRole("option", { name: "Maya Chen" });
  const avatar = getSpace(tag.getByCss(".ui-avatar"), tag);
  expect(avatar.top).toBeGreaterThan(0);
  expect(avatar.bottom).toBeCloseTo(avatar.top, 1);
  expect(avatar.start).toBeCloseTo(avatar.top, 1);
  const mark = getSpace(tag.getByCss("svg"), tag);
  expect(mark.bottom).toBeCloseTo(mark.top, 1);
  // The tag is as far from the side of the field as from its top.
  const space = getSpace(tag, field);
  expect(space.start).toBeCloseTo(space.top, 1);
});

test("puts the same space around the tags and between them", () => {
  const box = getExample("Start slot on two lines");
  const field = box.getByRole("group", { name: "Filters" });
  const { clientTop } = field.element();
  const fieldBox = getBox(field);
  const first = getBox(box.getByRole("option", { name: "open" }));
  const second = getBox(box.getByRole("option", { name: "in progress" }));
  const nextLine = getBox(box.getByRole("option", { name: "design" }));
  const input = getBox(box.getByRole("textbox"));
  const space = first.top - fieldBox.top - clientTop;
  expect(space).toBeGreaterThan(0);
  expect(second.left - first.right).toBeCloseTo(space, 1);
  expect(nextLine.top - first.bottom).toBeCloseTo(space, 1);
  // The input has a line of its own here, as tall as the ones with tags.
  expect(input.height).toBeCloseTo(first.height, 1);
  expect(fieldBox.bottom - clientTop - input.bottom).toBeCloseTo(space, 1);
});

test("makes the corners of the parts follow the tag", () => {
  const box = getExample("Square parts");
  const tag = box.getByRole("option", { name: "Maya Chen" });
  const avatar = tag.getByCss(".ui-avatar");
  const mark = tag.getByCss(".ui-tag-remove");
  const getRadius = (locator: Locator) =>
    Number.parseFloat(getComputedStyle(locator.element()).borderRadius);
  const space = getSpace(avatar, tag);
  expect(space.start).toBeCloseTo(space.top, 1);
  expect(getBox(tag).right - getBox(mark).right).toBeCloseTo(space.top, 1);
  expect(getBox(mark).height).toBeCloseTo(getBox(avatar).height, 1);
  expect(getRadius(avatar)).toBeGreaterThan(0);
  expect(getRadius(avatar)).toBeCloseTo(getRadius(tag) - space.top, 1);
  expect(getRadius(mark)).toBeCloseTo(getRadius(avatar), 1);
});

test("puts twice the gap of the tags before the text", async () => {
  const box = getExample("Default");
  const field = box.getByRole("group", { name: "Keywords" });
  const input = box.getByRole("textbox", { name: "Keywords" });
  const travel = getBox(box.getByRole("option", { name: "travel" }));
  const coast = getBox(box.getByRole("option", { name: "coast" }));
  const gap = coast.left - travel.right;
  expect(getBox(input).top).toBeCloseTo(coast.top, 1);
  expect(getBox(input).left - coast.right).toBeCloseTo(gap * 2, 1);
  // Without tags, the text has the side padding of other fields.
  await input.click();
  await userEvent.keyboard("{Backspace}{Backspace}{Backspace}{Backspace}");
  await expect.element(box.getByRole("option")).toHaveLength(0);
  expect(getBox(input).left - getBox(field).left).toBeGreaterThan(gap * 3);
});

test("starts each line of tags at the same place", () => {
  const box = getExample("Start slot on two lines");
  const tags = box.getByRole("option");
  const starts = tags
    .elements()
    .map((element) => element.getBoundingClientRect())
    .reduce((lines, { top, left }) => {
      return lines.set(top, Math.min(left, lines.get(top) ?? left));
    }, new Map<number, number>());
  expect(starts.size).toBeGreaterThan(1);
  expect(new Set(starts.values()).size).toBe(1);
  // A line with only tags is as tall as one with the input.
  const { height } = getBox(box.getByRole("textbox"));
  for (const tag of tags.elements()) {
    expect(tag.getBoundingClientRect().height).toBe(height);
  }
});

test("keeps the height and the text of a field without tags", async () => {
  const box = getExample("Covered rows");
  const field = box.getByRole("group", { name: "Mood" });
  const { height } = getBox(field);
  await box.getByRole("textbox", { name: "Mood" }).click();
  await userEvent.keyboard("{Backspace}{Backspace}");
  await expect.element(box.getByRole("option")).toHaveLength(0);
  expect(getBox(field).height).toBe(height);
});

test("paints a tag with focus from a press and from the keyboard", async () => {
  const box = getExample("Colors");
  const passed = box.getByRole("option", { name: "passed" });
  const skipped = box.getByRole("option", { name: "skipped" });
  const failed = box.getByRole("option", { name: "failed" });
  const input = box.getByRole("textbox", { name: "Checks" });
  // The hover color of the field also changes the tags, so read their colors
  // with the pointer where the test keeps it.
  await hoverOver(skipped);
  const rest = [passed, skipped, failed].map(getColor);
  expect(new Set(rest).size).toBe(3);

  await skipped.click();
  await expect.element(skipped).toHaveFocus();
  const selected = getColor(skipped);
  expect(rest).not.toContain(selected);
  expect(getComputedStyle(skipped.element()).outlineStyle).toBe("none");

  // Every tag takes the same color, whatever its color is at rest.
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(failed).toHaveFocus();
  expect(getColor(failed)).toBe(selected);
  const text = failed.getByText("failed");
  expect(getComputedStyle(text.element()).color).toBe(
    getComputedStyle(failed.element()).color,
  );
  expect(getColor(skipped)).toBe(rest[1]);

  await userEvent.keyboard("{ArrowRight}");
  await expect.element(input).toHaveFocus();
  expect([passed, skipped, failed].map(getColor)).toEqual(rest);
});

test("removes a tag with its mark and with the keys", async () => {
  const box = getExample("Default");
  const input = box.getByRole("textbox", { name: "Keywords" });
  await input.click();
  await userEvent.keyboard("trains,");
  await expect.element(box.getByRole("option")).toHaveLength(3);
  const travel = box.getByRole("option", { name: "travel" });
  // Screen readers skip the mark, so it has no role.
  await travel.getByCss(".ui-tag-remove").click();
  await expect.element(box.getByRole("option")).toHaveLength(2);
  await expect.element(input).toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}{Backspace}");
  await expect
    .element(box.getByRole("option", { name: "coast" }))
    .toHaveFocus();
});

test("keeps the mark of a long value in the field", () => {
  const box = getExample("Value longer than the field");
  const field = getBox(box.getByRole("group", { name: "Addresses" }));
  const tag = box.getByRole("option");
  const text = tag.getByText("customer.support.and.returns@example.com");
  expect(text.element().scrollWidth).toBeGreaterThan(
    text.element().clientWidth,
  );
  expect(getBox(tag).right).toBeLessThan(field.right);
  expect(getBox(tag.getByCss("svg")).right).toBeLessThan(getBox(tag).right);
});

test("covers both sides of a frame", () => {
  const box = getExample("Covered rows");
  const frame = box.getByRole("group", { name: "Playlist" });
  const { clientLeft, clientWidth } = frame.element();
  const left = getBox(frame).left + clientLeft;
  for (const row of [
    box.getByRole("group", { name: "Mood" }),
    box.getByRole("textbox", { name: "Name" }),
  ]) {
    expect(getBox(row).left).toBeCloseTo(left, 1);
    expect(getBox(row).width).toBeCloseTo(clientWidth, 1);
  }
});
