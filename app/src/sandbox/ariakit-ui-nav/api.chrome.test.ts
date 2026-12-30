import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { setChecked } from "#app/test-utils/browser.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("keeps anchor props, events, and refs on a wrapped link", async () => {
  const nav = page.getByRole("navigation", { name: "Link wrappers" });
  const link = nav.getByRole("link", { name: "Project overview" });
  await expect.element(nav.getByRole("listitem")).toHaveLength(3);
  await expect.element(link).toHaveAttribute("href", "#overview");
  await expect.element(link).toHaveAttribute("title", "Overview destination");
  await expect.element(link).toHaveClass("project-link");
  await expect
    .element(link.element().parentElement)
    .toHaveClass("project-item", { exact: true });
  await expect
    .element(
      nav.getByRole("link", { name: "Project activity" }).element()
        .parentElement,
    )
    .toHaveClass("custom-item", { exact: true });
  await expect
    .element(
      nav.getByRole("link", { name: "Project members" }).element()
        .parentElement,
    )
    .toHaveProperty("tagName", "LI");
  await page.getByRole("button", { name: "Focus project overview" }).click();
  await expect.element(link).toHaveFocus();
  await link.click();
  await expect
    .element(page.getByText("Last activated element: A"))
    .toBeVisible();
  await expect
    .element(
      page
        .getByRole("navigation", { name: "Single link" })
        .getByRole("listitem"),
    )
    .toHaveLength(0);
});

test("lets links take, omit, or replace the navigation bar", async () => {
  const nav = page.getByRole("navigation", { name: "Bar overrides" });
  const getBar = (name: string) =>
    nav.getByRole("link", { name }).getByCss(":scope > .ui-bar");
  // Positive when the bar sits after the link's center.
  const getSide = (name: string) => {
    const bar = getBox(getBar(name));
    const link = getBox(nav.getByRole("link", { name }));
    return bar.x - link.x - link.width / 2;
  };
  await expect.element(getBar("Default bar")).toBeVisible();
  await expect
    .element(getBar("Default bar"))
    .toHaveAttribute("aria-hidden", "true");
  await expect
    .element(getBar("Default bar"))
    .not.toHaveClass("ui-nav-link-bar--side-end");
  await expect.poll(() => getSide("Default bar")).toBeLessThan(0);
  await expect.element(getBar("No bar")).toHaveLength(0);
  await expect.element(getBar("Element bar")).toBeVisible();
  await expect
    .element(getBar("Element bar"))
    .toHaveClass("ui-nav-link-bar--side-end");
  await expect.poll(() => getSide("Element bar")).toBeGreaterThan(0);
  // Toggling the bar keeps the link's children mounted.
  const slot = nav
    .getByRole("link", { name: "Default bar" })
    .getByCss(".ui-slot-frame-slot")
    .element();
  await setChecked(page.getByRole("checkbox", { name: "Show bars" }), false);
  await expect.element(getBar("Default bar")).toHaveLength(0);
  await setChecked(page.getByRole("checkbox", { name: "Show bars" }), true);
  await expect.element(getBar("Default bar")).toBeVisible();
  expect(slot.isConnected).toBe(true);
  const recipe = page
    .getByRole("navigation", { name: "Recipe bar" })
    .getByRole("link", { name: "Recipe link" });
  await expect.element(recipe).toHaveAccessibleName("Recipe link");
  await expect.element(recipe.getByCss(".ui-bar")).toBeVisible();
  for (const [name, text] of [
    ["Wrapped bar", "Brand link"],
    ["Inset recipe bar", "Inset recipe link"],
  ] as const) {
    const link = page
      .getByRole("navigation", { name })
      .getByRole("link", { name: text });
    const bar = link.getByCss(".ui-bar");
    await expect.element(bar).toBeVisible();
    const marker = getBox(bar);
    expect(marker.width).toBe(10);
    expect(getBox(link.getByText(text)).x).toBeGreaterThan(
      marker.x + marker.width,
    );
  }
});
