import { beforeEach, expect, test } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { addStyle, flushFrames } from "#app/test-utils/browser.ts";

// Returns the names of the links whose rows the bar covers. A row counts when
// the bar range covers more than one pixel of the line along it, which ends the
// same distance from both edges of the row.
function getBarLinks(nav: Locator) {
  return nav
    .getByRole("link")
    .elements()
    .flatMap((link) => {
      const bar = link.querySelector<HTMLElement>(".ui-toc-link-bar");
      if (!bar) return [];
      // Each bar piece holds the range that glides on it.
      const style = getComputedStyle(bar);
      const start = Number.parseFloat(
        style.getPropertyValue("--nav-bar-start"),
      );
      const end = Number.parseFloat(style.getPropertyValue("--nav-bar-end"));
      const top = Number.parseFloat(
        bar.style.getPropertyValue("--nav-bar-top"),
      );
      // Rects include the CSS zoom of the page, unlike the lengths of the
      // pieces.
      const zoom = link.currentCSSZoom || 1;
      const linkRect = link.getBoundingClientRect();
      const barRect = bar.getBoundingClientRect();
      const joint = (linkRect.bottom - barRect.bottom) / zoom;
      const lineBottom = top + bar.offsetHeight;
      const lineTop = lineBottom - (linkRect.height / zoom - 2 * joint);
      const covered = Math.min(end, lineBottom) - Math.max(start, lineTop);
      return covered > 1 ? [link.textContent] : [];
    });
}

const sections = [
  "Overview",
  "Installation",
  "Usage",
  "Basic example",
  "Controlled state",
  "Styling",
];

// Returns the sections from the given one to the last heading that starts above
// the bottom of the viewport.
function getSectionsOnScreen(from: string) {
  const headings = [...document.querySelectorAll("main :is(h2, h3)")];
  const last = headings.findLast((heading) => {
    return heading.getBoundingClientRect().top < window.innerHeight;
  })?.textContent;
  return sections.slice(
    sections.indexOf(from),
    sections.indexOf(last ?? "") + 1,
  );
}

// A short viewport lets every heading but the last ones scroll up to the
// activation line, so clicks don't end on a later section.
beforeEach(() => page.viewport(1280, 480));

test("marks every section current in order while the page scrolls", async () => {
  const nav = page.getByRole("navigation", { name: "On this page" });
  // Scroll in small steps, as a wheel does, and read the current link after the
  // frame that updates it.
  const element = nav.element();
  const names: string[] = [];
  const root = document.documentElement;
  const max = root.scrollHeight - root.clientHeight;
  for (let top = 0; top <= max + 8; top += 8) {
    window.scrollTo(0, top);
    await flushFrames();
    const name = element.querySelector("[aria-current]")?.textContent;
    if (name && names.at(-1) !== name) {
      names.push(name);
    }
  }
  // The short final sections become current in turn as the activation line
  // slides down at the end of the page.
  expect(names).toEqual(sections);
  await expect
    .element(nav.getByRole("link", { name: "Styling" }))
    .toHaveAttribute("aria-current", "location");
});

test("covers the rows of the sections on screen with the bar", async () => {
  const nav = page.getByRole("navigation", { name: "On this page" });
  await nav.getByRole("link", { name: "Usage" }).click();
  await expect
    .element(nav.getByRole("link", { name: "Usage" }))
    .toHaveAttribute("aria-current", "location");
  // The run of visible rows starts at the current row and ends at the last
  // heading above the bottom of the viewport.
  const expected = getSectionsOnScreen("Usage");
  expect(expected.length).toBeGreaterThan(1);
  await expect.poll(() => getBarLinks(nav)).toEqual(expected);
});

test("follows the page of a site that zooms its root element", async () => {
  // A site can scale its UI with a zoom on the root element, which also scales
  // the scroll padding that keeps room for a sticky header there.
  addStyle("html { zoom: 1.5; scroll-padding-top: 16px; }");
  // In a short window, the second heading is on screen at the top without the
  // zoom.
  await page.viewport(1280, 320);
  const nav = page.getByRole("navigation", { name: "On this page" });
  // At the top, the zoom pushes the second heading below the viewport.
  const top = getSectionsOnScreen("Overview");
  expect(top).toEqual(["Overview"]);
  await expect.poll(() => getBarLinks(nav)).toEqual(top);
  await nav.getByRole("link", { name: "Installation" }).click();
  await expect
    .element(nav.getByRole("link", { name: "Installation" }))
    .toHaveAttribute("aria-current", "location");
  const expected = getSectionsOnScreen("Installation");
  await expect.poll(() => getBarLinks(nav)).toEqual(expected);
});

test("keeps the bar still with reduced motion", async () => {
  await commands.emulateMedia({ reducedMotion: "reduce" });
  // The bar glides on its pieces.
  const bar = page
    .getByRole("navigation", { name: "On this page" })
    .getByCss(".ui-toc-link-bar");
  await expect.element(bar.first()).toHaveStyle("transition-property: none");
  await commands.emulateMedia({ reducedMotion: "no-preference" });
  await expect
    .element(bar.first())
    .not.toHaveStyle("transition-property: none");
});

test("lets the next Tab reach the link of a clicked heading", async () => {
  const nav = page.getByRole("navigation", { name: "On this page" });
  const heading = page.getByRole("heading", { name: "Usage" });
  await nav.getByRole("link", { name: "Usage" }).click();
  await expect
    .element(nav.getByRole("link", { name: "Usage" }))
    .toHaveAttribute("aria-current", "location");
  // The browser moves the focus starting point to the heading, and the table of
  // contents moves no focus. The first control from there is the link that the
  // heading wraps, then the controls of the nested sections.
  await expect
    .element(nav.getByRole("link", { name: "Usage" }))
    .not.toHaveFocus();
  await userEvent.tab();
  await expect
    .element(heading.getByRole("link", { name: "Usage" }))
    .toHaveFocus();
  await userEvent.tab();
  await userEvent.tab();
  await expect
    .element(page.getByRole("link", { name: "combobox component page" }))
    .toHaveFocus();
  await expect.element(heading).not.toHaveAttribute("tabindex");
});

test("lets the next Tab reach the link of a heading reached with Enter", async () => {
  const nav = page.getByRole("navigation", { name: "On this page" });
  nav.getByRole("link", { name: "Usage" }).element().focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .element(nav.getByRole("link", { name: "Usage" }))
    .toHaveAttribute("aria-current", "location");
  await userEvent.tab();
  await expect
    .element(
      page
        .getByRole("heading", { name: "Usage" })
        .getByRole("link", { name: "Usage" }),
    )
    .toHaveFocus();
});

test("names the landmark with the visible label", async () => {
  const nav = page.getByRole("navigation", { name: "On this page" });
  expect(nav.element().tagName).toBe("NAV");
  await expect.element(nav.getByText("On this page")).toBeVisible();
});

test("names the links by their labels only", async () => {
  const nav = page.getByRole("navigation", { name: "On this page" });
  expect(
    nav
      .getByRole("link")
      .elements()
      .map((link) => link.textContent),
  ).toEqual([
    "Overview",
    "Installation",
    "Usage",
    "Basic example",
    "Controlled state",
    "Styling",
  ]);
  await expect
    .element(nav.getByRole("link", { name: "Basic example" }))
    .toHaveAccessibleName("Basic example");
});

test("renders a list item for each link outside an item", () => {
  const nav = page.getByRole("navigation", { name: "On this page" });
  const [root, nested] = nav.getByRole("list").elements();
  if (!root || !nested)
    throw new Error("Expected the list and its nested list");
  const rootItems = root.querySelectorAll(":scope > li");
  expect(rootItems).toHaveLength(4);
  expect(
    nav.getByRole("link", { name: "Overview" }).element().parentElement,
  ).toBe(rootItems?.[0]);
  // The link in an item renders without its own list item, and the item holds
  // the nested list.
  const usageItem = nav
    .getByRole("link", { name: "Usage" })
    .element().parentElement;
  expect(usageItem).toBe(rootItems?.[2]);
  expect(nested.parentElement).toBe(usageItem);
  const nestedLinks = page.elementLocator(nested).getByRole("link").elements();
  expect(nestedLinks.map((link) => link.parentElement?.tagName)).toEqual([
    "LI",
    "LI",
  ]);
});

test("adds no tabindex to the headings", async () => {
  for (const heading of page.getByRole("heading").elements()) {
    await expect.element(heading).not.toHaveAttribute("tabindex");
  }
});
