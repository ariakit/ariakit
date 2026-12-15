import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test, query }) => {
  test("ends the bends on the edges of the lines they join", async ({ q }) => {
    const nav = q.navigation("Dot steps");
    const edges = await nav.evaluate((element) => {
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
      return {
        bendIn: getEnd("Install", "::after"),
        lineAfterBendIn: getEnd("Configure", "::after"),
        bendOut: getEnd("Deploy", "::before"),
        lineBeforeBendOut: getEnd("Theme", "::after"),
      };
    });
    // A display rounds each edge to a device pixel, so edges that differ by a
    // fraction can land on different pixels. The rows have half pixels at this
    // scale, where a difference shows. Fractional scales also snap the borders,
    // which this geometry can't show, so test-scale-chrome.ts reads their
    // pixels.
    test.expect(edges.bendIn).toBeGreaterThan(0);
    test.expect(edges.bendOut).toBeGreaterThan(0);
    test.expect(edges.bendIn).toBe(edges.lineAfterBendIn);
    test.expect(edges.bendOut).toBe(edges.lineBeforeBendOut);
  });

  test("changes the colors of the markers at once with the theme", async ({
    page,
    q,
  }) => {
    const numberedSteps = q.navigation("Numbered steps");
    const navs = [numberedSteps, q.navigation("Dot steps")];
    const getMarkerTransitions = () => {
      return Promise.all(
        navs.map((nav) => {
          return nav.evaluate((element) => {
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
        }),
      );
    };
    // The first range grows on the highlights of the markers after the page
    // loads, so the theme changes only after that growth ends. The growth
    // starts a few frames after hydration, when the collapsed range of the
    // numbered steps opens. The dot steps have no sections on screen, and their
    // empty range doesn't grow.
    const marker = query(numberedSteps)
      .link("Install")
      .locator(".ui-toc-link-marker");
    const isRangeOpen = () => {
      return marker.evaluate((element) => {
        const start = element.style.getPropertyValue("--nav-bar-start");
        const end = element.style.getPropertyValue("--nav-bar-end");
        return start !== end;
      });
    };
    await test.expect.poll(isRangeOpen).toBe(true);
    await test.expect.poll(getMarkerTransitions).toEqual([[], []]);
    await page.emulateMedia({ colorScheme: "dark" });
    test.expect(await getMarkerTransitions()).toEqual([[], []]);
  });

  test("grows the first range from its start", async ({ page, q }) => {
    // The growth can end before any later read, so a listener from the start of
    // the page records it. No user-facing state tracks the transitions.
    await page.addInitScript(() => {
      const runs: string[] = [];
      Object.assign(window, { rangeRuns: runs });
      document.addEventListener(
        "transitionrun",
        (event) => {
          if (!(event.target instanceof HTMLElement)) return;
          if (!event.target.matches(".ui-toc-link-bar")) return;
          runs.push(event.propertyName);
        },
        true,
      );
    });
    await page.reload();
    const bar = query(q.navigation("Dot steps"))
      .link("Install")
      .locator(".ui-toc-link-bar");
    await test.expect(bar).toHaveAttribute("style", /--nav-bar-top/);
    const getRuns = () => {
      return page.evaluate(() => {
        return "rangeRuns" in window ? window.rangeRuns : null;
      });
    };
    // The end of the range leaves its start, which stays in place.
    await test.expect.poll(getRuns).toContain("--nav-bar-end");
    test.expect(await getRuns()).not.toContain("--nav-bar-start");
  });

  test("shows each marker only at the rows of its own list", async ({ q }) => {
    const expectMarker = async (
      nav: string,
      link: string,
      marker: "number" | "dot" | null,
    ) => {
      const row = query(q.navigation(nav)).link(link);
      const element = row.locator(".ui-toc-link-marker");
      await test.expect(element).toBeVisible({ visible: marker != null });
      if (!marker) return;
      // One element draws both markers, and only a number has content.
      const content = await element.evaluate((node) => {
        return getComputedStyle(node, "::before").content;
      });
      test.expect(content !== "none").toBe(marker === "number");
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

  test("measures dots that show after the first render", async ({ q }) => {
    const nav = q.navigation("Dots shown later");
    const dot = query(nav).link("Install").locator(".ui-toc-link-marker");
    await test.expect(dot).toBeHidden();
    await q.button("Show dots").click();
    await test.expect(dot).toBeVisible();
    // The fill reads the position of the dot, which only a visible dot has.
    await test.expect(dot).toHaveAttribute("style", /--nav-bar-top:\s*[1-9]/);
  });

  // https://github.com/ariakit/ariakit/pull/8858#discussion_r4934563997
  test("keeps the dots of the rows of a custom list with a marker", async ({
    q,
  }) => {
    const nav = q.navigation("Dots from a custom list");
    const dot = query(nav).link("Overview").locator(".ui-toc-link-marker");
    // The list element sets the marker in place of a TocList, so the table of
    // contents can't read it, and its rows keep their dots.
    await test.expect(dot).toBeVisible();
  });

  // https://github.com/ariakit/ariakit/pull/8858#discussion_r4934831246
  test("keeps the dots of the rows of a list with a marker in the children", async ({
    q,
  }) => {
    const nav = q.navigation("Dots from a list in the children");
    const dot = query(nav).link("Overview").locator(".ui-toc-link-marker");
    // With list={false}, the list in the children sets the marker, so the table
    // of contents can't read it, and its rows keep their dots.
    await test.expect(dot).toBeVisible();
  });
});
