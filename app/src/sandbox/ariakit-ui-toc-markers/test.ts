import { expect, test } from "vitest";
import { page, commands } from "vitest/browser";

test("ends the bends on the edges of the lines they join", () => {
  const nav = page.getByRole("navigation", { name: "Dot steps" });
  const element = nav.element();
  const getEnd = (name: string, pseudo: string) => {
    const links = [...element.querySelectorAll("a")];
    const link = links.find((item) => item.textContent === name);
    const guide = link?.querySelector(".ui-toc-link-guide");
    if (!guide) return Number.NaN;
    const style = getComputedStyle(guide, pseudo);
    const lengths = [
      style.left,
      style.width,
      style.borderLeftWidth,
      style.borderRightWidth,
    ];
    return lengths.reduce(
      (sum, length) => sum + Number.parseFloat(length),
      guide.getBoundingClientRect().left,
    );
  };
  const edges = {
    bendIn: getEnd("Install", "::after"),
    lineAfterBendIn: getEnd("Configure", "::after"),
    bendOut: getEnd("Deploy", "::before"),
    lineBeforeBendOut: getEnd("Theme", "::after"),
  };
  // A display rounds each edge to a device pixel, so edges that differ by a
  // fraction can land on different pixels. The rows have half pixels at this
  // scale, where a difference shows. Fractional scales also snap the borders,
  // which this geometry can't show, so test-scale-chrome.ts reads their pixels.
  expect(edges.bendIn).toBeGreaterThan(0);
  expect(edges.bendOut).toBeGreaterThan(0);
  expect(edges.bendIn).toBe(edges.lineAfterBendIn);
  expect(edges.bendOut).toBe(edges.lineBeforeBendOut);
});

test("changes the colors of the markers at once with the theme", async () => {
  const numberedSteps = page.getByRole("navigation", {
    name: "Numbered steps",
  });
  const navs = [
    numberedSteps,
    page.getByRole("navigation", { name: "Dot steps" }),
  ];
  const getMarkerTransitions = () => {
    return navs.map((nav) => {
      const element = nav.element();
      const animations = element.getAnimations({ subtree: true });
      return animations.flatMap((animation) => {
        const { effect } = animation;
        if (!(effect instanceof KeyframeEffect)) return [];
        if (!effect.target?.matches(".ui-toc-link-marker")) {
          return [];
        }
        return animation instanceof CSSTransition
          ? [animation.transitionProperty]
          : [];
      });
    });
  };
  // The first range grows on the highlights of the markers after the page
  // loads, so the theme changes only after that growth ends. The growth starts
  // a few frames after the first render, when the collapsed range of the
  // numbered steps opens. The dot steps have no sections on screen, and their
  // empty range doesn't grow.
  const marker = numberedSteps
    .getByRole("link", { name: "Install" })
    .getByCss(".ui-toc-link-marker");
  const isRangeOpen = () => {
    const element = marker.element();
    const start = element.style.getPropertyValue("--nav-bar-start");
    const end = element.style.getPropertyValue("--nav-bar-end");
    return start !== end;
  };
  await expect.poll(isRangeOpen).toBe(true);
  await expect.poll(getMarkerTransitions).toEqual([[], []]);
  await commands.emulateMedia({ colorScheme: "dark" });
  expect(getMarkerTransitions()).toEqual([[], []]);
});

test("shows each marker only at the rows of its own list", async () => {
  const expectMarker = async (
    nav: string,
    link: string,
    marker: "number" | "dot" | null,
  ) => {
    const row = page
      .getByRole("navigation", { name: nav })
      .getByRole("link", { name: link });
    const element = row.getByCss(".ui-toc-link-marker");
    if (!marker) {
      await expect.poll(() => element.query()?.checkVisibility()).toBeFalsy();
      return;
    }
    await expect.element(element).toBeVisible();
    // One element draws both markers, and only a number has content.
    const content = getComputedStyle(element.element(), "::before").content;
    expect(content !== "none").toBe(marker === "number");
  };
  // A nested list has its own marker, which neither the rows around it nor a
  // list inside it take.
  await expectMarker("Numbered steps", "Overview", null);
  await expectMarker("Numbered steps", "Install", "number");
  await expectMarker("Numbered steps", "Theme", null);
  await expectMarker("Dot steps", "Overview", null);
  await expectMarker("Dot steps", "Install", "dot");
  await expectMarker("Dot steps", "Theme", null);
});

test("measures dots that show after the first render", async () => {
  const nav = page.getByRole("navigation", { name: "Dots shown later" });
  const dot = nav
    .getByRole("link", { name: "Install" })
    .getByCss(".ui-toc-link-marker");
  await expect.poll(() => dot.query()?.checkVisibility()).toBeFalsy();
  await page.getByRole("button", { name: "Show dots" }).click();
  await expect.element(dot).toBeVisible();
  // The fill reads the position of the dot, which only a visible dot has.
  await expect
    .element(dot)
    .toHaveAttribute("style", expect.stringMatching(/--nav-bar-top:\s*[1-9]/));
});

// https://github.com/ariakit/ariakit/pull/8858#discussion_r4934563997
test("keeps the dots of the rows of a custom list with a marker", async () => {
  const nav = page.getByRole("navigation", { name: "Dots from a custom list" });
  const dot = nav
    .getByRole("link", { name: "Overview" })
    .getByCss(".ui-toc-link-marker");
  // The list element sets the marker in place of a TocList, so the table of
  // contents can't read it, and its rows keep their dots.
  await expect.element(dot).toBeVisible();
});

// https://github.com/ariakit/ariakit/pull/8858#discussion_r4934831246
test("keeps the dots of the rows of a list with a marker in the children", async () => {
  const nav = page.getByRole("navigation", {
    name: "Dots from a list in the children",
  });
  const dot = nav
    .getByRole("link", { name: "Overview" })
    .getByCss(".ui-toc-link-marker");
  // With list={false}, the list in the children sets the marker, so the table
  // of contents can't read it, and its rows keep their dots.
  await expect.element(dot).toBeVisible();
});

test("orders only the rows of a nested ordered list", () => {
  const nav = page.getByRole("navigation", { name: "Numbered steps" });
  const lists = nav.getByRole("list").elements();
  expect(lists.map((list) => list.tagName)).toEqual(["UL", "OL", "UL"]);
});

test("keeps the lists with dots unordered", () => {
  const nav = page.getByRole("navigation", { name: "Dot steps" });
  const lists = nav.getByRole("list").elements();
  expect(lists.map((list) => list.tagName)).toEqual(["UL", "UL", "UL"]);
});
