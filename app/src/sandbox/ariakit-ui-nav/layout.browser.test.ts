import { expect, test } from "vitest";
import { page, userEvent, commands } from "vitest/browser";
import { addStyle, setChecked, examples } from "#app/test-utils/browser.ts";
import {
  getBox,
  expectHovered,
  moveToGap,
} from "#app/test-utils/browser/ariakit-ui.ts";

for (const rtl of [false, true]) {
  test(
    `keeps links and the bar in one scrolling row${rtl ? " in RTL" : ""}`,
    examples("Horizontal navigation"),
    async () => {
      if (rtl) {
        await setChecked(
          page.getByRole("checkbox", { name: "Right to left" }),
          true,
        );
      }
      const nav = page.getByRole("navigation", { name: "Project pages" });
      const links = nav.getByRole("link");
      const element = nav.element();
      expect(element.scrollWidth).toBeGreaterThan(element.clientWidth);
      await expect.element(nav.getByCss("ul")).toHaveStyle("display: contents");
      for (const item of nav.getByCss("li").all()) {
        await expect.element(item).toHaveStyle("display: contents");
      }
      links.first().element().focus();
      for (const link of links.all().slice(1)) {
        await userEvent.tab();
        await expect.element(link).toHaveFocus();
        const box = getBox(link);
        const bounds = getBox(nav);
        expect(box.x).toBeGreaterThanOrEqual(bounds.x - 1);
        expect(box.x + box.width).toBeLessThanOrEqual(
          bounds.x + bounds.width + 1,
        );
      }
      await userEvent.keyboard("{Enter}");
      await expect
        .element(links.last())
        .toHaveAttribute("aria-current", "step");
      const bar = nav.getByCss(".ui-bar:visible");
      const getCenterOffset = () => {
        const marker = getBox(bar);
        const item = getBox(links.last());
        // The bar is shorter than the link by its corner radius.
        return marker.x + marker.width / 2 - item.x - item.width / 2;
      };
      // The link's bar stays hidden until the sliding bar reaches it.
      await expect.poll(getCenterOffset, { timeout: 5000 }).toBeCloseTo(0, 0);
      await page
        .getByRole("combobox", { name: "Bar distance" })
        .selectOptions("edge");
      const getBottomOffset = () => getBox(bar).bottom - getBox(nav).bottom;
      await expect.poll(getBottomOffset).toBeCloseTo(0, 0);
      element.scrollLeft += rtl ? 36 : -36;
      window.scrollBy(0, 20);
      await expect.poll(getCenterOffset).toBeCloseTo(0, 0);
      await expect.poll(getBottomOffset).toBeCloseTo(0, 0);
      const top = getBox(links.first()).y;
      for (const link of links.all()) {
        expect(getBox(link).y).toBeCloseTo(top, 0);
      }
    },
  );
}

test(
  "slides the labels as the inset bar changes links",
  examples("Inset bar"),
  async () => {
    // Slow the travel so both labels are still moving when we read them.
    addStyle(":root { --glider-duration: 30s; }");
    const nav = page.getByRole("navigation", { name: "Inset bar" });
    const previous = nav.getByText("Installation");
    const next = nav.getByText("Usage");
    const start = getBox(next).x;
    const end = getBox(previous).x;
    expect(end).toBeGreaterThan(start);
    await nav.getByRole("link", { name: "Usage" }).click();
    await expect.poll(() => getBox(next).x).toBeGreaterThan(start);
    expect(getBox(next).x).toBeLessThan(end);
    await expect.poll(() => getBox(previous).x).toBeLessThan(end);
    expect(getBox(previous).x).toBeGreaterThan(start);
  },
);

// https://github.com/ariakit/ariakit/pull/8896#discussion_r4985222144
test(
  "moves a full-height avatar clear of the inset bar after a hidden label",
  examples("Bar forms"),
  async () => {
    await commands.emulateMedia({ reducedMotion: "reduce" });
    const link = page
      .getByRole("navigation", { name: "Profile" })
      .getByRole("link", { name: "Alex Morgan" });
    const avatar = link.getByCss(".ui-slot-frame-slot");
    const bars = page.getByRole("checkbox", { name: "Show bars" });
    await setChecked(bars, false);
    const start = getBox(avatar).x;
    await setChecked(bars, true);
    const bar = getBox(link.getByCss(".ui-bar"));
    const end = getBox(avatar).x;
    expect(end).toBeGreaterThan(start);
    expect(end).toBeGreaterThan(bar.x + bar.width);
  },
);

// https://github.com/ariakit/ariakit/pull/8896#discussion_r4985222144
test(
  "keeps the avatar clear of the bar when a responsive label disappears",
  examples("Inset bar with a responsive label"),
  async () => {
    await commands.emulateMedia({ reducedMotion: "reduce" });
    const link = page
      .getByRole("navigation", { name: "Account" })
      .getByRole("link", { name: "Sam Lee" });
    const label = link.getByText("Sam Lee");
    const avatar = link.getByCss(".ui-slot-frame-slot");
    await page.viewport(560, 800);
    const name = getBox(label);
    expect(name.width).toBeGreaterThan(1);
    expect(getBox(avatar).x).toBeGreaterThan(name.x + name.width);
    await page.viewport(360, 800);
    expect(getBox(label).width).toBeLessThanOrEqual(1);
    const bar = getBox(link.getByCss(".ui-bar"));
    expect(getBox(avatar).x).toBeGreaterThan(bar.x + bar.width);
  },
);

// https://github.com/ariakit/ariakit/pull/8896#discussion_r4984577670
test(
  "slides only the column labels in nested navigation",
  examples("Inset bars in nested navigation"),
  async () => {
    await commands.emulateMedia({ reducedMotion: "reduce" });
    const row = page.getByRole("navigation", { name: "Nested row" });
    const first = row.getByRole("link", { name: "Overview" });
    const next = row.getByRole("link", { name: "Installation" });
    const width = getBox(first).width;
    const start = getBox(next).x;
    await first.click();
    await expect.element(first).toHaveAttribute("aria-current", "page");
    expect(getBox(first).width).toBeCloseTo(width, 0);
    expect(getBox(next).x).toBeCloseTo(start, 0);

    // The column links have no side padding until the bar needs room.
    // https://github.com/ariakit/ariakit/pull/8896#discussion_r4984577677
    const column = page.getByRole("navigation", { name: "Nested column" });
    const link = column.getByRole("link", { name: "Overview" });
    const label = column.getByText("Overview");
    expect(getBox(label).x).toBeCloseTo(getBox(link).x, 0);
    await link.click();
    await expect.element(link).toHaveAttribute("aria-current", "page");
    const bar = getBox(link.getByCss(".ui-bar"));
    expect(getBox(label).x).toBeGreaterThan(bar.x + bar.width);
  },
);

test("gives the gap between two links to the next link", async () => {
  const nav = page.getByRole("navigation", { name: "Bar without a guide" });
  const usage = nav.getByRole("link", { name: "Usage" });
  const point = await moveToGap({
    first: nav.getByRole("link", { name: "Installation" }),
    second: usage,
  });
  await expectHovered(usage);
  await userEvent.pointer({
    coords: { x: point.x, y: point.y },
    keys: "[MouseLeft]",
  });
  await expect.element(usage).toHaveAttribute("aria-current", "page");
});

test("keeps the gap on the next link while a press scales it", async () => {
  const nav = page.getByRole("navigation", { name: "Bar without a guide" });
  const usage = nav.getByRole("link", { name: "Usage" });
  // A press scales the link from the middle of its bottom edge, so the top of
  // the gap is the part that a band without the scale in its size loses.
  await moveToGap({
    first: nav.getByRole("link", { name: "Installation" }),
    second: usage,
    position: 0.1,
  });
  await userEvent.pointer("[MouseLeft>]");
  // Release only when the press scale has finished its transition.
  await expect
    .poll(
      () =>
        getComputedStyle(usage.element()).scale !== "none" &&
        !usage.element().getAnimations().length,
    )
    .toBe(true);
  await userEvent.pointer("[/MouseLeft]");
  await expect.element(usage).toHaveAttribute("aria-current", "page");
});

test("gives the gaps at the edges of a section to the rows beside them", async () => {
  const nav = page.getByRole("navigation", { name: "Bar on the guide line" });
  // The section content clips its height, so the last link in it can't take the
  // gap after it. The button of the next section takes that gap.
  const introduction = nav.getByRole("link", { name: "Introduction" }).first();
  let point = await moveToGap({
    first: nav.getByRole("button", { name: "Getting started" }),
    second: introduction,
  });
  await expectHovered(introduction);
  await userEvent.pointer({
    coords: { x: point.x, y: point.y },
    keys: "[MouseLeft]",
  });
  await expect.element(introduction).toHaveAttribute("aria-current", "page");
  // The section content starts at the bottom edge of the section button and can
  // take the pointer there, past the edge of the ring of the first row. A
  // pointer can't sweep every point in a test, so a hit test checks that each
  // whole-pixel point from the middle of the button to the middle of the row
  // hits one of the two.

  const button = nav.getByRole("button", { name: "Getting started" }).element();
  const link = introduction.element();
  const buttonBox = button.getBoundingClientRect();
  const linkBox = link.getBoundingClientRect();
  const x = Math.round(linkBox.left + linkBox.width / 2);
  const from = Math.ceil(buttonBox.top + buttonBox.height / 2);
  const to = linkBox.top + linkBox.height / 2;
  const points: number[] = [];
  for (let y = from; y < to; y++) {
    const hit = document.elementFromPoint(x, y)?.closest("a, button");
    if (hit === button) continue;
    if (hit === link) continue;
    points.push(y);
  }
  expect(points).toEqual([]);
  const styling = nav.getByRole("button", { name: "Styling" });
  point = await moveToGap({
    first: nav.getByRole("link", { name: "Quickstart" }).first(),
    second: styling,
  });
  await expectHovered(styling);
  await userEvent.pointer({
    coords: { x: point.x, y: point.y },
    keys: "[MouseLeft]",
  });
  await expect.element(styling).toHaveAttribute("aria-expanded", "false");
});

for (const rtl of [false, true]) {
  test(
    `gives the gap between two links in a row to the next link${rtl ? " in RTL" : ""}`,
    examples("Horizontal navigation"),
    async () => {
      if (rtl) {
        await setChecked(
          page.getByRole("checkbox", { name: "Right to left" }),
          true,
        );
      }
      const nav = page.getByRole("navigation", { name: "Project pages" });
      await expect.element(nav).toHaveAttribute("dir", rtl ? "rtl" : "ltr");
      const links = nav.getByRole("link");
      const next = links.nth(2);
      const point = await moveToGap({
        first: links.nth(1),
        second: next,
      });
      await expectHovered(next);
      await userEvent.pointer({
        coords: { x: point.x, y: point.y },
        keys: "[MouseLeft]",
      });
      await expect.element(next).toHaveAttribute("aria-current", "step");
    },
  );
}

test("keeps the top edge of a link in a row while a press scales it", async () => {
  const link = page
    .getByRole("navigation", { name: "Project pages" })
    .getByRole("link")
    .nth(2);
  link.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  const box = getBox(link);
  // A press scales the link from the middle of its bottom edge, so its top edge
  // moves down by about 1.2px, and a press that starts on its first pixel row
  // would end on the navigation. Engines can round a fractional point, so the
  // point is on a whole pixel.
  await userEvent.pointer({
    coords: { x: Math.round(box.x + box.width / 2), y: Math.ceil(box.y) },
  });
  await userEvent.pointer("[MouseLeft>]");
  // Release only when the press scale has finished its transition.
  await expect
    .poll(
      () =>
        getComputedStyle(link.element()).scale !== "none" &&
        !link.element().getAnimations().length,
    )
    .toBe(true);
  await userEvent.pointer("[/MouseLeft]");
  await expect.element(link).toHaveAttribute("aria-current", "step");
});

test("keeps the gap of a button group in a list item", async () => {
  const group = page.getByRole("group", { name: "Period" });
  const day = group.getByRole("button", { name: "Day" });
  const week = group.getByRole("button", { name: "Week" });
  week.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  const dayBox = getBox(day);
  const weekBox = getBox(week);
  // The joined buttons have no gap, so the end of Day just before the box of
  // Week stays on Day, though the rows of the navigation have a gap.
  await userEvent.pointer({
    coords: { x: Math.floor(weekBox.x) - 2, y: dayBox.y + dayBox.height / 2 },
  });
  await expectHovered(day);
});

test("gives the gap above a nested navigation to its first row", async () => {
  const nav = page.getByRole("navigation", { name: "Workspace" });
  const drafts = nav.getByRole("link", { name: "Drafts" });
  await moveToGap({
    first: nav.getByRole("link", { name: "Inbox" }),
    second: drafts,
  });
  await expectHovered(drafts);
});

test("keeps a touching row above a nested navigation", async () => {
  const books = page
    .getByRole("navigation", { name: "Library" })
    .getByRole("link", { name: "Books" });
  const fiction = page
    .getByRole("navigation", { name: "Shelves" })
    .getByRole("link", { name: "Fiction" });
  fiction.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  const booksBox = getBox(books);
  const fictionBox = getBox(fiction);
  // The rows of the outer navigation touch, so the end of Books just above the
  // box of Fiction stays on Books, though the rows of the inner navigation have
  // a gap.
  await userEvent.pointer({
    coords: {
      x: booksBox.x + booksBox.width / 2,
      y: Math.floor(fictionBox.y) - 2,
    },
  });
  await expectHovered(books);
});
