import { expect, onTestFinished, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { addStyle } from "#app/test-utils/browser.ts";

interface Piece {
  /** The text of the link that holds the piece. */
  name: string;
  /** The part of the piece that shows, from the top of the navigation. */
  start: number;
  end: number;
  /** The line along the row of the link, from the top of the navigation. */
  lineStart: number;
  lineEnd: number;
}

// Reads the part of each bar piece that its range shows. The pieces are hidden
// from assistive technology, so their class finds them.
function getBars(nav: Locator) {
  const element = nav.element();
  const origin = element.getBoundingClientRect().top + element.clientTop;
  const bars = [...element.querySelectorAll(".ui-nav-link-guide-bar")];
  return bars.map((bar): Piece => {
    const link = bar.closest("a");
    if (!link) throw new Error("A bar piece has no link");
    const style = getComputedStyle(bar);
    const rect = bar.getBoundingClientRect();
    const linkRect = link.getBoundingClientRect();
    const top = Number.parseFloat(style.getPropertyValue("--nav-bar-top"));
    const pieceTop = Number.isNaN(top) ? 0 : top;
    const start = Number.parseFloat(style.getPropertyValue("--nav-bar-start"));
    const end = Number.parseFloat(style.getPropertyValue("--nav-bar-end"));
    const offset = rect.top - origin - pieceTop;
    const padding = Number.parseFloat(getComputedStyle(link).paddingTop);
    return {
      name: link.textContent ?? "",
      start: Math.max(rect.top - origin, start + offset),
      end: Math.min(rect.bottom - origin, end + offset),
      lineStart: linkRect.top - origin + padding,
      lineEnd: linkRect.bottom - origin - padding,
    };
  });
}

// Reads the start of the range that the pieces show, from the top of the
// content of the navigation. It changes on each frame of a glide.
function getRangeStart(nav: Locator) {
  const element = nav.element();
  const bar = element.querySelector(".ui-nav-link-guide-bar");
  if (!bar) return Number.NaN;
  const style = getComputedStyle(bar);
  return Number.parseFloat(style.getPropertyValue("--nav-bar-start"));
}

function getShown(bars: Piece[]) {
  return bars.filter((bar) => bar.end - bar.start > 0.5).map((bar) => bar.name);
}

function getMarkerDistance(nav: Locator) {
  const element = nav.element();
  const link = element.querySelector("a");
  const marker = link?.querySelector(".ui-nav-link-marker");
  if (!link || !marker) return Number.NaN;
  const linkRect = link.getBoundingClientRect();
  const markerRect = marker.getBoundingClientRect();
  return linkRect.left - markerRect.right;
}

test("keeps the numbers as near to the links without a guide as on a guide", () => {
  const plain = getMarkerDistance(
    page.getByRole("navigation", { name: "Numbered links" }),
  );
  const guided = getMarkerDistance(
    page.getByRole("navigation", { name: "Numbers on a guide" }),
  );
  // The number cuts into the start of its link.
  expect(plain).toBeLessThan(0);
  expect(plain).toBeCloseTo(guided, 1);
});

test("keeps the numbers of an ordered list in a group inside the navigation", () => {
  const nav = page.getByRole("navigation", { name: "Numbered group" });
  const getMarkerOffsets = () => {
    const element = nav.element();
    const navRect = element.getBoundingClientRect();
    const links = [...element.querySelectorAll("a")];
    return links.map((link) => {
      const marker = link.querySelector(".ui-nav-link-marker");
      if (!marker) return Number.NaN;
      const linkRect = link.getBoundingClientRect();
      const markerRect = marker.getBoundingClientRect();
      return {
        inside: markerRect.left - navRect.left,
        distance: linkRect.left - markerRect.right,
      };
    });
  };
  const offsets = getMarkerOffsets();
  expect(offsets).toHaveLength(3);
  const guided = getMarkerDistance(
    page.getByRole("navigation", { name: "Numbers on a guide" }),
  );
  for (const offset of offsets) {
    if (typeof offset === "number") throw new Error("A link has no marker");
    expect(offset.inside).toBeGreaterThanOrEqual(0);
    expect(offset.distance).toBeCloseTo(guided, 1);
  }
});

test("draws the bar along the current link on the guide", async () => {
  const nav = page.getByRole("navigation", { name: "Bar on the guide" });
  const getCurrentBar = (name: string) => {
    const bars = getBars(nav);
    expect(getShown(bars)).toEqual([name]);
    const bar = bars.find((item) => item.name === name);
    if (!bar) throw new Error(`No bar for ${name}`);
    return bar;
  };
  const guides = getCurrentBar("Guides");
  expect(guides.start).toBeCloseTo(guides.lineStart, 1);
  expect(guides.end).toBeCloseTo(guides.lineEnd, 1);
  // The bar covers the guide piece of the link.
  const link = nav.getByRole("link", { name: "Guides" }).element();
  const getCenter = (selector: string) => {
    const piece = link.querySelector(selector);
    if (!piece) return Number.NaN;
    const rect = piece.getBoundingClientRect();
    const style = getComputedStyle(piece, "::after");
    const width = Number.parseFloat(style.borderLeftWidth);
    return rect.left + Number.parseFloat(style.left) + width / 2;
  };
  const centers = {
    bar: getCenter(".ui-nav-link-guide-bar"),
    guide: getCenter(".ui-nav-link-guide"),
  };
  expect(centers.bar).toBeCloseTo(centers.guide, 1);
  await nav.getByRole("link", { name: "Theme" }).click();
  // The bar glides to the new current link, so it gets there over time.
  await expect.poll(() => getShown(getBars(nav))).toEqual(["Theme"]);
  await expect
    .poll(() => {
      const bar = getCurrentBar("Theme");
      return Math.abs(bar.start - bar.lineStart);
    })
    .toBeLessThan(0.05);
  const theme = getCurrentBar("Theme");
  expect(theme.start).toBeCloseTo(theme.lineStart, 1);
  expect(theme.end).toBeCloseTo(theme.lineEnd, 1);
});

test("draws the bar along the current link on the guide of a scaled navigation", async () => {
  const nav = page.getByRole("navigation", { name: "Bar on the guide" });
  const element = nav.element();
  // The new width makes the navigation measure its pieces again, which a
  // transform alone doesn't.
  element.style.width = "200.4px";
  element.style.transformOrigin = "top left";
  element.style.transform = "scale(3)";
  // The scaled navigation goes over the examples beside it.
  element.style.zIndex = "100";
  element.style.position = "relative";
  const theme = nav.getByRole("link", { name: "Theme" });
  await theme.click();
  // The range of the bar is in lengths before the scale.
  const getRange = () => {
    const bar = theme.getByCss(".ui-nav-link-guide-bar").element();
    const style = getComputedStyle(bar);
    const origin = element.getBoundingClientRect().top + element.clientTop * 3;
    return {
      start: Number.parseFloat(style.getPropertyValue("--nav-bar-start")) * 3,
      end: Number.parseFloat(style.getPropertyValue("--nav-bar-end")) * 3,
      linkTop: theme.element().getBoundingClientRect().top - origin,
      linkBottom: theme.element().getBoundingClientRect().bottom - origin,
    };
  };
  await expect
    .poll(() => {
      const { start, end, linkTop, linkBottom } = getRange();
      if (start < linkTop - 1) return false;
      if (end > linkBottom + 1) return false;
      return end - start > (linkBottom - linkTop) / 2;
    })
    .toBe(true);
});

test("glides the bar along the guide to the next current link", async () => {
  const nav = page.getByRole("navigation", { name: "Bar on the guide" });
  await expect.poll(() => getShown(getBars(nav))).toEqual(["Guides"]);
  // A long glide keeps the bar on its way while the test reads it.
  addStyle(".ui-nav-link-guide-bar { transition-duration: 30s !important; }");
  await nav.getByRole("link", { name: "Deploy" }).click();
  // The bar passes the links between the old current link and the new one.
  await expect
    .poll(() => {
      const shown = getShown(getBars(nav));
      return shown.some((name) => name !== "Guides" && name !== "Deploy");
    })
    .toBe(true);
});

// Each frame of a glide restyles every piece that takes part in it.
test("glides only the pieces that the bar passes", async () => {
  const nav = page.getByRole("navigation", { name: "Bar on the guide" });
  await expect.poll(() => getShown(getBars(nav))).toEqual(["Guides"]);
  const gliding = new Set<string>();
  const record = (event: Event) => {
    if (!(event.target instanceof HTMLElement)) return;
    if (!event.target.matches(".ui-nav-link-guide-bar")) return;
    gliding.add(event.target.closest("a")?.textContent ?? "");
  };
  const element = nav.element();
  element.addEventListener("transitionrun", record);
  onTestFinished(() => element.removeEventListener("transitionrun", record));
  await nav.getByRole("link", { name: "Install" }).click();
  await expect.poll(() => getShown(getBars(nav))).toEqual(["Install"]);
  expect([...gliding].sort()).toEqual(["Guides", "Install"]);
});

// https://github.com/ariakit/ariakit/pull/8998#discussion_r5013148624
test("lights up the dot of a link with its bar off the guide as the bar passes", async () => {
  const nav = page.getByRole("navigation", {
    name: "Bar off the guide between dots",
  });
  await expect.poll(() => getShown(getBars(nav))).toEqual(["Overview"]);
  const lit = new Set<string>();
  const record = (event: Event) => {
    if (!(event.target instanceof HTMLElement)) return;
    if (!event.target.matches(".ui-nav-link-marker")) return;
    lit.add(event.target.closest("a")?.textContent ?? "");
  };
  const element = nav.element();
  element.addEventListener("transitionrun", record);
  onTestFinished(() => element.removeEventListener("transitionrun", record));
  await nav.getByRole("link", { name: "Support" }).click();
  await expect.poll(() => getShown(getBars(nav))).toEqual(["Support"]);
  expect([...lit].sort()).toEqual(["Guides", "Overview", "Support"]);
});

test("keeps the pieces together when the bar turns during a glide", async () => {
  const nav = page.getByRole("navigation", { name: "Bar on the guide" });
  await expect.poll(() => getShown(getBars(nav))).toEqual(["Guides"]);
  const start = getRangeStart(nav);
  // A long glide keeps the bar on its way while the current link changes again.
  addStyle(".ui-nav-link-guide-bar { transition-duration: 30s; }");
  const getStarts = () => {
    const bars = nav.element().querySelectorAll(".ui-nav-link-guide-bar");
    return Array.from(bars, (bar) => {
      const style = getComputedStyle(bar);
      return Number.parseFloat(style.getPropertyValue("--nav-bar-start"));
    });
  };
  const getGuidesStart = () => getStarts()[1];
  await nav.getByRole("link", { name: "Theme" }).click();
  await expect.poll(getGuidesStart).toBeGreaterThan(start + 1);
  // The pieces of Deploy and FAQ join the glide, which goes on from where the
  // bar is, so all the pieces that it passes read the same range.
  await nav.getByRole("link", { name: "FAQ" }).click();
  const turn = getGuidesStart() ?? Number.NaN;
  await expect.poll(getGuidesStart).toBeGreaterThan(turn + 1);
  const [, ...starts] = getStarts();
  expect(Math.max(...starts) - Math.min(...starts)).toBeLessThan(1);
});

test("stops the bar at the dot of the current link and fills the dot", async () => {
  const nav = page.getByRole("navigation", { name: "Bar and dots" });
  const link = nav.getByRole("link", { name: "Configure" });
  const getDot = () => {
    const element = link.element();
    const marker = element.querySelector(".ui-nav-link-marker");
    if (!marker) throw new Error("The link has no marker");
    const origin =
      element.closest("nav")?.getBoundingClientRect().top ?? Number.NaN;
    const rect = marker.getBoundingClientRect();
    const fill = getComputedStyle(marker, "::after");
    const insets = fill.clipPath.match(/-?[\d.]+/g) ?? [];
    return {
      top: rect.top - origin,
      bottom: rect.bottom - origin,
      // The fill shows the whole dot when its clip has no positive inset.
      filled: insets.every((inset) => Number.parseFloat(inset) <= 0),
    };
  };
  const dot = getDot();
  const bars = getBars(nav);
  const bar = bars.find((item) => item.name === "Configure");
  expect(getShown(bars)).toEqual(["Configure"]);
  expect(bar?.start).toBeCloseTo(dot.top, 1);
  expect(bar?.end).toBeCloseTo(dot.bottom, 1);
  expect(dot.filled).toBe(true);
  await nav.getByRole("link", { name: "Install" }).click();
  // The dot that the bar leaves loses its fill.
  await expect.poll(() => getDot().filled).toBe(false);
  await link.click();
  // The dot fills again when the bar comes back to it.
  await expect.poll(() => getDot().filled).toBe(true);
});

test("stops the bar at a dot that comes after the first render", async () => {
  const nav = page.getByRole("navigation", { name: "Dots that come later" });
  const link = nav.getByRole("link", { name: "Configure" });
  // A link renders no marker until its list has one.
  await expect.element(link.getByCss(".ui-nav-link-marker")).toHaveLength(0);
  await page.getByRole("button", { name: "Show dots" }).click();
  await expect.element(link.getByCss(".ui-nav-link-marker")).toBeVisible();
  // The navigation measures the new dot, so the bar of the current link stops
  // at it instead of along the whole row.
  await expect
    .poll(() => {
      const bar = getBars(nav).find((item) => item.name === "Configure");
      const element = link.element();
      const marker = element.querySelector(".ui-nav-link-marker");
      if (!bar || !marker) return false;
      const origin =
        element.closest("nav")?.getBoundingClientRect().top ?? Number.NaN;
      const rect = marker.getBoundingClientRect();
      const dot = { top: rect.top - origin, bottom: rect.bottom - origin };
      const start = Math.abs(bar.start - dot.top);
      const end = Math.abs(bar.end - dot.bottom);
      return start < 0.05 && end < 0.05;
    })
    .toBe(true);
});

// https://github.com/ariakit/ariakit/pull/8858#discussion_r4934563997
test("keeps the dots of the links of a custom list with a marker", async () => {
  const nav = page.getByRole("navigation", { name: "Dots from a custom list" });
  const dot = nav
    .getByRole("link", { name: "Overview" })
    .getByCss(".ui-nav-link-marker");
  // The list element sets the marker in place of a NavList, so the navigation
  // can't read it, and its links keep their dots.
  await expect.element(dot).toBeVisible();
});

// https://github.com/ariakit/ariakit/pull/8858#discussion_r4934855408
test("keeps the dots of the links of a list with a marker in the children", async () => {
  const nav = page.getByRole("navigation", {
    name: "Dots from a list in the children",
  });
  const dot = nav
    .getByRole("link", { name: "Overview" })
    .getByCss(".ui-nav-link-marker");
  // With list={false}, the list in the children sets the marker, so the
  // navigation can't read it, and its links keep their dots.
  await expect.element(dot).toBeVisible();
});

test("keeps the dot of the new current link empty until the bar reaches it", async () => {
  const nav = page.getByRole("navigation", { name: "Bar and dots" });
  const link = nav.getByRole("link", { name: "Configure" });
  // The height of the part of the dot that its fill shows. The clip of the fill
  // cuts it from the top and from the bottom.
  const getFillHeight = () => {
    const element = link.element();
    const marker = element.querySelector(".ui-nav-link-marker");
    if (!marker) throw new Error("The link has no marker");
    const { clipPath } = getComputedStyle(marker, "::after");
    const insets = clipPath.match(/-?[\d.]+/g)?.map(Number) ?? [];
    // An inset with one or two values has the same top and bottom.
    const [top = 0, , bottom = top] = insets;
    const { height } = marker.getBoundingClientRect();
    return height - Math.max(0, top) - Math.max(0, bottom);
  };
  await nav.getByRole("link", { name: "FAQ" }).click();
  await expect.poll(() => getShown(getBars(nav))).toEqual(["FAQ"]);
  await expect.poll(getFillHeight).toBeLessThanOrEqual(0);
  // A long glide keeps the bar on its way while the test reads it.
  addStyle(
    ".ui-nav-link-guide-bar, .ui-nav-link-marker { transition-duration: 30s !important; }",
  );
  await link.click();
  // The bar is on its way, along the links between the old current link and the
  // dot.
  await expect
    .poll(
      () => {
        const shown = getShown(getBars(nav));
        return shown.some((name) => name === "Deploy" || name === "Theme");
      },
      { timeout: 5000 },
    )
    .toBe(true);
  expect(getFillHeight()).toBeLessThanOrEqual(0);
});

test("draws the bar on the guide again after a link in a disclosure was current", async () => {
  const nav = page.getByRole("navigation", { name: "Bar around a disclosure" });
  const getShownBars = () => getShown(getBars(nav));
  await expect.poll(getShownBars).toEqual(["Overview"]);
  await nav.getByRole("link", { name: "Install" }).click();
  // The link in the disclosure has a plain bar, so the guide has no bar.
  await expect.poll(getShownBars).toEqual([]);
  await expect
    .element(nav.getByRole("link", { name: "Install" }).getByCss(".ui-bar"))
    .toBeVisible();
  await nav.getByRole("link", { name: "Overview" }).click();
  await expect.poll(getShownBars).toEqual(["Overview"]);
  const bars = getBars(nav);
  const overview = bars.find((item) => item.name === "Overview");
  expect(overview?.start).toBeCloseTo(overview?.lineStart ?? 0, 1);
  expect(overview?.end).toBeCloseTo(overview?.lineEnd ?? 0, 1);
  await nav.getByRole("link", { name: "Support" }).click();
  await expect.poll(getShownBars).toEqual(["Support"]);
});

// https://github.com/ariakit/ariakit/pull/8454#discussion_r4575739532
test("removes the bar from the guide at once when the new current link has its bar off the guide", async () => {
  const nav = page.getByRole("navigation", {
    name: "Bar off the guide on one link",
  });
  const getShownBars = () => getShown(getBars(nav));
  await expect.poll(getShownBars).toEqual(["Guides"]);
  // A long glide would keep the bar on the guide while the test reads it. The
  // rule isn't important, so the inline duration that stops a cleared range
  // still wins.
  addStyle(".ui-nav-link-guide-bar { transition-duration: 30s; }");
  const support = nav.getByRole("link", { name: "Support" });
  await support.click();
  await expect.element(support).toHaveAttribute("aria-current", "page");
  await expect.poll(getShownBars).toEqual([]);
  await expect.element(support.getByCss(".ui-bar")).toBeVisible();
});

test("keeps a plain bar at the end side and in a disclosure", async () => {
  const end = page.getByRole("navigation", { name: "Bar at the end" });
  await expect.element(end.getByCss(".ui-nav-link-guide")).not.toHaveLength(0);
  await expect.element(end.getByCss(".ui-nav-link-guide-bar")).toHaveLength(0);
  const bar = end.getByRole("link", { name: "Guides" }).getByCss(".ui-bar");
  await expect.element(bar).toBeVisible();
  const disclosure = page.getByRole("navigation", {
    name: "Disclosure in a guide",
  });
  const install = disclosure.getByRole("link", { name: "Install" });
  await expect.element(install.getByCss(".ui-bar")).toBeVisible();
  await expect
    .element(install.getByCss(".ui-nav-link-guide-bar"))
    .toHaveLength(0);
  await expect.element(install.getByCss(".ui-nav-link-marker")).toHaveLength(0);
  // The top-level links still have their numbers.
  const overview = disclosure.getByRole("link", { name: "Overview" });
  await expect.element(overview.getByCss(".ui-nav-link-marker")).toBeVisible();
  // The guide starts again at the row after the disclosure, with no bend that
  // reaches up from the row.
  const link = disclosure.getByRole("link", { name: "FAQ" }).element();
  const guide = link.querySelector(".ui-nav-link-guide");
  if (!guide) throw new Error("Missing guide");
  const guideTop =
    guide.getBoundingClientRect().top - link.getBoundingClientRect().top;
  expect(guideTop).toBeGreaterThanOrEqual(0);
});

for (const name of ["Tree", "Tree in a disclosure", "Tree in another tree"]) {
  test(`moves in only the content of a nested link (${name})`, () => {
    const nav = page.getByRole("navigation", { name, exact: true });
    // One link of each level.
    const boxes = ["Overview", "Install", "Theme", "Colors"].map((link) => {
      const element = nav.getByRole("link", { name: link }).element();
      const { left, right } = element.getBoundingClientRect();
      const padding = getComputedStyle(element).paddingInlineStart;
      return { left, right, padding: Number.parseFloat(padding) };
    });
    const [first, second, third, fourth] = boxes;
    if (!first || !second || !third || !fourth) throw new Error("Missing link");
    for (const { left, right } of boxes) {
      expect(left).toBeCloseTo(first.left, 1);
      expect(right).toBeCloseTo(first.right, 1);
    }
    const indent = second.padding - first.padding;
    expect(indent).toBeGreaterThan(0);
    expect(third.padding - second.padding).toBeCloseTo(indent, 1);
    // The indent stops at the third level.
    expect(fourth.padding).toBeCloseTo(third.padding, 1);
  });
}

// https://github.com/ariakit/ariakit/pull/9068#discussion_r5042783492
test("gives the smaller links of a tree the full width", async () => {
  const nav = page.getByRole("navigation", { name: "Tree with smaller links" });
  const starts: number[] = [];
  const barStarts: number[] = [];
  for (const name of ["Guides", "Configure", "Theme"]) {
    const link = nav.getByRole("link", { name });
    await link.click();
    const bar = link.getByCss(".ui-bar");
    await expect.element(bar).toBeVisible();
    starts.push(link.element().getBoundingClientRect().left);
    barStarts.push(bar.element().getBoundingClientRect().left);
  }
  const spread = (values: number[]) =>
    Math.max(...values) - Math.min(...values);
  expect(spread(starts)).toBeCloseTo(0, 1);
  expect(spread(barStarts)).toBeCloseTo(0, 1);
});

test("keeps the numbers of another navigation inside a tree", () => {
  const nav = page.getByRole("navigation", { name: "Numbers in a tree" });
  const link = nav.getByRole("link", { name: "Install" });
  const marker = link.getByCss(".ui-nav-link-marker").element();
  const markerLeft = marker.getBoundingClientRect().left;
  const navLeft = nav.element().getBoundingClientRect().left;
  expect(markerLeft).toBeGreaterThanOrEqual(navLeft);
});

test("shows a horizontal tree as a navigation without a guide", () => {
  const nav = page.getByRole("navigation", { name: "Horizontal tree" });
  const links = nav.getByRole("link").elements();
  const widths = links.map((link) => link.getBoundingClientRect().width);
  const navWidth = nav.element().getBoundingClientRect().width;
  expect(widths).toHaveLength(2);
  expect(Math.max(...widths)).toBeLessThan(navWidth / 2);
  const isShown = (element: Element) => element.getClientRects().length > 0;
  const markers = nav.getByCss(".ui-nav-link-marker").elements();
  expect(markers.filter(isShown)).toHaveLength(2);
  const guides = nav.getByCss(".ui-nav-link-guide").elements();
  expect(guides.filter(isShown)).toHaveLength(0);
});

test("keeps the bar of a tree at the start of the rows of every level", async () => {
  const nav = page.getByRole("navigation", { name: "Tree", exact: true });
  await expect.element(nav.getByCss(".ui-nav-link-guide-bar")).toHaveLength(0);
  const getBarLeft = (name: string) => {
    const bar = nav.getByRole("link", { name }).getByCss(".ui-bar");
    return bar.element().getBoundingClientRect().left;
  };
  const install = nav.getByRole("link", { name: "Install" });
  await expect.element(install.getByCss(".ui-bar")).toBeVisible();
  const left = getBarLeft("Install");
  for (const name of ["Theme", "FAQ"]) {
    const link = nav.getByRole("link", { name });
    await link.click();
    await expect.element(link.getByCss(".ui-bar")).toBeVisible();
    expect(getBarLeft(name)).toBeCloseTo(left, 1);
  }
});

test("numbers only the links of a disclosure in a tree", () => {
  const nav = page.getByRole("navigation", { name: "Tree with other rows" });
  const markers = nav.getByCss(".ui-nav-link-marker").elements();
  const shown = markers.filter((marker) => marker.getClientRects().length > 0);
  const names = shown.map((marker) => marker.closest("a")?.textContent);
  expect(names).toEqual(["Cache", "Proxy"]);
  // The lists keep their order for assistive technology.
  const lists = nav.getByRole("list").elements();
  expect(lists.map((list) => list.tagName)).toEqual(["OL", "OL", "OL"]);
});

// https://github.com/ariakit/ariakit/pull/8458#discussion_r4576843778
test("glides the bar from where it is when the links change during a glide", async () => {
  const nav = page.getByRole("navigation", {
    name: "Bar on a guide whose links change",
  });
  await expect.poll(() => getShown(getBars(nav))).toEqual(["Overview"]);
  const getStart = () => getRangeStart(nav);
  const overviewStart = getStart();
  // A long glide keeps the bar on its way while the links change.
  addStyle(".ui-nav-link-guide-bar { transition-duration: 30s; }");
  await nav.getByRole("link", { name: "FAQ" }).click();
  await expect.poll(getStart).toBeGreaterThan(overviewStart + 1);
  const glideStart = getStart();
  await page.getByRole("button", { name: "Show blog links" }).click();
  await expect
    .element(nav.getByRole("link", { name: "Archive" }))
    .toBeVisible();
  // The new links start from the bar on its way, not from the end of the glide
  // at FAQ, nor from a new piece that has no range yet. The bar moves a few
  // pixels between the two reads.
  const start = getStart();
  expect(Math.abs(start - glideStart)).toBeLessThan(5);
});

// https://github.com/ariakit/ariakit/pull/8458#discussion_r4576918195
test("starts an added link from where the bar is during a glide", async () => {
  const nav = page.getByRole("navigation", {
    name: "Bar on a guide whose links change",
  });
  await expect.poll(() => getShown(getBars(nav))).toEqual(["Overview"]);
  const getStart = () => getRangeStart(nav);
  const overviewStart = getStart();
  // A long glide keeps the bar on its way while the link comes.
  addStyle(".ui-nav-link-guide-bar { transition-duration: 30s; }");
  await nav.getByRole("link", { name: "FAQ" }).click();
  await expect.poll(getStart).toBeGreaterThan(overviewStart + 1);
  await page.getByRole("button", { name: "Add a Changelog link" }).click();
  const changelog = nav.getByRole("link", { name: "Changelog" });
  await expect.element(changelog).toBeVisible();
  // The piece of the new link reads the same range as the other pieces, not the
  // end of the glide at FAQ.
  const element = nav.element();
  const read = (bar: Element | null | undefined) => {
    if (!bar) return Number.NaN;
    const value = getComputedStyle(bar).getPropertyValue("--nav-bar-start");
    return Number.parseFloat(value);
  };
  const links = [...element.querySelectorAll("a")];
  const getBar = (name: string) =>
    links
      .find((link) => link.textContent === name)
      ?.querySelector(".ui-nav-link-guide-bar");
  const starts = {
    overview: read(getBar("Overview")),
    added: read(getBar("Changelog")),
  };
  expect(Math.abs(starts.added - starts.overview)).toBeLessThan(1);
});

// https://github.com/ariakit/ariakit/pull/8458#discussion_r4576843772
test("shows the bar at once when the links come back after no links", async () => {
  const nav = page.getByRole("navigation", {
    name: "Bar on a guide whose links change",
  });
  const getShownBars = () => getShown(getBars(nav));
  await expect.poll(getShownBars).toEqual(["Overview"]);
  await nav.getByRole("link", { name: "FAQ" }).click();
  await expect.poll(getShownBars).toEqual(["FAQ"]);
  await page.getByRole("button", { name: "Show no links" }).click();
  await expect.element(nav.getByRole("link", { name: "FAQ" })).toHaveLength(0);
  // A glide from the bar at FAQ would take this long to reach the new links.
  addStyle(".ui-nav-link-guide-bar { transition-duration: 30s; }");
  await page.getByRole("button", { name: "Show blog links" }).click();
  await expect
    .poll(() => {
      const bars = getBars(nav);
      const archive = bars.find((bar) => bar.name === "Archive");
      if (!archive) return false;
      if (Math.abs(archive.start - archive.lineStart) > 1) return false;
      return Math.abs(archive.end - archive.lineEnd) <= 1;
    })
    .toBe(true);
});
