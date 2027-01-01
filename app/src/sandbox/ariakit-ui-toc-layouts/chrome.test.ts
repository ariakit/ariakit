import { expect, onTestFinished, test } from "vitest";
import { page, commands } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { expectTocBarStill } from "#app/test-utils/browser/toc.ts";

// Scrolls to the heading and pauses the bar glides as soon as each table of
// contents sets its range. A slow frame can outlast the glide, which then
// starts and ends between two frame callbacks.
function pauseGlides(lists: Locator[], id: string) {
  const navs = lists.map((nav) => nav.element());
  return new Promise<void>((resolve) => {
    const observer = new MutationObserver(() => {
      let waiting = false;
      for (const nav of navs) {
        // Reading the animations applies the new range, which starts the glide.
        const animations = nav.getAnimations({ subtree: true });
        for (const animation of animations) {
          animation.pause();
        }
        if (!animations.length) {
          waiting = true;
        }
      }
      if (waiting) return;
      observer.disconnect();
      resolve();
    });
    for (const nav of navs) {
      observer.observe(nav, { subtree: true, attributeFilter: ["style"] });
    }
    onTestFinished(() => observer.disconnect());
    document.getElementById(id)?.scrollIntoView({ block: "start" });
  });
}

// Returns the names of the links whose rows the bar covers. A row counts when
// the bar range covers more than one pixel of the line along it, which ends the
// same distance from both edges of the row.
function getBarLinks(nav: Locator) {
  const element = nav.element();
  return [...element.querySelectorAll("a")].flatMap((link) => {
    const bar = link.querySelector<HTMLElement>(".ui-toc-link-bar");
    if (!bar) return [];
    // Each bar piece holds the range that glides on it.
    const style = getComputedStyle(bar);
    const start = Number.parseFloat(style.getPropertyValue("--nav-bar-start"));
    const end = Number.parseFloat(style.getPropertyValue("--nav-bar-end"));
    const top = Number.parseFloat(bar.style.getPropertyValue("--nav-bar-top"));
    const linkRect = link.getBoundingClientRect();
    const joint = linkRect.bottom - bar.getBoundingClientRect().bottom;
    const lineBottom = top + bar.offsetHeight;
    const lineTop = lineBottom - (linkRect.height - 2 * joint);
    const covered = Math.min(end, lineBottom) - Math.max(start, lineTop);
    return covered > 1 ? [link.textContent] : [];
  });
}

// Tells whether the link shows in full in the list that scrolls it.
function isInList(link: Locator) {
  const element = link.element();
  const box = element.closest("ul");
  if (!box) return false;
  const boxRect = box.getBoundingClientRect();
  const rect = element.getBoundingClientRect();
  return rect.top >= boxRect.top - 1 && rect.bottom <= boxRect.bottom + 1;
}

// Scrolls the article from one heading to another in small steps, as a wheel
// would, and reads the scroll position of the list after each step. The list
// must move in the frame that updates it and hold still in the next frames,
// because an animation of the list runs ahead of the main thread while the page
// scrolls fast, and restarting it jumps the rows back. It must also never move
// back or jump half a row at once.
async function followArticle(nav: Locator, from: string, to: string) {
  const element = nav.element();

  const drifts: string[] = [];
  const backs: string[] = [];
  const jumps: string[] = [];
  const result = { steps: 0, distance: 0, drifts, backs, jumps };
  const article = document.getElementById(from)?.closest("article");
  const end = document.getElementById(to);
  const row = element.querySelector("a")?.offsetHeight ?? 0;
  if (!article) return result;
  if (!end) return result;
  // The scroll position that puts the last heading at the top.
  const last =
    article.scrollTop +
    end.getBoundingClientRect().top -
    article.getBoundingClientRect().top;
  const start = element.scrollTop;
  let previous = start;
  for (let top = article.scrollTop; top <= last; top += 16) {
    article.scrollTop = top;
    // The scroll event schedules the update for the next frame.
    await flushFrames();
    const moved = element.scrollTop;
    // A smooth scroll of the list would still move in these frames.
    await flushFrames();
    const settled = element.scrollTop;
    const step = `${previous} -> ${moved} -> ${settled} at ${top}`;
    if (moved !== settled) {
      drifts.push(step);
    }
    if (settled < previous - 0.5) {
      backs.push(step);
    }
    if (settled - previous > row / 2) {
      jumps.push(step);
    }
    previous = settled;
    result.steps++;
  }
  result.distance = previous - start;
  return result;
}

function getBarRange(target: Element, pseudo?: string) {
  const style = getComputedStyle(target, pseudo);
  return [
    style.getPropertyValue("--nav-bar-start"),
    style.getPropertyValue("--nav-bar-end"),
  ].join(" ");
}

test("glides the bar as one bar through every piece", async () => {
  // Jump from the top to the end, so the range moves far, then read the paused
  // glide at several times.
  const nav = page.getByRole("navigation", { name: "Five levels" });
  await pauseGlides([nav], "deep-faq");
  const element = nav.element();
  const animations = element.getAnimations({ subtree: true });
  const frames = [0, 40, 80, 120, 160].map((time) => {
    for (const animation of animations) {
      animation.currentTime = time;
    }
    const bars = [...element.querySelectorAll(".ui-toc-link-bar")];
    return {
      animations: animations.length,
      pieces: [...new Set(bars.map((bar) => getBarRange(bar)))],
    };
  });
  expect(frames).toHaveLength(5);
  for (const frame of frames) {
    expect(frame.animations).toBeGreaterThan(0);
    // Every piece glides through the same range, so no piece moves ahead of the
    // others and splits the bar.
    expect(frame.pieces).toHaveLength(1);
  }
  expect(frames[0]?.pieces).not.toEqual(frames[4]?.pieces);
});

// https://github.com/ariakit/ariakit/issues/8141
test("glides the bar on its pieces, not on the rows", async () => {
  // A glide on the root restyles every row in each frame, so only the bar
  // pieces and the number markers with a highlight animate. Read the paused
  // glide halfway to compare the range on the pieces and the rings.
  const chapters = page.getByRole("navigation", { name: "Ringed chapters" });
  const numbers = page.getByRole("navigation", {
    name: "Numbers over the bar",
  });
  await pauseGlides([chapters, numbers], "chapter-12");
  const nav = chapters.element();
  const unringed = numbers.element();
  const navs = [nav, unringed];
  const animations = navs.flatMap((element) =>
    element.getAnimations({ subtree: true }),
  );
  for (const animation of animations) {
    animation.currentTime = 100;
  }
  const getTargets = (element: Element) => {
    const targets = element
      .getAnimations({ subtree: true })
      .map((animation) => {
        const { effect } = animation;
        const target = effect instanceof KeyframeEffect && effect.target;
        if (!target) return "none";
        if (target.matches(".ui-toc-link-bar")) return "bar";
        if (target.matches(".ui-toc-link-marker")) return "marker";
        return target.tagName.toLowerCase();
      });
    return [...new Set(targets)].sort();
  };
  const bars = [...nav.querySelectorAll(".ui-toc-link-bar")];
  const markers = [...nav.querySelectorAll(".ui-toc-link-marker")];
  const rings = markers.map((marker) => getBarRange(marker, "::after"));
  const glide = {
    targets: getTargets(nav),
    unringedTargets: getTargets(unringed),
    markers: markers.length,
    ranges: [...new Set(bars.map((bar) => getBarRange(bar)))],
    rings: [...new Set(rings)],
  };
  expect(glide.targets).toEqual(["bar", "marker"]);
  // Markers without a highlight don't read the range.
  expect(glide.unringedTargets).toEqual(["bar"]);
  expect(glide.markers).toBe(12);
  // The rings glide with the bar.
  expect(glide.ranges).toHaveLength(1);
  expect(glide.rings).toEqual(glide.ranges);
});

test("fills the markers as the bar reaches them", async () => {
  const nav = page.getByRole("navigation", { name: "Twelve chapters" });

  document.getElementById("chapter-1")?.scrollIntoView({ block: "start" });
  await expect
    .element(nav.getByRole("link", { name: "Chapter 1" }))
    .toHaveAttribute("aria-current", "location");
  await expectTocBarStill(nav);
  await pauseGlides([nav], "chapter-6");
  const element = nav.element();
  const animations = element.getAnimations({ subtree: true });
  // The height of the part of a marker that its fill shows. The clip of the
  // fill cuts it from the top and from the bottom.
  const getFillHeight = (name: string) => {
    const links = [...element.querySelectorAll("a")];
    const link = links.find((item) => item.textContent === name);
    const marker = link?.querySelector(".ui-toc-link-marker");
    if (!marker) return Number.NaN;
    const { clipPath } = getComputedStyle(marker, "::after");
    const insets = clipPath.match(/-?[\d.]+/g)?.map(Number) ?? [];
    // An inset with one or two values has the same top and bottom.
    const [top = 0, , bottom = top] = insets;
    const { height } = marker.getBoundingClientRect();
    return height - Math.max(0, top) - Math.max(0, bottom);
  };
  const read = (time: number) => {
    for (const animation of animations) {
      animation.currentTime = time;
    }
    return {
      left: getFillHeight("Chapter 1"),
      reached: getFillHeight("Chapter 6"),
      past: getFillHeight("Chapter 12"),
    };
  };
  const fill = { start: read(0), end: read(199) };
  // The fill follows the range. The marker that the bar leaves is full when the
  // glide starts and empty when it ends, the marker that the bar reaches is
  // empty when the glide starts and full when it ends, and a marker past the
  // bar stays empty.
  expect(fill.start.left).toBeGreaterThan(0);
  expect(fill.end.left).toBeLessThanOrEqual(0);
  expect(fill.start.reached).toBeLessThanOrEqual(0);
  expect(fill.end.reached).toBeGreaterThan(0);
  expect(fill.start.past).toBeLessThanOrEqual(0);
  expect(fill.end.past).toBeLessThanOrEqual(0);
});

test("shows numbers only at the rows of the outermost list", async () => {
  const expectNumber = async (nav: string, link: string, visible: boolean) => {
    const row = page
      .getByRole("navigation", { name: nav })
      .getByRole("link", { name: link });
    const marker = row.getByCss(".ui-toc-link-marker");
    if (visible) {
      await expect.element(marker).toBeVisible();
    } else {
      await expect.poll(() => marker.query()?.checkVisibility()).toBeFalsy();
    }
  };
  await expectNumber("Right to left", "الاستخدام", true);
  await expectNumber("Right to left", "مثال بسيط", false);
  // A table of contents without markers shows none.
  await expectNumber("Five levels", "Overview", false);
  await expectNumber("Five levels", "Getting started", false);
});

test("keeps the current link in view when the rows on screen don't fit", async () => {
  const nav = page.getByRole("navigation", { name: "Scrolling rows" });
  const current = nav.getByRole("link", { name: "Chapter 6" });
  const next = nav.getByRole("link", { name: "Chapter 7" });

  document.getElementById("chapter-6")?.scrollIntoView({ block: "start" });
  await expect.element(current).toHaveAttribute("aria-current", "location");
  // The rows of both sections on screen don't fit in the box, so the box shows
  // the current link rather than the end of the range.
  await expect.poll(() => isInList(current)).toBe(true);
  expect(isInList(next)).toBe(false);
});

test("scrolls back to the first link below a sticky label", async () => {
  const nav = page.getByRole("navigation", { name: "Sticky label" });
  const first = nav.getByRole("link", { name: "Chapter 1" });
  const last = nav.getByRole("link", { name: "Chapter 12" });
  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ block: "start" });
  };
  scrollTo("chapter-12");
  await expect.element(last).toHaveAttribute("aria-current", "location");
  await expect.element(first).not.toBeInViewport();
  scrollTo("chapter-1");
  await expect.element(first).toHaveAttribute("aria-current", "location");
  // The first link shows in full below the label, not behind it.
  await expect
    .poll(() => {
      const element = nav.element();
      const label = element.firstElementChild;
      const link = element.querySelector("a");
      if (!label) return false;
      if (!link) return false;
      const box = element.getBoundingClientRect();
      const rect = link.getBoundingClientRect();
      const labelBottom = label.getBoundingClientRect().bottom;
      return rect.top >= labelBottom - 1 && rect.bottom <= box.bottom;
    })
    .toBe(true);
});

test("moves a long list with the headings, not on its own", async () => {
  const nav = page.getByRole("navigation", { name: "Sticky label" });

  document.getElementById("chapter-1")?.scrollIntoView({ block: "start" });
  await expect
    .element(nav.getByRole("link", { name: "Chapter 1" }))
    .toHaveAttribute("aria-current", "location");
  const result = await followArticle(nav, "chapter-1", "chapter-8");
  expect(result.steps).toBeGreaterThan(10);
  expect(result.distance).toBeGreaterThan(0);
  expect(result.drifts).toEqual([]);
  expect(result.backs).toEqual([]);
  expect(result.jumps).toEqual([]);
});

test("follows headings side by side without jumping a row", async () => {
  const nav = page.getByRole("navigation", { name: "Scrolling cards" });

  document.getElementById("side-apples")?.scrollIntoView({ block: "start" });
  await expect
    .element(nav.getByRole("link", { name: "Apples" }))
    .toHaveAttribute("aria-current", "location");
  const result = await followArticle(nav, "side-apples", "side-grapes");
  expect(result.steps).toBeGreaterThan(10);
  expect(result.distance).toBeGreaterThan(0);
  expect(result.drifts).toEqual([]);
  expect(result.backs).toEqual([]);
  expect(result.jumps).toEqual([]);
});

test("follows a linked heading side by side without jumping a row", async () => {
  // The linked heading is the second one of its row, which stays current until
  // the next row passes.
  const nav = page.getByRole("navigation", { name: "Scrolling cards" });
  await nav.getByRole("link", { name: "Bananas" }).click();
  await expect
    .element(nav.getByRole("link", { name: "Bananas" }))
    .toHaveAttribute("aria-current", "location");
  const result = await followArticle(
    page.getByRole("navigation", { name: "Scrolling cards" }),
    "side-bananas",
    "side-grapes",
  );
  expect(result.steps).toBeGreaterThan(10);
  expect(result.distance).toBeGreaterThan(0);
  expect(result.drifts).toEqual([]);
  expect(result.backs).toEqual([]);
  expect(result.jumps).toEqual([]);
});

test("follows headings with uneven scroll margins without jumping", async () => {
  const nav = page.getByRole("navigation", { name: "Uneven margins" });

  document.getElementById("margins-1")?.scrollIntoView({ block: "start" });
  await expect
    .element(nav.getByRole("link", { name: "Topic 1" }))
    .toHaveAttribute("aria-current", "location");
  const result = await followArticle(nav, "margins-1", "margins-8");
  expect(result.steps).toBeGreaterThan(10);
  expect(result.distance).toBeGreaterThan(0);
  expect(result.drifts).toEqual([]);
  expect(result.backs).toEqual([]);
  expect(result.jumps).toEqual([]);
});

test("keeps a long list where it was scrolled by hand", async () => {
  const nav = page.getByRole("navigation", { name: "Sticky label" });
  const getScrollTop = () => nav.element().scrollTop;

  document.getElementById("chapter-10")?.scrollIntoView({ block: "start" });
  await expect
    .element(nav.getByRole("link", { name: "Chapter 10" }))
    .toHaveAttribute("aria-current", "location");
  await expect.poll(getScrollTop).toBeGreaterThan(0);
  await nav.hover();
  await commands.wheel(0, -getScrollTop());
  await expect.poll(getScrollTop).toBe(0);
  // The list would move back in the update frame after its own scroll event,
  // which no state marks.
  await flushFrames();
  expect(getScrollTop()).toBe(0);
  // Scrolling the article brings the rows on screen back. A hover over the
  // article would scroll the page first, which also moves the headings, so only
  // the article scrolls here, as a wheel over it would.
  page.getByRole("article", { name: "Article" }).element().scrollTop += 8;
  await expect.poll(getScrollTop).toBeGreaterThan(0);
});

test("leaves a box alone when no link has a heading", async () => {
  const box = page.getByRole("region", { name: "Box with missing targets" });
  await expect
    .element(page.getByRole("navigation", { name: "Missing targets" }))
    .toBeInTheDocument();
  // The table of contents updates in the frames after it mounts, and no state
  // marks them.
  await flushFrames();
  expect(box.element().scrollTop).toBe(0);
});

test("brings the rows on screen into view when it shows", async () => {
  document.getElementById("chapter-10")?.scrollIntoView({ block: "start" });
  await page.getByRole("button", { name: "Show chapters" }).click();
  const link = page
    .getByRole("navigation", { name: "Chapters shown later" })
    .getByRole("link", { name: "Chapter 10" });
  await expect.element(link).toHaveAttribute("aria-current", "location");
  await expect.poll(() => isInList(link)).toBe(true);
});

// Scroll in small steps and read the current link after each update.
async function getCurrentLinks(
  nav: Locator,
  article: Element,
  start: number,
  end: number,
) {
  const element = nav.element();
  const names: string[] = [];
  for (let top = start; top <= end; top += 8) {
    article.scrollTop = top;
    await flushFrames();
    const name = element.querySelector("[aria-current]")?.textContent;
    if (name && names.at(-1) !== name) {
      names.push(name);
    }
  }
  return names;
}

test("skips links to missing, hidden, and repeated headings", async () => {
  const article = page.getByRole("article", { name: "Article" });
  const nav = page.getByRole("navigation", { name: "Uneven targets" });
  const end = document.getElementById("deep-faq")?.offsetTop ?? 0;
  const seen = await getCurrentLinks(nav, article.element(), 0, end);
  expect(seen).toEqual(["Overview", "Guides", "FAQ"]);
  await expect.element(article).toBeVisible();
  await expect
    .element(nav.getByRole("link", { name: "FAQ" }))
    .toHaveAttribute("aria-current", "location");
});

test("skips headings in hidden content that keeps its boxes", async () => {
  const nav = page.getByRole("navigation", { name: "Collapsed section" });
  // A panel that the visibility property hides, and closed details.
  for (const id of ["collapsed-hidden", "collapsed-details"]) {
    page
      .getByRole("heading", { name: "After" })
      .element()
      .scrollIntoView({ block: "start" });
    await expect
      .element(nav.getByRole("link", { name: "After" }))
      .toHaveAttribute("aria-current", "location");
    // The hidden heading reaches the activation line while the next heading is
    // still below it, so the section before it stays current. A heading in
    // closed details doesn't scroll into view, so the article scrolls it to the
    // scroll padding, as a wheel would.
    const heading = document.getElementById(id);
    const article = heading?.closest("article");
    if (!heading || !article) throw new Error(`Missing article heading ${id}`);
    const top = article.getBoundingClientRect().top + article.clientTop;
    const padding = getComputedStyle(article).scrollPaddingTop;
    const offset = heading.getBoundingClientRect().top - top;
    article.scrollTop += offset - Number.parseFloat(padding);
    await expect
      .element(nav.getByRole("link", { name: "Before" }))
      .toHaveAttribute("aria-current", "location");
  }
});

test("keeps the first of the headings side by side current", async () => {
  const nav = page.getByRole("navigation", { name: "Side by side" });
  // A link to the second heading of a row makes it current.
  await nav.getByRole("link", { name: "Dates" }).click();
  await expect
    .element(nav.getByRole("link", { name: "Dates" }))
    .toHaveAttribute("aria-current", "location");
  // The bar covers both headings of the row. A heading beside the first one
  // doesn't end its section. The bar glides through the rows above on its
  // pieces, so the range counts only once the glide ends.
  await expect
    .poll(() => nav.element().getAnimations({ subtree: true }).length)
    .toBe(0);
  expect(getBarLinks(nav)).toEqual(
    expect.arrayContaining(["Cherries", "Dates"]),
  );
  // Scrolling on starts from that heading, without going back to the first one
  // of its row. Read the current link after the frame that updates it.
  const article = document.getElementById("side-dates")?.closest("article");
  if (!article) throw new Error("Missing article");
  const seen = await getCurrentLinks(
    nav,
    article,
    article.scrollTop,
    article.scrollTop + 160,
  );
  expect(seen).toEqual(["Dates", "Figs"]);
  // Without a link to a heading of the row, the first one is current.

  history.replaceState(history.state, "", location.pathname + location.search);
  page
    .getByRole("heading", { name: "Cherries" })
    .element()
    .scrollIntoView({ block: "start" });
  await expect
    .element(nav.getByRole("link", { name: "Cherries" }))
    .toHaveAttribute("aria-current", "location");
});

test("follows the headings of a zoomed article", async () => {
  const link = page
    .getByRole("navigation", { name: "Zoomed parts" })
    .getByRole("link", { name: "Part 3" });
  page
    .getByRole("heading", { name: "Part 3" })
    .element()
    .scrollIntoView({ block: "start" });
  await expect.element(link).toHaveAttribute("aria-current", "location");
});

test("keeps the current link in view in zoomed rows", async () => {
  const link = page
    .getByRole("navigation", { name: "Zoomed parts" })
    .getByRole("link", { name: "Part 6" });
  page
    .getByRole("heading", { name: "Part 6" })
    .element()
    .scrollIntoView({ block: "start" });
  await expect.element(link).toHaveAttribute("aria-current", "location");
  await expect.poll(() => isInList(link)).toBe(true);
});

test("keeps the current link in view in a list with content-box sizing", async () => {
  const nav = page.getByRole("navigation", { name: "Zoomed parts" });
  const article = page.getByRole("article", { name: "Zoomed article" });
  const list = nav.getByRole("list").element();
  if (!(list instanceof HTMLElement)) throw new Error("Missing list");
  // The computed height of the list then leaves out its padding.
  list.style.boxSizing = "content-box";
  list.style.paddingBlock = "12px";
  for (const name of ["Part 3", "Part 5", "Part 6", "Part 8"]) {
    const link = nav.getByRole("link", { name });
    article
      .getByRole("heading", { name })
      .element()
      .scrollIntoView({ block: "start" });
    await expect.element(link).toHaveAttribute("aria-current", "location");
    await expect.poll(() => isInList(link)).toBe(true);
  }
});

for (const label of ["Enlarged", "Reduced"]) {
  test(`keeps the current link in view in ${label.toLowerCase()} rows`, async () => {
    const nav = page.getByRole("navigation", { name: `${label} pages` });
    const article = page.getByRole("article", { name: `${label} article` });
    for (const name of ["Page 3", "Page 5", "Page 6", "Page 8"]) {
      const link = nav.getByRole("link", { name });
      article
        .getByRole("heading", { name })
        .element()
        .scrollIntoView({ block: "start" });
      await expect.element(link).toHaveAttribute("aria-current", "location");
      await expect.poll(() => isInList(link)).toBe(true);
    }
  });
}

test("follows content that grows in a panel without a scroll", async () => {
  const nav = page.getByRole("navigation", { name: "Steps" });
  // Every step fits in the panel, which doesn't scroll, so the page is the
  // scroll container until the details show.
  page
    .getByRole("article", { name: "Steps" })
    .element()
    .scrollIntoView({ block: "nearest", inline: "nearest" });
  await expect
    .poll(() => getBarLinks(nav))
    .toEqual(["First step", "Second step", "Third step"]);
  // The details push the later steps out of the panel, and the panel starts to
  // scroll.
  await page.getByRole("button", { name: "Show details" }).click();
  await expect.poll(() => getBarLinks(nav)).not.toContain("Third step");
  // The last step can't reach the top. At the end of the panel, the activation
  // line has slid down past it.
  page
    .getByRole("heading", { name: "Third step" })
    .element()
    .scrollIntoView({ block: "start" });
  await expect
    .element(nav.getByRole("link", { name: "Third step" }))
    .toHaveAttribute("aria-current", "location");
  await expect.poll(() => getBarLinks(nav)).toContain("Third step");
});

test("marks the first and the last row on screen without a bar", async () => {
  const nav = page.getByRole("navigation", { name: "Without a bar" });
  const withBar = page.getByRole("navigation", { name: "Tree", exact: true });
  const getRange = () => {
    const links = [...nav.element().querySelectorAll("a")];
    return {
      start: links.filter((link) => link.matches("[data-range-start]")),
      end: links.filter((link) => link.matches("[data-range-end]")),
    };
  };
  const getNames = () => {
    const { start, end } = getRange();
    return [...start, ...end].map((link) => link.textContent);
  };
  await expect.poll(getNames).toEqual(["Overview", "Guides"]);
  document.getElementById("deep-workspace")?.scrollIntoView({ block: "start" });
  // The attributes move with the bar of another table of contents, and leave
  // the rows of the last range.
  await expect.poll(() => getBarLinks(withBar)).toContain("In a workspace");
  await expect.poll(() => getNames()[0]).toBe("In a workspace");
  // The bar glides to its last row, and the attribute moves at once.
  await expect.poll(() => getBarLinks(withBar).at(-1)).toBe(getNames().at(-1));
  expect(getNames()).toHaveLength(2);
  expect(nav.element().querySelector(".ui-toc-link-bar")).toBeNull();
});

test("covers the rows on screen with one straight bar in a tree", async () => {
  const nav = page.getByRole("navigation", { name: "Tree", exact: true });
  document.getElementById("deep-workspace")?.scrollIntoView({ block: "start" });
  // A row of the third level and the row of the first level after it.
  await expect.poll(() => getBarLinks(nav)).toContain("In a workspace");
  await expect.poll(() => getBarLinks(nav)).toContain("Theming");
  await expect.poll(() => getBarLinks(nav)).not.toContain("Overview");
  // The pieces of every level start at the same place, so they join into one
  // line.
  const bars = [...nav.element().querySelectorAll(".ui-toc-link-bar")];
  const lefts = bars.map((bar) => Math.round(bar.getBoundingClientRect().left));
  expect(new Set(lefts).size).toBe(1);
});

test("shows the bar of a tree in a list that scrolls its rows", async () => {
  const nav = page.getByRole("navigation", { name: "Scrolling tree" });
  document.getElementById("deep-workspace")?.scrollIntoView({ block: "start" });
  await expect.poll(() => getBarLinks(nav)).toContain("In a workspace");
  const link = nav.getByRole("link", { name: "In a workspace" }).element();
  const bar = link.querySelector(".ui-toc-link-bar");
  const list = nav.getByRole("list").first().element();
  if (!bar) throw new Error("Missing bar");
  const barRect = bar.getBoundingClientRect();
  // The bar is before the row, and the box of the list, which clips its
  // content, holds it.
  expect(barRect.right).toBeLessThan(link.getBoundingClientRect().left);
  expect(getComputedStyle(list).overflowY).toBe("auto");
  expect(barRect.left).toBeGreaterThan(list.getBoundingClientRect().left);
});

test("keeps every level of a deep list in nested lists", () => {
  const nav = page.getByRole("navigation", { name: "Five levels" });
  const link = nav.getByRole("link", { name: "In a workspace" });
  let depth = 0;
  for (
    let node: Element | null = link.element();
    node;
    node = node.parentElement
  ) {
    if (node.matches("ul, ol")) {
      depth++;
    }
  }
  expect(depth).toBe(5);
});

test("orders the chapters with two-digit numbers out of the link names", async () => {
  const nav = page.getByRole("navigation", { name: "Twelve chapters" });
  expect(nav.getByRole("list").element()).toHaveProperty("tagName", "OL");
  await expect
    .element(nav.getByRole("link", { name: "Chapter 12" }))
    .toHaveAccessibleName("Chapter 12");
});
