import { version } from "react";
import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import {
  hoverOver,
  inkAlpha,
  tabInto,
} from "#app/test-utils/browser/ariakit-ui.ts";

/** Reads the OKLCH chroma of the computed background color of an element. */
function getFillChroma(element: Locator) {
  const node = element.element();
  const color = getComputedStyle(node).backgroundColor;
  const chroma = /^oklch\(\S+\s+([\d.e-]+)/.exec(color)?.[1];
  if (chroma == null) {
    throw new Error(`Expected an oklch() background, got ${color}`);
  }
  return Number(chroma);
}

/** Reads the alpha of the 1px ring that a frame draws as a box shadow. */
function getRingAlpha(element: Locator) {
  const node = element.element();
  const shadow = getComputedStyle(node).boxShadow;
  const ring = /oklch\([^/)]*(?:\/\s*([\d.e-]+))?\) 0px 0px 0px 1px/;
  const match = ring.exec(shadow);
  if (match == null) {
    throw new Error(`Expected a 1px oklch() ring, got ${shadow}`);
  }
  return Number(match[1] ?? 1);
}

test("shows the pointer on enabled buttons only", async () => {
  const command = page
    .getByRole("article", { name: "Default" })
    .getByRole("button", { name: "Cancel" });
  await expect.element(command).toHaveStyle("cursor: pointer");
  const submit = page
    .getByRole("article", { name: "Native submit input" })
    .getByRole("button", { name: "Submit form" });
  await expect.element(submit).toHaveStyle("cursor: pointer");
  const disabled = page
    .getByRole("article", { name: "Disabled" })
    .getByRole("button", { name: "Delete 3" });
  await expect.element(disabled).toHaveStyle("cursor: not-allowed");
});

test("lets a plain cursor utility replace the pointer", async () => {
  const button = page
    .getByRole("article", { name: "Custom cursor" })
    .getByRole("button", { name: "Keep the arrow" });
  await expect.element(button).toHaveStyle("cursor: default");
});

// The edge of an avatar border shows only with a higher contrast setting, so a
// disabled control keeps it hidden. The 5% edge of a disabled control would be
// below the threshold of the page capture.
// https://github.com/ariakit/ariakit/pull/8715#discussion_r4835419967
test("keeps the adaptive edge of an avatar hidden in a disabled control", () => {
  const example = page.getByRole("article", { name: "Disabled avatars" });
  // The tinted and the full color avatar, which both draw an adaptive edge.
  for (const initials of ["J", "R"]) {
    const alpha = getRingAlpha(example.getByText(initials));
    expect(alpha, initials).toBe(0);
  }
});

// A disabled control fades an avatar with a mix from its full color, also one
// with $contrast and an explicit mix. The contrast keeps the lightness, so the
// chroma that the mix would remove is below the threshold of the page capture.
// https://github.com/ariakit/ariakit/pull/8715#discussion_r4835424431
test("fades a $contrast avatar with a mix from its full color in a disabled control", () => {
  const example = page.getByRole("article", { name: "Disabled avatars" });
  const fullColor = getFillChroma(example.getByText("R"));
  const contrast = getFillChroma(example.getByText("C"));
  expect(contrast).toBeCloseTo(fullColor, 2);
});

// The ink inherits into the slots, so the icon dims with the label and both
// come back to full strength under the pointer.
test("dims the slots with the label and restores them on hover", async () => {
  const example = page.getByRole("article", { name: "Dimmed button" });
  const button = example.getByRole("button", { name: "Share 9" });
  const label = example.getByText("Share");
  const icon = button.getByCss("svg");
  // The badge wraps its text in a label; the innermost span is the text.
  const badge = button.getByCss("span").filter({ hasText: /^9$/ }).last();
  const labelAlpha = inkAlpha(label);
  expect(labelAlpha).toBeLessThan(1);
  expect(inkAlpha(icon)).toBe(labelAlpha);
  // The badge paints its own color, so it stops at its own readable floor.
  const badgeAlpha = inkAlpha(badge);
  expect(badgeAlpha).toBeGreaterThan(labelAlpha);
  expect(badgeAlpha).toBeLessThan(1);
  await hoverOver(button);
  await expect.poll(() => inkAlpha(label)).toBe(1);
  await expect.poll(() => inkAlpha(icon)).toBe(1);

  const dim = example.getByRole("button", { name: "Stay dim" });
  await hoverOver(dim);
  await expect.poll(() => inkAlpha(dim.getByCss("svg"))).toBe(labelAlpha);
  expect(inkAlpha(example.getByText("Stay dim"))).toBe(labelAlpha);
});

test("keeps a focusable disabled button in the tab order", async () => {
  const focusable = page.getByRole("article", { name: "Focusable disabled" });
  const button = focusable.getByRole("button", { name: "Export" });
  await expect.element(button).toHaveAttribute("aria-disabled", "true");
  await expect.element(button).not.toHaveAttribute("disabled");
  await tabInto(focusable);
  await expect.element(button).toHaveFocus();

  // A natively disabled button is not a stop, so Tab passes it by.
  const native = page.getByRole("article", { name: "Disabled bevel" });
  await tabInto(native);
  await expect
    .element(native.getByRole("button", { name: "Archive" }))
    .not.toHaveFocus();
  await expect.element(page.getByCss("main :focus")).toHaveLength(1);
});

test("checks the clicked radio of a button radio group", async () => {
  const segmented = page
    .getByRole("article", { name: "Segmented control" })
    .getByRole("radiogroup", { name: "View" });
  await expect
    .element(segmented.getByRole("radio", { name: "List" }))
    .toBeChecked();
  await segmented.getByRole("radio", { name: "Grid" }).click();
  await expect
    .element(segmented.getByRole("radio", { name: "Grid" }))
    .toBeChecked();
  await expect
    .element(segmented.getByRole("radio", { name: "List" }))
    .not.toBeChecked();

  const vertical = page
    .getByRole("article", { name: "Vertical bar" })
    .getByRole("radiogroup", { name: "Theme" });
  await expect
    .element(vertical.getByRole("radio", { name: "System" }))
    .toBeChecked();
  await vertical.getByRole("radio", { name: "Dark" }).click();
  await expect
    .element(vertical.getByRole("radio", { name: "Dark" }))
    .toBeChecked();
  await expect
    .element(vertical.getByRole("radio", { name: "System" }))
    .not.toBeChecked();
});

// https://github.com/ariakit/ariakit/issues/7537
test("follows only the clicked link when idle links carry an empty or false aria-current", async () => {
  const links = page.getByRole("article", {
    name: "Empty, false, and unknown current values",
  });
  const overview = links.getByRole("link", { name: "Overview" });
  const activity = links.getByRole("link", { name: "Activity" });
  const getBackground = (link: typeof overview) =>
    getComputedStyle(link.element()).backgroundColor;
  // Each slash sits right after the link before it, so both sit next to
  // Activity, and each also sits next to a link with an empty value.
  const firstSlash = overview.element().nextElementSibling;
  const secondSlash = activity.element().nextElementSibling;
  if (
    !(firstSlash instanceof HTMLElement) ||
    !(secondSlash instanceof HTMLElement)
  ) {
    throw new Error("Missing slash");
  }
  // Every link carries an empty or false value, so none is current: no link
  // paints a selected surface, and every slash shows.
  await expect.element(overview).toHaveAttribute("aria-current", "");
  await expect.element(activity).toHaveAttribute("aria-current", "false");
  const idle = getBackground(overview);
  expect(getBackground(activity)).toBe(idle);
  await expect.element(firstSlash).toHaveStyle("opacity: 1");
  await expect.element(secondSlash).toHaveStyle("opacity: 1");
  // The token on Activity counts as current. The pointer leaves the group, so
  // only the current link can still hide a slash.
  await activity.click();
  await expect.element(activity).toHaveAttribute("aria-current", "active");
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect.poll(() => getBackground(activity)).not.toBe(idle);
  await expect.poll(() => getBackground(overview)).toBe(idle);
  // A slash eases its opacity over 200ms. One that only the pointer hid would
  // still read 0 right after the pointer left.
  await new Promise((resolve) => setTimeout(resolve, 200));
  await expect.element(firstSlash).toHaveStyle("opacity: 0");
  await expect.element(secondSlash).toHaveStyle("opacity: 0");
});

// https://github.com/ariakit/ariakit/issues/7806
test("follows a native checkbox's checked state", async () => {
  const example = page.getByRole("article", {
    name: "Native checkbox selection",
  });
  const checkbox = example.getByRole("checkbox", { name: "Pin this item" });
  const getBackground = () =>
    getComputedStyle(checkbox.element()).backgroundColor;
  const idle = getBackground();
  checkbox.element().focus();
  await userEvent.keyboard("{Space}");
  await expect.element(checkbox).toBeChecked();
  await expect.poll(getBackground).not.toBe(idle);
  checkbox.element().focus();
  await userEvent.keyboard("{Space}");
  await expect.element(checkbox).not.toBeChecked();
  await expect.poll(getBackground).toBe(idle);
});

// https://github.com/ariakit/ariakit/pull/7536#discussion_r4023546236
test("keeps horizontal bar groups and their focus outline unclipped", async () => {
  const group = page.getByRole("radiogroup", { name: "Horizontal size" });
  const small = group.getByRole("radio", { name: "Small" });
  const large = group.getByRole("radio", { name: "Large" });
  await small.click();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(large).toHaveFocus();
  await expect.element(large).toHaveStyle("outline-style: solid");
  await expect.element(group).not.toHaveStyle("box-shadow: none");
  await expect.element(group).toHaveStyle("clip-path: none");
});

test("shows the bar only beside the checked row of a vertical group", async () => {
  const example = page.getByRole("article", { name: "Vertical bar" });
  const system = example.getByRole("radio", { name: "System" });
  const dark = example.getByRole("radio", { name: "Dark" });
  const systemBar = system.getByCss(".ui-bar");
  const darkBar = dark.getByCss(".ui-bar");
  example.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await expect.element(system).toBeChecked();
  await expect.element(systemBar).toBeVisible();
  await expect.element(darkBar).not.toBeVisible();
  await dark.click();
  await expect.element(dark).toBeChecked();
  await expect.element(darkBar).toBeVisible();
  await expect.element(systemBar).not.toBeVisible();
});

// A label that $show hides is visually hidden, not removed, so it still names
// the button. With display: none, the name would lose the label.
test("keeps a label that $show hides in the button name", async () => {
  const example = page.getByRole("article", {
    name: "Label shown from a container size",
  });
  const narrow = example.getByRole("group", { name: "Narrow container" });
  const wide = example.getByRole("group", { name: "Wide container" });
  await expect
    .element(narrow.getByRole("button", { name: "Inbox 12" }))
    .toBeVisible();
  await expect
    .element(wide.getByRole("button", { name: "Inbox 12" }))
    .toBeVisible();
  await expect
    .element(example.getByRole("button", { name: "Archive" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/pull/7863
test("keeps button slots accessible unless explicitly hidden", async () => {
  const button = page
    .getByRole("article", { name: "Decorative icon" })
    .getByRole("button", { name: /Add item/ });
  await expect.element(button).toHaveAccessibleName("Add item");
  await expect
    .element(button.getByText("+"))
    .toHaveAttribute("aria-hidden", "true");
  await expect
    .element(
      page
        .getByRole("article", { name: "Count badge" })
        .getByRole("button", { name: "Inbox 12" }),
    )
    .toHaveAccessibleName("Inbox 12");
  await expect
    .element(
      page
        .getByRole("article", { name: "Meaningful icon" })
        .getByRole("button", { name: "Starred Project" }),
    )
    .toHaveAccessibleName("Starred Project");
  await expect
    .element(
      page
        .getByRole("article", { name: "Meaningful icon" })
        .getByRole("img", { name: "Starred" }),
    )
    .toBeVisible();
});

test("renders a button as a native submit input", async () => {
  await expect
    .element(
      page
        .getByRole("article", { name: "Native submit input" })
        .getByRole("button", { name: "Submit form" }),
    )
    .toHaveAttribute("type", "submit");
});

// This gallery uses React 19 ref props, as declared by @ariakit/ui.
// https://github.com/ariakit/ariakit/pull/7489#discussion_r3995226174
test.skipIf(version.startsWith("18."))(
  "preserves the selected avatar color when its kind changes",
  async () => {
    const picture = page.getByRole("button", { name: "Change avatar color" });
    const image = picture.getByCss("img");
    await expect
      .element(image)
      .toHaveAttribute("src", expect.stringContaining("f59e0b"));
    await picture.click();
    await expect
      .element(image)
      .toHaveAttribute("src", expect.stringContaining("6366f1"));
    const round = page.getByRole("button", { name: "Round avatar" });
    await round.click();
    await expect.element(round).toHaveAttribute("aria-pressed", "false");
    await expect
      .element(image)
      .toHaveAttribute("src", expect.stringContaining("6366f1"));
    await round.click();
    await expect.element(round).toHaveAttribute("aria-pressed", "true");
    await expect
      .element(image)
      .toHaveAttribute("src", expect.stringContaining("6366f1"));
  },
);

test("renders a hidden rule before each button after the first", async () => {
  const example = page.getByRole("article", {
    name: "Separators from the separator prop",
  });
  const group = example.getByRole("group", { name: "Clipboard" });
  expect(
    group.getByRole("button", { name: "Cut" }).element().previousElementSibling,
  ).toBeNull();
  for (const name of ["Copy", "Paste"]) {
    const mark = group
      .getByRole("button", { name })
      .element().previousElementSibling;
    expect(mark).toHaveAttribute("aria-hidden", "true");
    expect(mark).not.toHaveRole("button");
  }
  await expect.element(group.getByRole("button")).toHaveLength(3);
});
