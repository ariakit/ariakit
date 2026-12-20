import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("opens the full-height customize panel and applies a theme", async () => {
  const customize = page.getByRole("button", { name: "Customize" });
  await expect
    .element(page.getByRole("complementary", { name: "Customize" }))
    .not.toBeInTheDocument();
  await customize.click();
  await expect.element(customize).toHaveAttribute("aria-expanded", "true");
  const panel = page.getByRole("complementary", { name: "Customize" });
  await expect.element(panel).toBeVisible();
  // The panel belongs to the outer shell, so it spans the page header too.
  const panelBox = getBox(panel);
  const headerBox = getBox(page.getByRole("banner"));
  expect(panelBox.y).toBeLessThanOrEqual(headerBox.y);
  const density = page.getByRole("radiogroup", { name: "Density" });
  await density.getByRole("radio", { name: "Compact" }).click();
  await expect
    .element(density.getByRole("radio", { name: "Compact" }))
    .toHaveAttribute("aria-checked", "true");
  // The draft applies only after Apply.
  await expect.element(page.getByRole("main")).toHaveStyle("font-size: 16px");
  await panel.getByRole("button", { name: "Apply" }).click();
  await expect.element(customize).toHaveAttribute("aria-expanded", "false");
  await expect.element(panel).not.toBeInTheDocument();
  await expect.element(page.getByRole("main")).toHaveStyle("font-size: 14px");
  await customize.click();
  await expect
    .element(density.getByRole("radio", { name: "Compact" }))
    .toHaveAttribute("aria-checked", "true");
});

test("closing the customize panel discards the draft", async () => {
  const customize = page.getByRole("button", { name: "Customize" });
  await customize.click();
  const density = page.getByRole("radiogroup", { name: "Density" });
  await density.getByRole("radio", { name: "Compact" }).click();
  await customize.click();
  await expect.element(customize).toHaveAttribute("aria-expanded", "false");
  await expect
    .element(page.getByRole("complementary", { name: "Customize" }))
    .not.toBeInTheDocument();
  await customize.click();
  await expect
    .element(
      page
        .getByRole("radiogroup", { name: "Density" })
        .getByRole("radio", { name: "Comfortable" }),
    )
    .toHaveAttribute("aria-checked", "true");
  await expect.element(page.getByRole("main")).toHaveStyle("font-size: 16px");
});

test("keeps the customize button visible while the panel is open", async () => {
  // The open panel makes the nested shell narrower than 48rem at this width,
  // but the panel and its button follow the width of the outer shell.
  await page.viewport(900, 800);
  const customize = page.getByRole("button", { name: "Customize" });
  await customize.click();
  const panel = page.getByRole("complementary", { name: "Customize" });
  await expect.element(panel).toBeVisible();
  // The fold ends when the column reaches the width of the panel.
  await expect
    .element(panel.element().parentElement)
    .toHaveStyle("width: 320px");
  await expect.element(customize).toBeVisible();
  await customize.click();
  await expect
    .element(page.getByRole("complementary", { name: "Customize" }))
    .not.toBeInTheDocument();
});

test("shows the main header while the customize panel narrows the page", async () => {
  // The main header shows below the 6xl width of the nested shell. At this
  // width, only the open panel makes the nested shell narrower than that.
  await page.viewport(1300, 800);
  const breadcrumb = page.getByRole("navigation", { name: "Breadcrumb" });
  await expect.element(breadcrumb).not.toBeInTheDocument();
  await page.getByRole("button", { name: "Customize" }).click();
  await expect
    .element(page.getByRole("complementary", { name: "Customize" }))
    .toBeVisible();
  await expect.element(breadcrumb).toBeVisible();
});
