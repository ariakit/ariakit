import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("hides the marks beside the hovered button only when the gap is small", async () => {
  const trail = page.getByRole("navigation", { name: "Breadcrumb" });
  const before = trail.getByCss("li[aria-hidden]").nth(0);
  const after = trail.getByCss("li[aria-hidden]").nth(1);
  const button = page.getByRole("button", { name: "Show 3 more steps" });
  await button.hover();
  await expect.element(before).toHaveStyle("opacity: 0");
  await expect.element(after).toHaveStyle("opacity: 0");
  // $gap sets this property, and a wider gap leaves room for the surface.
  trail.element().style.setProperty("--breadcrumb-gap", "1rem");
  await expect.element(before).toHaveStyle("opacity: 1");
  await expect.element(after).toHaveStyle("opacity: 1");
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
});

test("shows a surface and hides the marks beside the expanded button only when the gap is small", async () => {
  const trail = page.getByRole("navigation", { name: "Breadcrumb" });
  const before = trail.getByCss("li[aria-hidden]").nth(0);
  const after = trail.getByCss("li[aria-hidden]").nth(1);
  const farther = trail.getByCss("li[aria-hidden]").nth(2);
  const button = page.getByRole("button", { name: "Show 3 more steps" });
  const restBackground = getComputedStyle(button.element()).backgroundColor;
  await button.click();
  await expect.element(button).toHaveAttribute("aria-expanded", "true");
  // Without the pointer on the button, only the open state can explain the
  // surface and the hidden marks.
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect
    .poll(() =>
      getComputedStyle(button.element()).getPropertyValue("background-color"),
    )
    .not.toBe(restBackground);
  await expect.element(before).toHaveStyle("opacity: 0");
  await expect.element(after).toHaveStyle("opacity: 0");
  await expect.element(farther).toHaveStyle("opacity: 1");
  // A wider gap leaves room for the surface, so the marks return.
  trail.element().style.setProperty("--breadcrumb-gap", "1rem");
  await expect.element(before).toHaveStyle("opacity: 1");
  await expect.element(after).toHaveStyle("opacity: 1");
  trail.element().style.removeProperty("--breadcrumb-gap");
  await userEvent.keyboard("{Escape}");
  await expect.element(button).toHaveAttribute("aria-expanded", "false");
  // Escape returns focus to the button with a ring, which also hides the marks,
  // so move focus away before checking the closed state.
  button.element().blur();
  await expect
    .poll(() =>
      getComputedStyle(button.element()).getPropertyValue("background-color"),
    )
    .toBe(restBackground);
  await expect.element(before).toHaveStyle("opacity: 1");
  await expect.element(after).toHaveStyle("opacity: 1");
});

test("keeps the surface when the pointer returns to the expanded button", async () => {
  const button = page.getByRole("button", { name: "Show 3 more steps" });
  // $selectedOffset sets this property. The recipe's value equals the hover
  // offset, so a stronger one is what tells the two surfaces apart.
  button.element().style.setProperty("--selected-offset", "0.12");
  await button.click();
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect.element(button).toHaveAttribute("aria-expanded", "true");
  const expandedBackground = getComputedStyle(button.element()).backgroundColor;
  await button.hover();
  await expect
    .poll(() =>
      getComputedStyle(button.element()).getPropertyValue("background-color"),
    )
    .toBe(expandedBackground);
});

test("paints the push of the expanded button and ignores an inherited one", async () => {
  const trail = page.getByRole("navigation", { name: "Breadcrumb" });
  const button = page.getByRole("button", { name: "Show 3 more steps" });
  await button.click();
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect.element(button).toHaveAttribute("aria-expanded", "true");
  const expandedBackground = getComputedStyle(button.element()).backgroundColor;
  // Computed styles update on read and the button has no background transition,
  // so this unchanged color needs no wait.
  trail.element().style.setProperty("--selected-push", "0.2");
  await expect
    .poll(() =>
      getComputedStyle(button.element()).getPropertyValue("background-color"),
    )
    .toBe(expandedBackground);
  // $selectedPush sets this property on the button itself.
  button.element().style.setProperty("--selected-push", "0.2");
  await expect
    .poll(() =>
      getComputedStyle(button.element()).getPropertyValue("background-color"),
    )
    .not.toBe(expandedBackground);
});

test("reveals the hidden steps and returns focus on Escape", async () => {
  const button = page.getByRole("button", { name: "Show 3 more steps" });
  await expect
    .element(page.getByRole("link", { name: "Engineering" }))
    .not.toBeInTheDocument();
  await button.click();
  const hidden = page.getByRole("navigation", { name: "More steps" });
  await expect
    .element(hidden.getByRole("link", { name: "Engineering" }))
    .toBeVisible();
  await expect
    .element(hidden.getByRole("link", { name: "Platform team" }))
    .toBeVisible();
  await expect
    .element(hidden.getByRole("link", { name: "Observability" }))
    .toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("link", { name: "Engineering" }))
    .not.toBeInTheDocument();
  await expect.element(button).toHaveFocus();
});
