import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { selectScenario } from "./browser.test-helper.ts";

test("renders the docs page as one banner, one main, one contentinfo and labelled navigations", async () => {
  await expect.element(page.getByRole("banner")).toBeInTheDocument();
  await expect
    .element(page.getByRole("main"))
    .toContainElement(page.getByRole("heading", { name: "Shell", level: 1 }));
  await expect.element(page.getByRole("contentinfo")).toBeInTheDocument();
  await expect
    .element(page.getByRole("navigation", { name: "Documentation" }))
    .toBeInTheDocument();
  await expect
    .element(
      page.getByRole("navigation", {
        name: "On this page",
        includeHidden: true,
      }),
    )
    .toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/7532
test("keeps a consumer toggle in step with the sidebar open attribute and panel id", async () => {
  const toggle = page.getByRole("button", { name: "Toggle sidebar" });
  const body = page.getByRole("navigation", {
    name: "Documentation",
    includeHidden: true,
  });
  await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
  await expect
    .element(toggle)
    .toHaveAttribute("aria-controls", body.element().id);
  await expect.element(body).toHaveAttribute("data-open", "");
  await expect.element(body).not.toHaveAttribute("open");
  await toggle.click();
  await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
  await expect.element(body).not.toHaveAttribute("data-open");
  await toggle.click();
  await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
  await expect.element(body).toHaveAttribute("data-open", "");
});

// https://github.com/ariakit/ariakit/issues/7532
test("opens the table of contents from its own toggle without touching the navigation", async () => {
  const contents = page.getByRole("navigation", {
    name: "On this page",
    includeHidden: true,
  });
  await expect.element(contents).not.toHaveAttribute("data-open");
  await page.getByRole("button", { name: "Toggle table of contents" }).click();
  await expect.element(contents).toHaveAttribute("data-open", "");
  await expect
    .element(page.getByRole("navigation", { name: "Documentation" }))
    .toHaveAttribute("data-open", "");
});

// https://github.com/ariakit/ariakit/issues/7532
test("keeps an uncontrolled panel open, with no toggle", async () => {
  await selectScenario("static");
  await expect
    .element(page.getByRole("complementary", { name: "Sections" }))
    .toBeInTheDocument();
  await expect
    .element(page.getByRole("complementary", { name: "Sections" }))
    .toHaveAttribute("data-open", "");
  await expect
    .element(page.getByRole("button", { name: "Toggle sidebar" }))
    .not.toBeInTheDocument();
});

test("keeps a navigation sidebar as the only landmark around its Nav rows", async () => {
  const navigation = page.getByRole("navigation", { name: "Documentation" });
  await expect
    .element(navigation.getByRole("link", { name: "Introduction" }))
    .toBeInTheDocument();
  await expect.element(navigation.getByRole("navigation")).toHaveLength(0);
});

test("keeps Nav rows a navigation inside a complementary sidebar", async () => {
  await selectScenario("static");
  const sidebar = page.getByRole("complementary", { name: "Sections" });
  const rows = sidebar.getByRole("navigation");
  await expect
    .element(rows.getByRole("link", { name: "Profile" }))
    .toBeInTheDocument();
});

test("keeps one main landmark across nested shells", async () => {
  await selectScenario("nested");
  await expect.element(page.getByRole("main")).toHaveLength(1);
  const main = page.getByRole("main");
  await expect
    .element(main.getByText("Middle introduction"))
    .toBeInTheDocument();
  await expect
    .element(main.getByRole("navigation", { name: "Inner navigation" }))
    .toBeInTheDocument();
});
