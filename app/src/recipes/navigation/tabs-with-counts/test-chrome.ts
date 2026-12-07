import { getHoverBoxOpacity } from "#app/sandbox/ariakit-ui-glider/test-helpers.ts";
import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ query, test }) => {
  // While the hover box travels, copies of the tabs under it show their
  // content. The copies of the current tab keep its current state and its bar.
  test("keeps the current tab in its state while the hover box leaves it", async ({
    page,
    q,
  }) => {
    // A long travel keeps the copies long enough to read them. The glider takes
    // its travel time from an element around the navigation.
    await page.addStyleTag({ content: ":root { --glider-duration: 3s; }" });
    const nav = query(q.navigation("Repository"));
    const code = nav.link("Code");
    const issues = nav.link("Issues 128");
    await test.expect(code).toHaveAttribute("aria-current", "page");
    await code.hover();
    await test.expect.poll(() => getHoverBoxOpacity(code)).toBe("1");
    await issues.hover();
    await test.expect(code).toHaveAttribute("data-glider-masked");
    // The copies are presentation, so this probe reads them from the DOM. The
    // bar shows only on a current link.
    const copies = await q.navigation("Repository").evaluate((node) => {
      const elements = node.querySelectorAll(".ui-glider-copy");
      return Array.from(elements)
        .filter((copy) => copy.textContent === "Code")
        .map((copy) => {
          const bar = copy.querySelector(".ui-nav-link-bar");
          return {
            selected: copy.getAttribute("data-selected"),
            bar: bar && getComputedStyle(bar).display,
          };
        });
    });
    // An idle copy behind the box and a copy in the hover state in its window.
    test.expect(copies).toEqual([
      { selected: "true", bar: "block" },
      { selected: "true", bar: "block" },
    ]);
  });

  // The tabs size to their text, so a heavier current tab would push the tabs
  // after it unless its label reserves the heavier width.
  test("keeps the tab widths when another tab becomes current", async ({
    q,
  }) => {
    const nav = query(q.navigation("Repository"));
    const getWidths = () =>
      nav
        .link()
        .evaluateAll((elements) =>
          elements.map((element) => element.getBoundingClientRect().width),
        );
    const codeLabel = nav.text("Code");
    const pullRequestsLabel = nav.text("Pull requests");
    await test.expect(codeLabel).not.toHaveCSS("font-weight", "400");
    await test.expect(pullRequestsLabel).toHaveCSS("font-weight", "400");
    const widths = await getWidths();
    const pullRequests = nav.link("Pull requests 14");
    await pullRequests.click();
    await test.expect(pullRequests).toHaveAttribute("aria-current", "page");
    await test.expect(pullRequestsLabel).not.toHaveCSS("font-weight", "400");
    await test.expect(codeLabel).toHaveCSS("font-weight", "400");
    test.expect(await getWidths()).toEqual(widths);
  });
});
