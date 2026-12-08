import type { Locator } from "@playwright/test";
import { hoverOver, inkAlpha, tabInto } from "#app/test-utils/ariakit-ui.ts";
import { withFramework } from "#app/test-utils/preview.ts";

/** Reads the OKLCH chroma of the computed background color of an element. */
function getFillChroma(element: Locator) {
  return element.evaluate((node) => {
    const color = getComputedStyle(node).backgroundColor;
    const chroma = /^oklch\(\S+\s+([\d.e-]+)/.exec(color)?.[1];
    if (chroma == null) {
      throw new Error(`Expected an oklch() background, got ${color}`);
    }
    return Number(chroma);
  });
}

/** Reads the alpha of the 1px ring that a frame draws as a box shadow. */
function getRingAlpha(element: Locator) {
  return element.evaluate((node) => {
    const shadow = getComputedStyle(node).boxShadow;
    const ring = /oklch\([^/)]*(?:\/\s*([\d.e-]+))?\) 0px 0px 0px 1px/;
    const match = ring.exec(shadow);
    if (match == null) {
      throw new Error(`Expected a 1px oklch() ring, got ${shadow}`);
    }
    return Number(match[1] ?? 1);
  });
}

withFramework(import.meta.dirname, async ({ query, test }) => {
  test("shows the pointer on enabled buttons only", async ({ q }) => {
    const command = query(q.article("Default")).button("Cancel");
    await test.expect(command).toHaveCSS("cursor", "pointer");
    const submit = query(q.article("Native submit input")).button(
      "Submit form",
    );
    await test.expect(submit).toHaveCSS("cursor", "pointer");
    const disabled = query(q.article("Disabled")).button("Delete 3");
    await test.expect(disabled).toHaveCSS("cursor", "not-allowed");
  });

  test("lets a plain cursor utility replace the pointer", async ({ q }) => {
    const button = query(q.article("Custom cursor")).button("Keep the arrow");
    await test.expect(button).toHaveCSS("cursor", "default");
  });

  // The edge of an avatar border shows only with a higher contrast setting, so
  // a disabled control keeps it hidden. The 5% edge of a disabled control would
  // be below the threshold of the page capture.
  // https://github.com/ariakit/ariakit/pull/8715#discussion_r4835419967
  test("keeps the adaptive edge of an avatar hidden in a disabled control", async ({
    q,
  }) => {
    const example = query(q.article("Disabled avatars"));
    // The tinted and the full color avatar, which both draw an adaptive edge.
    for (const initials of ["J", "R"]) {
      const alpha = await getRingAlpha(example.text(initials));
      test.expect(alpha, initials).toBe(0);
    }
  });

  // An avatar with $contrast doesn't take the tint, also with an explicit 15%
  // mix, so a disabled control fades it like a full color. The contrast applies
  // again after the fade and keeps the lightness, and the chroma that the fade
  // removes is below the threshold of the page capture.
  // https://github.com/ariakit/ariakit/pull/8715#discussion_r4834436621
  test("fades a $contrast avatar with an explicit mix in a disabled control", async ({
    q,
  }) => {
    const example = query(q.article("Disabled avatars"));
    const tint = await getFillChroma(example.text("J"));
    const contrast = await getFillChroma(example.text("C"));
    // The tint keeps its fill, and the fade removes most of the chroma.
    test.expect(contrast).toBeLessThan(tint / 2);
  });

  // The ink inherits into the slots, so the icon dims with the label and both
  // come back to full strength under the pointer.
  test("dims the slots with the label and restores them on hover", async ({
    q,
  }) => {
    const example = query(q.article("Dimmed button"));
    const button = example.button("Share 9");
    const label = example.text("Share");
    const icon = button.locator("svg");
    // The badge wraps its text in a label; the innermost span is the text.
    const badge = button.locator("span", { hasText: /^9$/ }).last();
    const labelAlpha = await inkAlpha(label);
    test.expect(labelAlpha).toBeLessThan(1);
    test.expect(await inkAlpha(icon)).toBe(labelAlpha);
    // The badge paints its own color, so it stops at its own readable floor.
    const badgeAlpha = await inkAlpha(badge);
    test.expect(badgeAlpha).toBeGreaterThan(labelAlpha);
    test.expect(badgeAlpha).toBeLessThan(1);
    await hoverOver(button);
    await test.expect.poll(() => inkAlpha(label)).toBe(1);
    await test.expect.poll(() => inkAlpha(icon)).toBe(1);

    const dim = example.button("Stay dim");
    await hoverOver(dim);
    await test.expect.poll(() => inkAlpha(dim.locator("svg"))).toBe(labelAlpha);
    test.expect(await inkAlpha(example.text("Stay dim"))).toBe(labelAlpha);
  });

  test("keeps a focusable disabled button in the tab order", async ({
    page,
    q,
  }) => {
    const focusable = query(q.article("Focusable disabled"));
    const button = focusable.button("Export");
    await test.expect(button).toHaveAttribute("aria-disabled", "true");
    await test.expect(button).not.toHaveAttribute("disabled");
    await tabInto(page, q.article("Focusable disabled"));
    await test.expect(button).toBeFocused();

    // A natively disabled button is not a stop, so Tab passes it by.
    const native = query(q.article("Disabled bevel"));
    await tabInto(page, q.article("Disabled bevel"));
    await test.expect(native.button("Archive")).not.toBeFocused();
    await test.expect(page.locator("main :focus")).toHaveCount(1);
  });

  test("checks the clicked radio of a button radio group", async ({ q }) => {
    const segmented = query(
      query(q.article("Segmented control")).radiogroup("View"),
    );
    await test.expect(segmented.radio("List")).toBeChecked();
    await segmented.radio("Grid").click();
    await test.expect(segmented.radio("Grid")).toBeChecked();
    await test.expect(segmented.radio("List")).not.toBeChecked();

    const vertical = query(
      query(q.article("Vertical bar")).radiogroup("Theme"),
    );
    await test.expect(vertical.radio("System")).toBeChecked();
    await vertical.radio("Dark").click();
    await test.expect(vertical.radio("Dark")).toBeChecked();
    await test.expect(vertical.radio("System")).not.toBeChecked();
  });

  // https://github.com/ariakit/ariakit/issues/7537
  test("follows only the clicked link when idle links carry an empty or false aria-current", async ({
    q,
    page,
  }) => {
    const example = q.article("Empty, false, and unknown current values");
    const links = query(example);
    const overview = links.link("Overview");
    const activity = links.link("Activity");
    const getBackground = (link: typeof overview) =>
      link.evaluate((node) => getComputedStyle(node).backgroundColor);
    // Each slash sits right after the link before it, so both sit next to
    // Activity, and each also sits next to a link with an empty value.
    const firstSlash = overview.locator("xpath=following-sibling::*[1]");
    const secondSlash = activity.locator("xpath=following-sibling::*[1]");
    // Every link carries an empty or false value, so none is current: no link
    // paints a selected surface, and every slash shows.
    await test.expect(overview).toHaveAttribute("aria-current", "");
    await test.expect(activity).toHaveAttribute("aria-current", "false");
    const idle = await getBackground(overview);
    test.expect(await getBackground(activity)).toBe(idle);
    await test.expect(firstSlash).toHaveCSS("opacity", "1");
    await test.expect(secondSlash).toHaveCSS("opacity", "1");
    // The token on Activity counts as current. The pointer leaves the group, so
    // only the current link can still hide a slash.
    await activity.click();
    await test.expect(activity).toHaveAttribute("aria-current", "active");
    await page.mouse.move(0, 0);
    await test.expect.poll(() => getBackground(activity)).not.toBe(idle);
    await test.expect.poll(() => getBackground(overview)).toBe(idle);
    // A slash eases its opacity over 200ms. One that only the pointer hid would
    // still read 0 right after the pointer left.
    await page.waitForTimeout(200);
    await test.expect(firstSlash).toHaveCSS("opacity", "0");
    await test.expect(secondSlash).toHaveCSS("opacity", "0");
  });

  // https://github.com/ariakit/ariakit/issues/7806
  test("follows a native checkbox's checked state", async ({ q }) => {
    const example = q.article("Native checkbox selection");
    const checkbox = query(example).checkbox("Pin this item");
    const getBackground = () =>
      checkbox.evaluate((node) => getComputedStyle(node).backgroundColor);
    const idle = await getBackground();
    await checkbox.press("Space");
    await test.expect(checkbox).toBeChecked();
    await test.expect.poll(getBackground).not.toBe(idle);
    await checkbox.press("Space");
    await test.expect(checkbox).not.toBeChecked();
    await test.expect.poll(getBackground).toBe(idle);
  });

  // https://github.com/ariakit/ariakit/pull/7536#discussion_r4023546236
  test("keeps horizontal bar groups and their focus outline unclipped", async ({
    q,
    page,
  }) => {
    const group = q.radiogroup("Horizontal size");
    const small = query(group).radio("Small");
    const large = query(group).radio("Large");
    await small.click();
    await page.keyboard.press("ArrowRight");
    await test.expect(large).toBeFocused();
    await test.expect(large).toHaveCSS("outline-style", "solid");
    await test.expect(group).not.toHaveCSS("box-shadow", "none");
    await test.expect(group).toHaveCSS("clip-path", "none");
  });

  test("shows the bar only beside the checked row of a vertical group", async ({
    q,
  }) => {
    const example = q.article("Vertical bar");
    const system = query(example).radio("System");
    const dark = query(example).radio("Dark");
    const systemBar = system.locator(".ui-bar");
    const darkBar = dark.locator(".ui-bar");
    await example.scrollIntoViewIfNeeded();
    await test.expect(system).toBeChecked();
    await test.expect(systemBar).toBeVisible();
    await test.expect(darkBar).toBeHidden();
    await dark.click();
    await test.expect(dark).toBeChecked();
    await test.expect(darkBar).toBeVisible();
    await test.expect(systemBar).toBeHidden();
  });

  // A label that $show hides is visually hidden, not removed, so it still names
  // the button. With display: none, the name would lose the label.
  test("keeps a label that $show hides in the button name", async ({ q }) => {
    const example = query(q.article("Label shown from a container size"));
    const narrow = query(example.group("Narrow container"));
    const wide = query(example.group("Wide container"));
    await test.expect(narrow.button("Inbox 12")).toBeVisible();
    await test.expect(wide.button("Inbox 12")).toBeVisible();
    await test.expect(example.button("Archive")).toBeVisible();
  });
});
