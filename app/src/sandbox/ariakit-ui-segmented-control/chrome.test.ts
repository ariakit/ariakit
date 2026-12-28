import { expect, test } from "vitest";
import { page, userEvent, commands } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { getBox, getCoveredWidth } from "#app/test-utils/browser/ariakit-ui.ts";

// A horizontal navigation reaches over the border of its root so that edge bars
// can cover it, but a segmented one stays inside the border, where its scroll
// box clips the shadow of its current segment.
test("keeps a bordered segmented navigation inside its border", async () => {
  const nav = page.getByRole("navigation", { name: "Bordered range" });
  // The carousel root around the scrolling navigation draws the border.
  const root = nav.element().parentElement;
  if (!root) throw new Error("Missing carousel root");
  await expect.element(root).toHaveStyle("border-top-width: 1px");
  await expect
    .poll(() => {
      const box = getBox(nav);
      const frame = root.getBoundingClientRect();
      return [box.y - frame.y, frame.height - box.height];
    })
    .toEqual([1, 2]);
});

// A press can't change a selected segment, so its surface stays the same. The
// press state isn't in the page captures.
test("keeps the surface of a selected segment while pressed", async () => {
  const segment = page
    .getByRole("radiogroup", { name: "Default" })
    .getByRole("radio", { name: "List" });
  const box = segment.element().getBoundingClientRect();
  const surface = () => {
    const label = segment.element().closest("label");
    if (!label) throw new Error("Missing segment label");
    const { backgroundImage, boxShadow, scale } = getComputedStyle(label);
    return [backgroundImage, boxShadow, scale].join();
  };
  await userEvent.pointer({
    coords: { x: box.x + box.width / 2, y: box.y + box.height / 2 },
  });
  const resting = surface();
  await userEvent.pointer("[MouseLeft>]");
  // The surface must not change, so no assertion can wait for it. A press would
  // start within the 100ms --active-duration of the control.
  await new Promise((resolve) => setTimeout(resolve, 100));
  expect(surface()).toBe(resting);
  await userEvent.pointer("[/MouseLeft]");
});

// The automatic gap follows the padding of the group, which would join these
// segments.
// https://github.com/ariakit/ariakit/pull/9232#discussion_r5079150363
test("keeps segments apart with an automatic gap and no surface", async () => {
  const group = page.getByRole("radiogroup", { name: "Automatic gap" });
  const getGap = () => {
    const boxes = ["List", "Grid"].map((name) => {
      const radio = group.getByRole("radio", { name }).element();
      const label = radio.closest("label");
      if (!label) throw new Error("Missing segment label");
      return label.getBoundingClientRect();
    });
    const [list, grid] = boxes;
    if (!list) return;
    if (!grid) return;
    return grid.left - list.right;
  };
  await expect.poll(getGap).toBe(4);
});

// The hover state isn't in the page captures.
for (const name of ["Default", "No surface", "Outlined"]) {
  test(`keeps the surface of a selected segment while hovered in the ${name.toLowerCase()} example`, async () => {
    const segment = page
      .getByRole("radiogroup", { name })
      .getByRole("radio", { name: "List" });
    const color = () => {
      const label = segment.element().closest("label");
      if (!label) throw new Error("Missing segment label");
      return getComputedStyle(label).backgroundColor;
    };
    const resting = color();
    await segment.hover();
    // The color must not change, so no assertion can wait for it. The surface
    // has no transition, so the hover state applies on the next frame.
    await flushFrames();
    expect(color()).toBe(resting);
  });
}

// Text directly in a card takes the color of the label. The hover state isn't
// in the page captures.
test("keeps the color of a disabled segment while hovered", async () => {
  const segment = page
    .getByRole("radiogroup", { name: "Stretched" })
    .getByRole("radio", { name: "Board" });
  const color = () => {
    const label = segment.element().closest("label");
    if (!label) throw new Error("Missing segment label");
    return getComputedStyle(label).color;
  };
  const resting = color();
  await segment.hover({ force: true });
  // The color must not change, so no assertion can wait for it. The color has
  // no transition, so the hover state applies on the next frame.
  await flushFrames();
  expect(color()).toBe(resting);
});

test("selects the next segmented tab with an arrow key and shows its panel", async () => {
  page.getByRole("tab", { name: "Overview" }).element().focus();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("tab", { name: "Activity" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "Activity" }))
    .toHaveTextContent("Recent changes");
});
// https://github.com/ariakit/ariakit/issues/8325
// https://github.com/ariakit/ariakit/issues/8326
// https://github.com/ariakit/ariakit/issues/8327
for (const { example, getGroup, getItem, previous, next } of [
  {
    example: "Narrow",
    getGroup: () => page.getByRole("radiogroup", { name: "Narrow" }),
    getItem: (group: Locator) => group.getByRole("radio", { name: "List" }),
    previous: "Scroll backward",
    next: "Scroll forward",
  },
  {
    example: "Narrow without a surface",
    getGroup: () =>
      page.getByRole("radiogroup", { name: "Narrow without a surface" }),
    getItem: (group: Locator) => group.getByRole("radio", { name: "List" }),
    previous: "Scroll backward",
    next: "Scroll forward",
  },
  {
    example: "Narrow tabs",
    getGroup: () => page.getByRole("tablist", { name: "Narrow period" }),
    getItem: (group: Locator) => group.getByRole("tab", { name: "Day" }),
    previous: "Previous tabs",
    next: "Next tabs",
  },
  {
    example: "Narrow buttons",
    getGroup: () => page.getByRole("group", { name: "Narrow pages" }),
    getItem: (group: Locator) => group.getByRole("link", { name: "Day" }),
    previous: "Scroll backward",
    next: "Scroll forward",
  },
  {
    example: "Narrow navigation",
    getGroup: () => page.getByRole("navigation", { name: "Narrow range" }),
    getItem: (group: Locator) => group.getByRole("link", { name: "Day" }),
    previous: "Scroll backward",
    next: "Scroll forward",
  },
]) {
  test(`scrolls the ${example.toLowerCase()} example with a button and keeps focus`, async () => {
    // Reduced motion makes a button scroll at once.
    await commands.emulateMedia({ reducedMotion: "reduce" });
    const box = page.getByRole("article", { name: example });
    const group = getGroup();
    const item = getItem(group);
    const previousButton = box.getByRole("button", {
      name: previous,
      includeHidden: true,
    });
    item.element().focus();
    await expect.element(previousButton).not.toBeVisible();
    await box.getByRole("button", { name: next }).click();
    await expect.poll(() => group.element().scrollLeft).toBeGreaterThan(0);
    await expect.element(item).toHaveFocus();
    await expect.element(previousButton).toBeVisible();
  });
}

// https://github.com/ariakit/ariakit/issues/8325
test("scrolls a focused segmented tab clear of the fades and the buttons", async () => {
  const box = page.getByRole("article", { name: "Narrow tabs" });
  const list = page.getByRole("tablist", { name: "Narrow period" });
  const buttons = [
    box.getByRole("button", { name: "Previous tabs", includeHidden: true }),
    box.getByRole("button", { name: "Next tabs", includeHidden: true }),
  ];
  list.getByRole("tab", { name: "Day" }).element().focus();
  for (const name of ["Week", "Month", "Quarter", "Year", "Day"]) {
    await userEvent.keyboard(name === "Day" ? "{Home}" : "{ArrowRight}");
    const tab = list.getByRole("tab", { name });
    await expect.element(tab).toHaveFocus();
    await expect
      .poll(() => getCoveredWidth({ viewport: list, item: tab, buttons }))
      .toBe(0);
  }
});

// A press focuses a tab before its click, so a scroll on focus would move the
// tab away from the pointer.
// https://github.com/ariakit/ariakit/issues/8325
test("selects a segmented tab that a click finds under a fade", async () => {
  const list = page.getByRole("tablist", { name: "Narrow period" });
  list.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  // A point in the end fade, just past the part of the list that it leaves
  // clear.
  const node = list.element();
  const rect = node.getBoundingClientRect();
  const padding = Number.parseFloat(
    getComputedStyle(node).scrollPaddingInlineEnd,
  );
  const x = rect.right - padding + 4;
  const y = rect.top + rect.height / 2;
  const name = document
    .elementFromPoint(x, y)
    ?.closest('[role="tab"]')?.textContent;
  if (!name) throw new Error("No tab lies under the fade");
  await userEvent.pointer({
    coords: { x, y },
    keys: "[MouseLeft]",
  });
  await expect
    .element(list.getByRole("tab", { name }))
    .toHaveAttribute("aria-selected", "true");
});

// The root of a row paints its surface and holds its buttons, so it hides with
// the element that scrolls.
test("hides the surface and the buttons of a hidden row", async () => {
  const box = page.getByRole("article", { name: "Hidden" });
  const options = { includeHidden: true };
  const rows = [
    box.getByRole("radiogroup", { name: "Hidden view", ...options }),
    box.getByRole("tablist", { name: "Hidden period", ...options }),
    box.getByRole("tablist", { name: "Hidden sections", ...options }),
    box.getByRole("group", { name: "Hidden pages", ...options }),
    box.getByRole("navigation", { name: "Hidden range", ...options }),
  ];
  const buttons = box.getByRole("button", {
    name: /^(Scroll backward|Scroll forward|Previous tabs|Next tabs)$/,
    includeHidden: true,
  });
  await expect.element(buttons).toHaveLength(10);
  for (const row of rows) {
    await expect.element(row.element().parentElement).toBeVisible();
  }
  await box.getByRole("button", { name: "Hide the rows" }).click();
  for (const row of rows) {
    await expect.element(row.element().parentElement).not.toBeVisible();
  }
  for (const button of buttons.all()) {
    await expect.element(button).not.toBeVisible();
  }
});

test("renders the tabs of the tabs prop in a segmented list", async () => {
  const list = page.getByRole("tablist", { name: "Source" });
  await expect
    .element(list.getByRole("tab", { name: "Code" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(list.getByRole("tab", { name: "Preview" }))
    .toBeInTheDocument();
});

test("renders plain links in a segmented button group", async () => {
  const group = page.getByRole("group", { name: "Pages" });
  await expect
    .element(group.getByRole("link", { name: "First" }))
    .toHaveAttribute("aria-current", "page");
});

// https://github.com/ariakit/ariakit/issues/8325
// https://github.com/ariakit/ariakit/issues/8326
// https://github.com/ariakit/ariakit/issues/8327
test("renders the scroll buttons outside the elements with the group roles", async () => {
  const groups = [
    {
      group: page.getByRole("radiogroup", { name: "Narrow" }),
      labels: ["Scroll backward", "Scroll forward"],
    },
    {
      group: page.getByRole("tablist", { name: "Narrow period" }),
      labels: ["Previous tabs", "Next tabs"],
    },
    {
      group: page.getByRole("group", { name: "Narrow pages" }),
      labels: ["Scroll backward", "Scroll forward"],
    },
    {
      group: page.getByRole("navigation", { name: "Narrow range" }),
      labels: ["Scroll backward", "Scroll forward"],
    },
  ];
  for (const { group, labels } of groups) {
    const root = group.element().parentElement;
    if (!root) throw new Error("Missing carousel root");
    for (const label of labels) {
      await expect
        .element(
          page
            .elementLocator(root)
            .getByRole("button", { name: label, includeHidden: true }),
        )
        .toBeInTheDocument();
      await expect
        .element(
          group.getByRole("button", { name: label, includeHidden: true }),
        )
        .not.toBeInTheDocument();
    }
  }
});
