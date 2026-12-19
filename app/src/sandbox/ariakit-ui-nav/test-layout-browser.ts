import { expect } from "@playwright/test";
import { expectHovered, moveToGap } from "#app/test-utils/ariakit-ui.ts";
import { examples, withFramework } from "#app/test-utils/preview.ts";
import { getBox } from "../ariakit-ui-shell/test-helpers.ts";

withFramework(import.meta.dirname, async ({ test, query }) => {
  for (const rtl of [false, true]) {
    test(`keeps links and the bar in one scrolling row${rtl ? " in RTL" : ""}`, async ({
      q,
      page,
    }) => {
      if (rtl) await q.checkbox("Right to left").check();
      const nav = q.navigation("Project pages");
      const links = query(nav).link();
      expect(
        await nav.evaluate((node) => node.scrollWidth > node.clientWidth),
      ).toBe(true);
      await expect(nav.locator("ul")).toHaveCSS("display", "contents");
      for (const item of await nav.locator("li").all()) {
        await expect(item).toHaveCSS("display", "contents");
      }
      await links.first().focus();
      for (const link of (await links.all()).slice(1)) {
        await page.keyboard.press("Tab");
        await expect(link).toBeFocused();
        const box = await getBox(link);
        const bounds = await getBox(nav);
        expect(box.x).toBeGreaterThanOrEqual(bounds.x - 1);
        expect(box.x + box.width).toBeLessThanOrEqual(
          bounds.x + bounds.width + 1,
        );
      }
      await page.keyboard.press("Enter");
      await expect(links.last()).toHaveAttribute("aria-current", "step");
      const bar = nav.locator(".ui-bar:visible");
      await expect
        .poll(async () => {
          const [marker, item] = await Promise.all([
            getBox(bar),
            getBox(links.last()),
          ]);
          // The bar is shorter than the link by its corner radius.
          return marker.x + marker.width / 2 - item.x - item.width / 2;
        })
        .toBeCloseTo(0, 0);
      await q.combobox("Bar distance").selectOption("edge");
      await expect
        .poll(async () => {
          const [marker, frame] = await Promise.all([getBox(bar), getBox(nav)]);
          return marker.y + marker.height - frame.y - frame.height;
        })
        .toBeCloseTo(0, 0);
      await nav.evaluate((node, rtl) => {
        node.scrollLeft += rtl ? 36 : -36;
      }, rtl);
      await page.evaluate(() => window.scrollBy(0, 20));
      await expect
        .poll(async () => {
          const [marker, item] = await Promise.all([
            getBox(bar),
            getBox(links.last()),
          ]);
          // The bar is shorter than the link by its corner radius.
          return marker.x + marker.width / 2 - item.x - item.width / 2;
        })
        .toBeCloseTo(0, 0);
      await expect
        .poll(async () => {
          const [box, bounds] = await Promise.all([getBox(bar), getBox(nav)]);
          return box.y + box.height - bounds.y - bounds.height;
        })
        .toBeCloseTo(0, 0);
      const top = (await getBox(links.first())).y;
      for (const link of await links.all()) {
        expect((await getBox(link)).y).toBeCloseTo(top, 0);
      }
    });
  }

  test(
    "slides the labels as the inset bar changes links",
    examples("Inset bar"),
    async ({ page, q }) => {
      // Slow the travel so both labels are still moving when we read them.
      await page.addStyleTag({ content: ":root { --glider-duration: 30s; }" });
      const nav = query(q.navigation("Inset bar"));
      const previous = nav.text("Installation");
      const next = nav.text("Usage");
      const start = (await getBox(next)).x;
      const end = (await getBox(previous)).x;
      expect(end).toBeGreaterThan(start);
      await nav.link("Usage").click();
      await expect
        .poll(async () => (await getBox(next)).x)
        .toBeGreaterThan(start);
      expect((await getBox(next)).x).toBeLessThan(end);
      await expect
        .poll(async () => (await getBox(previous)).x)
        .toBeLessThan(end);
      expect((await getBox(previous)).x).toBeGreaterThan(start);
    },
  );

  // https://github.com/ariakit/ariakit/pull/8896#discussion_r4985222144
  test(
    "moves a full-height avatar clear of the inset bar after a hidden label",
    examples("Bar forms"),
    async ({ page, q }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      const link = query(q.navigation("Profile")).link("Alex Morgan");
      const avatar = link.locator(".ui-slot-frame-slot");
      const bars = q.checkbox("Show bars");
      await bars.uncheck();
      const start = (await getBox(avatar)).x;
      await bars.check();
      const bar = await getBox(link.locator(".ui-bar"));
      const end = (await getBox(avatar)).x;
      expect(end).toBeGreaterThan(start);
      expect(end).toBeGreaterThan(bar.x + bar.width);
    },
  );

  // https://github.com/ariakit/ariakit/pull/8896#discussion_r4985222144
  test(
    "keeps the avatar clear of the bar when a responsive label disappears",
    examples("Inset bar with a responsive label"),
    async ({ page, q }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      const link = query(q.navigation("Account")).link("Sam Lee");
      const label = query(link).text("Sam Lee");
      const avatar = link.locator(".ui-slot-frame-slot");
      await page.setViewportSize({ width: 560, height: 800 });
      const name = await getBox(label);
      expect(name.width).toBeGreaterThan(1);
      expect((await getBox(avatar)).x).toBeGreaterThan(name.x + name.width);
      await page.setViewportSize({ width: 360, height: 800 });
      expect((await getBox(label)).width).toBeLessThanOrEqual(1);
      const bar = await getBox(link.locator(".ui-bar"));
      expect((await getBox(avatar)).x).toBeGreaterThan(bar.x + bar.width);
    },
  );

  // https://github.com/ariakit/ariakit/pull/8896#discussion_r4984577670
  test(
    "slides only the column labels in nested navigation",
    examples("Inset bars in nested navigation"),
    async ({ page, q }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      const row = query(q.navigation("Nested row"));
      const first = row.link("Overview");
      const next = row.link("Installation");
      const width = (await getBox(first)).width;
      const start = (await getBox(next)).x;
      await first.click();
      await expect(first).toHaveAttribute("aria-current", "page");
      expect((await getBox(first)).width).toBeCloseTo(width, 0);
      expect((await getBox(next)).x).toBeCloseTo(start, 0);

      // The column links have no side padding until the bar needs room.
      // https://github.com/ariakit/ariakit/pull/8896#discussion_r4984577677
      const column = query(q.navigation("Nested column"));
      const link = column.link("Overview");
      const label = column.text("Overview");
      expect((await getBox(label)).x).toBeCloseTo((await getBox(link)).x, 0);
      await link.click();
      await expect(link).toHaveAttribute("aria-current", "page");
      const bar = await getBox(link.locator(".ui-bar"));
      expect((await getBox(label)).x).toBeGreaterThan(bar.x + bar.width);
    },
  );

  test("gives the gap between two links to the next link", async ({
    page,
    q,
  }) => {
    const nav = query(q.navigation("Bar without a guide"));
    const usage = nav.link("Usage");
    const point = await moveToGap({
      page,
      first: nav.link("Installation"),
      second: usage,
    });
    await expectHovered(usage);
    await page.mouse.click(point.x, point.y);
    await expect(usage).toHaveAttribute("aria-current", "page");
  });

  test("keeps the gap on the next link while a press scales it", async ({
    page,
    q,
  }) => {
    const nav = query(q.navigation("Bar without a guide"));
    const usage = nav.link("Usage");
    // A press scales the link from the middle of its bottom edge, so the top of
    // the gap is the part that a band without the scale in its size loses.
    await moveToGap({
      page,
      first: nav.link("Installation"),
      second: usage,
      position: 0.1,
    });
    await page.mouse.down();
    // Release only when the press scale has finished its transition.
    await expect
      .poll(() =>
        usage.evaluate(
          (element) =>
            getComputedStyle(element).scale !== "none" &&
            !element.getAnimations().length,
        ),
      )
      .toBe(true);
    await page.mouse.up();
    await expect(usage).toHaveAttribute("aria-current", "page");
  });

  test("gives the gaps at the edges of a section to the rows beside them", async ({
    page,
    q,
  }) => {
    const nav = query(q.navigation("Bar on the guide line"));
    // The section content clips its height, so the last link in it can't take
    // the gap after it. The button of the next section takes that gap.
    const introduction = nav.link("Introduction").first();
    let point = await moveToGap({
      page,
      first: nav.button("Getting started"),
      second: introduction,
    });
    await expectHovered(introduction);
    await page.mouse.click(point.x, point.y);
    await expect(introduction).toHaveAttribute("aria-current", "page");
    // The section content starts at the bottom edge of the section button and
    // can take the pointer there, past the edge of the ring of the first row. A
    // pointer can't sweep every point in a test, so a hit test checks that each
    // whole-pixel point from the middle of the button to the middle of the row
    // hits one of the two.
    const missed = await page.evaluate(() => {
      const nav = document.querySelector(
        'nav[aria-label="Bar on the guide line"]',
      );
      const rows = Array.from(nav?.querySelectorAll("a, button") ?? []);
      const button = rows.find(
        (row) => row.textContent?.trim() === "Getting started",
      );
      const link = rows.find(
        (row) => row.textContent?.trim() === "Introduction",
      );
      if (!button || !link) {
        throw new Error("The section has no button or no first row");
      }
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
      return points;
    });
    expect(missed).toEqual([]);
    const styling = nav.button("Styling");
    point = await moveToGap({
      page,
      first: nav.link("Quickstart").first(),
      second: styling,
    });
    await expectHovered(styling);
    await page.mouse.click(point.x, point.y);
    await expect(styling).toHaveAttribute("aria-expanded", "false");
  });

  for (const rtl of [false, true]) {
    test(`gives the gap between two links in a row to the next link${rtl ? " in RTL" : ""}`, async ({
      page,
      q,
    }) => {
      if (rtl) {
        await q.checkbox("Right to left").check();
      }
      const links = query(q.navigation("Project pages")).link();
      const next = links.nth(2);
      const point = await moveToGap({
        page,
        first: links.nth(1),
        second: next,
      });
      await expectHovered(next);
      await page.mouse.click(point.x, point.y);
      await expect(next).toHaveAttribute("aria-current", "step");
    });
  }

  test("keeps the top edge of a link in a row while a press scales it", async ({
    page,
    q,
  }) => {
    const link = query(q.navigation("Project pages")).link().nth(2);
    await link.scrollIntoViewIfNeeded();
    const box = await link.boundingBox();
    if (!box) {
      throw new Error("The link has no box");
    }
    // A press scales the link from the middle of its bottom edge, so its top
    // edge moves down by about 1.2px, and a press that starts on its first
    // pixel row would end on the navigation. Engines can round a fractional
    // point, so the point is on a whole pixel.
    await page.mouse.move(Math.round(box.x + box.width / 2), Math.ceil(box.y));
    await page.mouse.down();
    // Release only when the press scale has finished its transition.
    await expect
      .poll(() =>
        link.evaluate(
          (element) =>
            getComputedStyle(element).scale !== "none" &&
            !element.getAnimations().length,
        ),
      )
      .toBe(true);
    await page.mouse.up();
    await expect(link).toHaveAttribute("aria-current", "step");
  });

  test("keeps the gap of a button group in a list item", async ({
    page,
    q,
  }) => {
    const group = query(q.group("Period"));
    const day = group.button("Day");
    const week = group.button("Week");
    await week.scrollIntoViewIfNeeded();
    const [dayBox, weekBox] = await Promise.all([
      day.boundingBox(),
      week.boundingBox(),
    ]);
    if (!dayBox || !weekBox) {
      throw new Error("A button has no box");
    }
    // The joined buttons have no gap, so the end of Day just before the box of
    // Week stays on Day, though the rows of the navigation have a gap.
    await page.mouse.move(
      Math.floor(weekBox.x) - 2,
      dayBox.y + dayBox.height / 2,
    );
    await expectHovered(day);
  });

  test("gives the gap above a nested navigation to its first row", async ({
    page,
    q,
  }) => {
    const nav = query(q.navigation("Workspace"));
    const drafts = nav.link("Drafts");
    await moveToGap({ page, first: nav.link("Inbox"), second: drafts });
    await expectHovered(drafts);
  });

  test("keeps a touching row above a nested navigation", async ({
    page,
    q,
  }) => {
    const books = query(q.navigation("Library")).link("Books");
    const fiction = query(q.navigation("Shelves")).link("Fiction");
    await fiction.scrollIntoViewIfNeeded();
    const [booksBox, fictionBox] = await Promise.all([
      books.boundingBox(),
      fiction.boundingBox(),
    ]);
    if (!booksBox || !fictionBox) {
      throw new Error("A link has no box");
    }
    // The rows of the outer navigation touch, so the end of Books just above
    // the box of Fiction stays on Books, though the rows of the inner
    // navigation have a gap.
    await page.mouse.move(
      booksBox.x + booksBox.width / 2,
      Math.floor(fictionBox.y) - 2,
    );
    await expectHovered(books);
  });
});
