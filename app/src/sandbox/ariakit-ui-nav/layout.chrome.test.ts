import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { examples, setChecked } from "#app/test-utils/browser.ts";
import { getBox, getCoveredWidth } from "#app/test-utils/browser/ariakit-ui.ts";

// https://github.com/ariakit/ariakit/pull/7536#discussion_r4023270769
test("keeps a custom ordered list in one scrolling row", async () => {
  await setChecked(
    page.getByRole("checkbox", { name: "Ordered navigation list" }),
    true,
  );
  const nav = page.getByRole("navigation", { name: "Project pages" });
  await expect.element(nav.getByCss("ol")).toHaveStyle("display: contents");
  for (const link of nav.getByRole("link").all()) {
    await expect.element(link).toHaveStyle("flex-shrink: 0");
    await expect.element(link).toHaveStyle("white-space: nowrap");
  }
  await expect
    .poll(() => nav.element().scrollWidth > nav.element().clientWidth)
    .toBe(true);
});

// https://github.com/ariakit/ariakit/pull/7536#discussion_r4023270759
for (const rtl of [false, true]) {
  test(`spaces horizontal groups while their rows stay vertical${rtl ? " in RTL" : ""}`, async () => {
    if (rtl) {
      await setChecked(
        page.getByRole("checkbox", { name: "Right to left" }),
        true,
      );
    }
    const nav = page.getByRole("navigation", { name: "Project groups" });
    const groups = nav.getByRole("group");
    for (const [option, gap] of [
      ["8", 32],
      ["4", 16],
    ] as const) {
      await page
        .getByRole("combobox", { name: "Group spacing" })
        .selectOptions(option);
      await expect
        .poll(() => {
          const first = getBox(groups.first());
          const second = getBox(groups.last());
          return rtl
            ? first.x - second.x - second.width
            : second.x - first.x - first.width;
        })
        .toBeCloseTo(gap, 0);
    }
    for (const names of [
      ["Project overview", "Project activity"],
      ["People", "Teams"],
    ]) {
      const [firstName, secondName] = names;
      const first = getBox(nav.getByRole("link", { name: firstName }));
      const second = getBox(nav.getByRole("link", { name: secondName }));
      expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
      expect(second.x).toBeCloseTo(first.x, 0);
    }
  });
}

// https://github.com/ariakit/ariakit/issues/7574
// https://github.com/ariakit/ariakit/issues/7579
// The default slot size 5 is in the "page @visual" capture of every engine.
for (const [slotSize, size] of [
  ["text", 16],
  ["8", 32],
] as const) {
  test(`sizes badges and avatars like the icons and lines up their labels at slot size ${slotSize}`, async () => {
    const nav = page.getByRole("navigation", {
      name: "Badges and avatars",
    });
    const inbox = nav.getByRole("button", { name: /^Inbox/ });
    const design = nav.getByRole("button", { name: /^Design/ });
    const drafts = nav.getByRole("link", { name: /^Drafts/ });
    const profile = nav.getByRole("link", { name: /^Profile/ });
    const notifications = nav.getByRole("link", { name: /Notifications/ });
    const anaLima = nav.getByRole("link", { name: /Ana Lima/ });
    const slot = (row: Locator, text: string) =>
      row.getByCss(".ui-slot-frame-slot").filter({ hasText: text });
    await page
      .getByRole("combobox", { name: "Slot size" })
      .selectOptions(slotSize);
    nav.element().scrollIntoView({ block: "nearest", inline: "nearest" });
    // The text size is 16px at the sandbox's font, and $slotSize={5} and
    // $slotSize={8} are five and eight spacing steps, 20px and 32px. A badge
    // or an avatar takes that size like an icon, before or after the label, in
    // a section row and a link row alike. Without $slotSize, a badge or an
    // avatar after the label takes the line height instead, like a button
    // badge.
    const lineHeight = Number.parseFloat(
      getComputedStyle(drafts.element()).lineHeight,
    );
    const trailingSize = slotSize === "text" ? lineHeight : size;
    const squares = [
      [inbox.getByCss(":scope > .ui-disclosure-button-slot").first(), size],
      [drafts.getByCss(".ui-slot-frame-slot").first(), size],
      [slot(notifications, "9"), size],
      [slot(anaLima, "AL"), size],
      [slot(drafts, "3"), trailingSize],
      [slot(profile, "JD"), trailingSize],
      [slot(design, "MK"), trailingSize],
    ] as const;
    for (const [square, squareSize] of squares) {
      await expect
        .poll(() => {
          const box = getBox(square);
          return [box.width, box.height];
        })
        .toEqual([
          expect.closeTo(squareSize, 0),
          expect.closeTo(squareSize, 0),
        ]);
    }
    // Two digits can be wider than the slot, so that badge keeps only the
    // slot's height.
    const twoDigits = getBox(slot(inbox, "12"));
    expect(twoDigits.height).toBeCloseTo(trailingSize, 0);
    // Every label starts on the column of an icon row's label, whether an icon,
    // a one-digit badge or an avatar leads it.
    const column = getBox(drafts.getByText("Drafts")).x;
    const labels = [
      inbox.getByText("Inbox"),
      design.getByText("Design"),
      profile.getByText("Profile"),
      notifications.getByText("Notifications"),
      anaLima.getByText("Ana Lima"),
    ];
    for (const label of labels) {
      expect(getBox(label).x).toBeCloseTo(column, 0);
    }
    // The label fills the row, so a trailing badge or avatar sits at the row
    // end, inset like a leading slot of its size: the block padding plus half
    // the line height the slot leaves. A slot taller than the line reaches into
    // the start padding, while a trailing slot keeps the block padding as its
    // end inset.
    const row = getBox(drafts);
    const rowIcon = getBox(drafts.getByCss(".ui-slot-frame-slot").first());
    const rowPadding = parseFloat(
      getComputedStyle(drafts.element()).paddingTop,
    );
    expect(rowIcon.x - row.x).toBeCloseTo(
      rowPadding + (lineHeight - size) / 2,
      0,
    );
    for (const [link, text, trailingSlotSize] of [
      [drafts, "3", trailingSize],
      [profile, "JD", trailingSize],
    ] as const) {
      const linkBox = getBox(link);
      const trailing = getBox(slot(link, text));
      const expectedInset =
        rowPadding + Math.max(0, (lineHeight - trailingSlotSize) / 2);
      expect(
        linkBox.x + linkBox.width - trailing.x - trailing.width,
      ).toBeCloseTo(expectedInset, 0);
    }
    // A section badge joins the chevron at the row end instead of following the
    // label.
    const inboxIcon = getBox(inbox.getByCss(".ui-slot-frame-slot").first());
    const inboxLabel = getBox(inbox.getByText("Inbox"));
    const inboxBadge = getBox(slot(inbox, "12"));
    const chevron = getBox(inbox.getByCss(".ui-slot-frame-slot").last());
    const rowGap = inboxLabel.x - inboxIcon.x - inboxIcon.width;
    const badgeToChevron = chevron.x - inboxBadge.x - inboxBadge.width;
    expect(badgeToChevron).toBeGreaterThanOrEqual(0);
    expect(badgeToChevron).toBeLessThanOrEqual(rowGap + 1);
  });
}

for (const dir of ["ltr", "rtl"] as const) {
  const name = `End bar across sections (${dir})`;
  test(
    `keeps section rows and an end bar on the nav's end edge in ${dir}`,
    examples(name),
    async () => {
      const nav = page.getByRole("navigation", { name });
      const bar = nav.getByCss(".ui-bar:visible");
      const overview = nav.getByRole("link", { name: "Overview" });
      const styling = nav.getByRole("button", { name: "Styling" });
      const themes = nav.getByRole("link", { name: "Themes" });
      const tokens = nav.getByRole("link", { name: "Tokens" });
      const components = nav.getByRole("button", { name: "Components" });
      const buttonLink = nav.getByRole("link", { name: "Button" });
      const padded = nav.getByRole("button", { name: "Padded" });
      const alpha = nav.getByRole("link", { name: "Alpha" });
      // The start and end edges of a box in the nav's direction. The bar's
      // start edge is the one that faces the row it follows.
      const start = (locator: Locator) => {
        const box = getBox(locator);
        return dir === "rtl" ? box.x + box.width : box.x;
      };
      const end = (locator: Locator) => {
        const box = getBox(locator);
        return dir === "rtl" ? box.x : box.x + box.width;
      };
      nav.element().scrollIntoView({ block: "nearest", inline: "nearest" });
      // A row in a section ends where its button and a top-level link end, with
      // a guide and without one.
      await expect.poll(() => end(styling) - end(overview)).toBeCloseTo(0, 0);
      for (const row of [themes, buttonLink]) {
        await expect.poll(() => end(row) - end(overview)).toBeCloseTo(0, 0);
      }
      // The bar starts on the end edge of the current row, so it keeps one line
      // as the current row moves from the top level into the sections.
      await overview.click();
      await expect.poll(() => start(bar) - end(overview)).toBeCloseTo(0, 0);
      const line = start(bar);
      for (const row of [themes, buttonLink]) {
        await row.click();
        await expect.poll(() => start(bar)).toBeCloseTo(line, 0);
        // Boxes ignore clipping, so check that the section doesn't hide the bar
        // outside its rows.
        await expect.element(bar).toBeInViewport({ ratio: 1 });
      }
      // A body the caller pads insets its rows' end edge, and the bar with it,
      // by that padding: $p={3} is three spacing steps, 12px at the sandbox's
      // 16px font. The start edge keeps the label indent, so it stays where the
      // rows of the unpadded section without a guide start.
      const inset = dir === "rtl" ? -12 : 12;
      await alpha.click();
      await expect.poll(() => end(padded) - end(alpha)).toBeCloseTo(inset, 0);
      await expect.poll(() => line - start(bar)).toBeCloseTo(inset, 0);
      await expect
        .poll(() => start(alpha) - start(buttonLink))
        .toBeCloseTo(0, 0);
      // Rows keep their button's radius, in the padded body too, where the body
      // padding is more than half the body radius.
      // https://github.com/ariakit/ariakit/issues/8629
      for (const [row, header] of [
        [themes, styling],
        [alpha, padded],
      ] as const) {
        const radius = getComputedStyle(header.element()).borderRadius;
        await expect
          .poll(() =>
            getComputedStyle(row.element()).getPropertyValue("border-radius"),
          )
          .toBe(radius);
      }
      // One nav gap under a button, between its rows and after its last one.
      // The padded body keeps that gap and pads its rows inside it.
      const gap = Number.parseFloat(getComputedStyle(nav.element()).rowGap);
      const below = (upper: Locator, lower: Locator) => {
        const top = getBox(upper);
        const bottom = getBox(lower);
        return bottom.y - top.y - top.height;
      };
      expect(below(styling, themes)).toBeCloseTo(gap, 0);
      expect(below(themes, tokens)).toBeCloseTo(gap, 0);
      expect(below(tokens, components)).toBeCloseTo(gap, 0);
      expect(below(padded, alpha)).toBeCloseTo(gap + 12, 0);
      // The guide runs along the section's rows: it starts one nav gap under
      // the button, where the first row starts, and ends with the last row, one
      // nav gap before the next button. It is a pseudo-element of the content
      // the button controls, so its edges come from its computed insets there.
      const contentId = styling.element().getAttribute("aria-controls");
      const content = nav.getByCss(`[id="${contentId}"]`);
      const node = content.element();
      const style = getComputedStyle(node, "::before");
      const box = node.getBoundingClientRect();
      const guide = {
        top: box.top + Number.parseFloat(style.top),
        bottom: box.bottom - Number.parseFloat(style.bottom),
      };
      const stylingBox = getBox(styling);
      const tokensBox = getBox(tokens);
      const componentsBox = getBox(components);
      expect(guide.top - stylingBox.y - stylingBox.height).toBeCloseTo(gap, 0);
      expect(guide.bottom - tokensBox.y - tokensBox.height).toBeCloseTo(0, 0);
      expect(componentsBox.y - guide.bottom).toBeCloseTo(gap, 0);
      // A section row ends on the edge where its content clips, so it draws its
      // keyboard focus ring inside its box, where the clip cannot cut it. A
      // top-level link keeps the ring outside its box.
      components.element().focus();
      await userEvent.tab();
      await expect.element(buttonLink).toHaveFocus();
      await expect.element(buttonLink).toHaveStyle("outline-width: 2px");
      await expect.element(buttonLink).toHaveStyle("outline-offset: -2px");
      await expect.element(overview).toHaveStyle("outline-offset: 1px");
      // A padded body still leaves its rows on the content's start edge, so its
      // rows keep the inset too.
      await expect.element(alpha).toHaveStyle("outline-offset: -2px");
    },
  );
}

for (const dir of ["ltr", "rtl"]) {
  // https://github.com/ariakit/ariakit/issues/7590
  test(`keeps a section's links on its own label column behind an icon wider than the line in ${dir}`, async () => {
    const nav = page.getByRole("navigation", {
      name: `Wide icons (${dir})`,
    });
    // Where the label text of a row starts. A link given plain text has no
    // label element, so the text itself is measured. The right edge is negated
    // in RTL, so a larger value sits further from the start edge in both
    // directions.
    const getLabelStart = (row: Locator, label: string) => {
      const node = row.element();
      const { ownerDocument } = node;
      const walker = ownerDocument.createTreeWalker(node, NodeFilter.SHOW_TEXT);
      for (
        let textNode = walker.nextNode();
        textNode;
        textNode = walker.nextNode()
      ) {
        if (textNode.textContent?.trim() !== label) continue;
        const range = ownerDocument.createRange();
        range.selectNodeContents(textNode);
        const rect = range.getBoundingClientRect();
        return dir === "rtl" ? -rect.right : rect.left;
      }
      throw new Error(`No text in the row reads ${label}`);
    };
    nav.element().scrollIntoView({ block: "nearest", inline: "nearest" });
    const projects = nav.getByRole("button", { name: "Projects" });
    await projects.click();
    await expect.element(projects).toHaveAttribute("aria-expanded", "true");
    const sections = [
      [
        projects,
        "Projects",
        nav.getByRole("link", { name: "All projects" }),
        "All projects",
      ],
      // A section without an icon leads its label with the start chevron.
      [
        nav.getByRole("button", { name: "Archive" }),
        "Archive",
        nav.getByRole("link", { name: "2025" }),
        "2025",
      ],
      [
        nav.getByRole("button", { name: "Older" }),
        "Older",
        nav.getByRole("link", { name: "2024" }),
        "2024",
      ],
    ] as const;
    for (const [button, buttonLabel, link, linkLabel] of sections) {
      await expect
        .poll(() => {
          const buttonStart = getLabelStart(button, buttonLabel);
          const linkStart = getLabelStart(link, linkLabel);
          return linkStart - buttonStart;
        })
        .toBeCloseTo(0, 0);
    }
    // The chevron is narrower than the line, so the label after it keeps the
    // chevron's column rather than the wide icon's, and its links follow it.
    const iconColumn = getLabelStart(projects, "Projects");
    const chevronColumn = getLabelStart(
      nav.getByRole("button", { name: "Archive" }),
      "Archive",
    );
    expect(chevronColumn).toBeLessThan(iconColumn - 1);
  });
}

test("places a nonanimated bar at the frame edge or an explicit distance", async () => {
  const nav = page.getByRole("navigation", { name: "Project pages" });
  const link = nav.getByRole("link", { name: "Overview" });
  const bar = nav.getByCss(".ui-bar:visible");
  nav.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await expect.element(bar).toBeVisible();
  const radius = getComputedStyle(link.element()).borderRadius;
  await expect
    .poll(() => {
      const box = getBox(bar);
      const bounds = getBox(nav);
      return box.y + box.height - bounds.y - bounds.height;
    })
    .toBeCloseTo(0, 0);
  await expect.element(bar).toHaveStyle("transition-duration: 0s");
  await page
    .getByRole("combobox", { name: "Bar distance" })
    .selectOptions("6px");
  await expect
    .poll(() => getBox(bar).y - (getBox(link).y + getBox(link).height))
    .toBeCloseTo(6, 0);
  await page.getByRole("combobox", { name: "Bar side" }).selectOptions("start");
  await expect
    .poll(() => {
      const box = getBox(bar);
      return getBox(link).y - box.y - box.height;
    })
    .toBeCloseTo(6, 0);
  await page
    .getByRole("combobox", { name: "Bar distance" })
    .selectOptions("edge");
  await expect.poll(() => getBox(bar).y - getBox(nav).y).toBeCloseTo(0, 0);
  await expect
    .poll(() =>
      getComputedStyle(link.element()).getPropertyValue("border-radius"),
    )
    .toBe(radius);
  // The navigation scrolls, so it clips a bar past its padding. Without
  // padding, an edge bar overlaps the link's edge and stays in view.
  await setChecked(
    page.getByRole("checkbox", { name: "Add frame padding" }),
    false,
  );
  await expect.element(nav).toHaveStyle("padding: 0px");
  for (const side of ["start", "end"]) {
    await page.getByRole("combobox", { name: "Bar side" }).selectOptions(side);
    await expect
      .poll(() => {
        const box = getBox(bar);
        const item = getBox(link);
        return side === "start"
          ? box.y - item.y
          : item.y + item.height - box.y - box.height;
      })
      .toBeCloseTo(0, 0);
    await expect.element(bar).toBeInViewport({ ratio: 1 });
  }
  const standalone = page.getByRole("navigation", { name: "Single link" });
  await expect.element(standalone.getByCss(".ui-bar:visible")).toBeVisible();
  await expect
    .element(standalone.getByRole("link", { name: "Home" }))
    .toHaveAttribute("aria-current", "location");
});

test("centers a bar in the frame padding below or above a link", async () => {
  const nav = page.getByRole("navigation", { name: "Project pages" });
  const link = nav.getByRole("link", { name: "Overview" });
  const bar = nav.getByCss(".ui-bar:visible");
  nav.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await page
    .getByRole("combobox", { name: "Bar distance" })
    .selectOptions("halfway");
  for (const side of ["end", "start"]) {
    await page.getByRole("combobox", { name: "Bar side" }).selectOptions(side);
    await expect
      .poll(() => {
        const box = getBox(bar);
        const item = getBox(link);
        const bounds = getBox(nav);
        const border = Number.parseFloat(
          getComputedStyle(nav.element()).borderTopWidth,
        );
        const toItem =
          side === "start"
            ? item.y - box.y - box.height
            : box.y - item.y - item.height;
        const toFrame =
          side === "start"
            ? box.y - bounds.y - border
            : bounds.y + bounds.height - border - box.y - box.height;
        return [Math.round(toItem), Math.round(toItem - toFrame)];
      })
      .toEqual([5, 0]);
  }
});

test("covers the border of the navigation with an edge bar but keeps a halfway bar inside it", async () => {
  await page
    .getByRole("combobox", { name: "Border type" })
    .selectOptions("border");
  const nav = page.getByRole("navigation", { name: "Project pages" });
  // The carousel root around the scrolling navigation draws the border.
  const root = nav.element().parentElement;
  if (!root) throw new Error("Missing carousel root");
  const link = nav.getByRole("link", { name: "Overview" });
  const bar = nav.getByCss(".ui-bar:visible");
  nav.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await expect.element(root).toHaveStyle("border-top-width: 1px");
  // The scrolling navigation reaches over the border above and below, so it
  // doesn't clip a bar there. Overflow above it can't scroll, so only its box
  // shows the top side.
  await expect
    .poll(() => {
      const box = getBox(nav);
      const frame = root.getBoundingClientRect();
      return [box.y - frame.y, box.height - frame.height];
    })
    .toEqual([0, 0]);
  for (const side of ["end", "start"]) {
    await page.getByRole("combobox", { name: "Bar side" }).selectOptions(side);
    await expect
      .poll(() => {
        const box = getBox(bar);
        const frame = root.getBoundingClientRect();
        return side === "start"
          ? box.y - frame.y
          : frame.y + frame.height - box.y - box.height;
      })
      .toBeCloseTo(0, 0);
    // The navigation reaches over the border, so the bar doesn't scroll it.
    await expect
      .poll(() => nav.element().scrollHeight - nav.element().clientHeight)
      .toBe(0);
  }
  await page
    .getByRole("combobox", { name: "Bar distance" })
    .selectOptions("halfway");
  for (const side of ["end", "start"]) {
    await page.getByRole("combobox", { name: "Bar side" }).selectOptions(side);
    await expect
      .poll(() => {
        const box = getBox(bar);
        const item = getBox(link);
        const frame = root.getBoundingClientRect();
        const toItem =
          side === "start"
            ? item.y - box.y - box.height
            : box.y - item.y - item.height;
        // Measure to the inner side of the 1px border.
        const toBorder =
          side === "start"
            ? box.y - frame.y - 1
            : frame.y + frame.height - 1 - box.y - box.height;
        return [Math.round(toItem), Math.round(toItem - toBorder)];
      })
      .toEqual([5, 0]);
  }
});

test("covers the border of a vertical navigation with an edge bar but keeps a halfway bar inside it", async () => {
  const nav = page.getByRole("navigation", { name: "Bordered pages" });
  nav.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await expect.element(nav).toHaveStyle("border-left-width: 1px");
  await expect.element(nav).toHaveStyle("border-right-width: 1px");
  const getBar = (name: string) =>
    nav.getByRole("link", { name }).getByCss(".ui-bar");
  for (const side of ["start", "end"]) {
    await page
      .getByRole("combobox", { name: "Column bar side" })
      .selectOptions(side);
    // A nested start bar sits on the guide of its section instead.
    const names = side === "start" ? ["Overview"] : ["Overview", "Themes"];
    for (const name of names) {
      await nav.getByRole("link", { name }).click();
      await expect
        .poll(() => {
          const box = getBox(getBar(name));
          const frame = getBox(nav);
          return side === "start"
            ? box.x - frame.x
            : frame.x + frame.width - box.x - box.width;
        })
        .toBeCloseTo(0, 0);
    }
  }
  await nav.getByRole("link", { name: "Overview" }).click();
  await page
    .getByRole("combobox", { name: "Column bar distance" })
    .selectOptions("halfway");
  for (const side of ["start", "end"]) {
    await page
      .getByRole("combobox", { name: "Column bar side" })
      .selectOptions(side);
    await expect
      .poll(() => {
        const box = getBox(getBar("Overview"));
        const item = getBox(nav.getByRole("link", { name: "Overview" }));
        const frame = getBox(nav);
        const toItem =
          side === "start"
            ? item.x - box.x - box.width
            : box.x - item.x - item.width;
        // Measure to the inner side of the 1px border.
        const toBorder =
          side === "start"
            ? box.x - frame.x - 1
            : frame.x + frame.width - 1 - box.x - box.width;
        return [Math.round(toItem), Math.round(toItem - toBorder)];
      })
      .toEqual([3, 0]);
  }
});

test("shortens a bar below a link by its corner radius unless the length is full", async () => {
  const nav = page.getByRole("navigation", { name: "Project pages" });
  const link = nav.getByRole("link", { name: "Overview" });
  const bar = nav.getByCss(".ui-bar:visible");
  nav.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  // Without frame padding, links keep the navigation's rounded corners.
  await setChecked(
    page.getByRole("checkbox", { name: "Add frame padding" }),
    false,
  );
  const radius = Number.parseFloat(
    getComputedStyle(link.element()).borderTopLeftRadius,
  );
  expect(radius).toBeGreaterThan(0);
  const getInsets = () => {
    const box = getBox(bar);
    const item = getBox(link);
    return {
      start: Math.round(box.x - item.x),
      length: Math.round(item.width - box.width),
    };
  };
  await expect
    .poll(getInsets)
    .toEqual({ start: Math.round(radius / 2), length: Math.round(radius) });
  await page
    .getByRole("combobox", { name: "Bar length" })
    .selectOptions("full");
  await expect.poll(getInsets).toEqual({ start: 0, length: 0 });
});

// https://github.com/ariakit/ariakit/issues/8629
test("keeps the radius of the section rows in a padded section body", async () => {
  const nav = page.getByRole("navigation", {
    name: "Rows of a padded section",
  });
  const radius = getComputedStyle(
    nav.getByRole("button", { name: "Workspace" }).element(),
  ).borderRadius;
  expect(radius).not.toBe("0px");
  // The body padding is more than half the body radius, so a concentric radius
  // would not reach the radius of the section rows.
  for (const row of [
    nav.getByRole("link", { name: "Members" }),
    nav.getByRole("button", { name: "Invite" }),
    nav.getByRole("button", { name: "Billing" }),
    nav.getByRole("link", { name: "Invoices" }),
  ]) {
    await expect
      .poll(() =>
        getComputedStyle(row.element()).getPropertyValue("border-radius"),
      )
      .toBe(radius);
  }
  // A row that sets its own radius keeps it.
  await expect
    .poll(() =>
      getComputedStyle(
        nav.getByRole("link", { name: "Audit log" }).element(),
      ).getPropertyValue("border-radius"),
    )
    .not.toBe(radius);
});

// https://github.com/ariakit/ariakit/pull/8786#discussion_r4895626038
test("rounds a covering card like the body of a padded split section", async () => {
  const nav = page.getByRole("navigation", {
    name: "Covering card in a padded section",
  });
  const card = nav.getByText("Invite your team");
  const body = card.element().parentElement;
  if (!body) throw new Error("Missing section body");
  // The split inset is larger than the section radius, so the rows of the body
  // get a zero radius. The body still spans the section, so the card that
  // covers its bottom edge takes the bottom corners of the section.
  const radius = getComputedStyle(body).borderBottomLeftRadius;
  expect(radius).not.toBe("0px");
  await expect
    .poll(() =>
      getComputedStyle(card.element()).getPropertyValue(
        "border-bottom-left-radius",
      ),
    )
    .toBe(radius);
  await expect
    .poll(() =>
      getComputedStyle(card.element()).getPropertyValue(
        "border-bottom-right-radius",
      ),
    )
    .toBe(radius);
});

// https://github.com/ariakit/ariakit/issues/8327
test("scrolls a focused link clear of the fades and the scroll buttons", async () => {
  const nav = page.getByRole("navigation", { name: "Project pages" });
  const carousel = nav.element().parentElement;
  if (!carousel) throw new Error("Missing carousel root");
  const root = page.elementLocator(carousel);
  const previous = root.getByRole("button", {
    name: "Scroll backward",
    includeHidden: true,
  });
  const next = root.getByRole("button", {
    name: "Scroll forward",
    includeHidden: true,
  });
  const buttons = [previous, next];
  const links = nav.getByRole("link");
  links.first().element().focus();
  for (const link of links.all().slice(1)) {
    await userEvent.tab();
    await expect.element(link).toHaveFocus();
    await expect
      .poll(() => getCoveredWidth({ viewport: nav, item: link, buttons }))
      .toBe(0);
  }
  // The last link reaches the end, where the forward button hides.
  await expect.element(next).not.toBeVisible();
  await expect.element(previous).toBeVisible();
});
