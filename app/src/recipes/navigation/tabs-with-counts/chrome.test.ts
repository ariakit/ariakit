import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getHoverBoxOpacity } from "#app/sandbox/ariakit-ui-glider/browser.test-helper.ts";
import { addStyle } from "#app/test-utils/browser.ts";

// While the hover box travels, copies of the tabs under it show their content.
// The copies of the current tab keep its current state and its bar.
test("keeps the current tab in its state while the hover box leaves it", async () => {
  // A long travel keeps the copies long enough to read them. The glider takes
  // its travel time from an element around the navigation.
  addStyle(":root { --glider-duration: 3s; }");
  const nav = page.getByRole("navigation", { name: "Repository" });
  const code = nav.getByRole("link", { name: "Code" });
  const issues = nav.getByRole("link", { name: "Issues 128" });
  await expect.element(code).toHaveAttribute("aria-current", "page");
  await code.hover();
  await expect.poll(() => getHoverBoxOpacity(code)).toBe("1");
  await issues.hover();
  await expect.element(code).toHaveAttribute("data-glider-masked");
  // The copies are presentation, so this probe reads them from the DOM. The bar
  // shows only on a current link.
  const node = page.getByRole("navigation", { name: "Repository" }).element();
  const elements = node.querySelectorAll(".ui-glider-copy");
  const copies = Array.from(elements)
    .filter((copy) => copy.textContent === "Code")
    .map((copy) => {
      const bar = copy.querySelector(".ui-nav-link-bar");
      return {
        selected: copy.getAttribute("data-selected"),
        bar: bar && getComputedStyle(bar).display,
      };
    });
  // An idle copy behind the box and a copy in the hover state in its window.
  expect(copies).toEqual([
    { selected: "true", bar: "block" },
    { selected: "true", bar: "block" },
  ]);
});

// The tabs size to their text, so a heavier current tab would push the tabs
// after it unless its label reserves the heavier width.
test("keeps the tab widths when another tab becomes current", async () => {
  const nav = page.getByRole("navigation", { name: "Repository" });
  const getWidths = () =>
    nav
      .getByRole("link")
      .elements()
      .map((element) => element.getBoundingClientRect().width);
  const codeLabel = nav.getByText("Code");
  const pullRequestsLabel = nav.getByText("Pull requests");
  await expect.element(codeLabel).not.toHaveStyle("font-weight: 400");
  await expect.element(pullRequestsLabel).toHaveStyle("font-weight: 400");
  const widths = getWidths();
  const pullRequests = nav.getByRole("link", { name: "Pull requests 14" });
  await pullRequests.click();
  await expect.element(pullRequests).toHaveAttribute("aria-current", "page");
  await expect.element(pullRequestsLabel).not.toHaveStyle("font-weight: 400");
  await expect.element(codeLabel).toHaveStyle("font-weight: 400");
  expect(getWidths()).toEqual(widths);
});
