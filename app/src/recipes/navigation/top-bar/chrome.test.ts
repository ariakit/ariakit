import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// The links size to their text, so a heavier current link would push the links
// after it unless its label reserves the heavier width.
test("keeps the link widths when another link becomes current", async () => {
  const nav = page.getByRole("navigation", { name: "Main" });
  const getWidths = () =>
    nav
      .getByRole("link")
      .elements()
      .map((element) => element.getBoundingClientRect().width);
  const overviewLabel = nav.getByText("Overview");
  const projectsLabel = nav.getByText("Projects");
  await expect.element(overviewLabel).not.toHaveStyle("font-weight: 400");
  await expect.element(projectsLabel).toHaveStyle("font-weight: 400");
  const widths = getWidths();
  const projects = nav.getByRole("link", { name: "Projects" });
  await projects.click();
  await expect.element(projects).toHaveAttribute("aria-current", "page");
  await expect.element(projectsLabel).not.toHaveStyle("font-weight: 400");
  await expect.element(overviewLabel).toHaveStyle("font-weight: 400");
  expect(getWidths()).toEqual(widths);
});

test("keeps the current link still while pressed", async () => {
  const nav = page.getByRole("navigation", { name: "Main" });
  const getScale = (name: string) =>
    getComputedStyle(nav.getByRole("link", { name }).element()).scale;
  const press = async (name: string) => {
    await userEvent.pointer({
      target: nav.getByRole("link", { name }),
      keys: "[MouseLeft>]",
    });
  };
  await press("Projects");
  await expect.poll(() => getScale("Projects")).not.toBe("none");
  await userEvent.pointer("[/MouseLeft]");
  await expect
    .element(nav.getByRole("link", { name: "Projects" }))
    .toHaveAttribute("aria-current", "page");
  await press("Projects");
  // The press scale eases in over 100ms, so the current link must stay at full
  // size past that.
  await new Promise((resolve) => setTimeout(resolve, 150));
  expect(getScale("Projects")).toBe("none");
  await userEvent.pointer("[/MouseLeft]");
});
