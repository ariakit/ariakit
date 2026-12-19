import { expect, test } from "vitest";
import { page } from "vitest/browser";

// Each popover has an explicit anchor, so the disclosure element isn't used for
// positioning. The preserveTabOrder feature, its remaining consumer, takes
// effect only on non-modal portals, so disclosure element updates must not
// re-render a modal popover, a plain non-portaled popover, or a portal with
// preserveTabOrder disabled.
test.each([
  {
    label: "Modal",
    name: "a modal popover when the disclosure element changes",
  },
  {
    label: "Plain",
    name: "a plain popover when the disclosure element changes",
  },
  {
    label: "No tab order",
    name: "a portaled popover when preserveTabOrder is disabled",
  },
])("does not re-render $name", async ({ label }) => {
  await page.getByRole("button", { name: `Toggle ${label} popover` }).click();
  await expect.element(page.getByRole("dialog")).toBeVisible();

  const popoverRenders = page.getByRole("status", {
    name: `${label} popover renders`,
  });
  const disclosureElementRenders = page.getByRole("status", {
    name: `${label} disclosure element renders`,
  });

  // The first click also moves focus into the button, which updates one-time
  // focus state, so sample the render counts only after that settles.
  await page
    .getByRole("button", { name: `Set ${label} disclosure element` })
    .click();

  const previousPopoverRenders = popoverRenders.element().textContent;
  const previousDisclosureElementRenders =
    disclosureElementRenders.element().textContent;

  await page
    .getByRole("button", { name: `Set ${label} disclosure element` })
    .click();

  expect(disclosureElementRenders.element().textContent).not.toBe(
    previousDisclosureElementRenders,
  );
  expect(popoverRenders.element().textContent).toBe(previousPopoverRenders);
});

// https://github.com/ariakit/ariakit/issues/3729
test("re-renders when the disclosure positioning fallback changes", async () => {
  await page.getByRole("button", { name: "Toggle Fallback popover" }).click();
  await expect.element(page.getByRole("dialog")).toBeVisible();

  const popoverRenders = page.getByRole("status", {
    name: "Fallback popover renders",
  });
  await page
    .getByRole("button", { name: "Set Fallback disclosure element" })
    .click();
  const previousPopoverRenders = popoverRenders.element().textContent;

  await page
    .getByRole("button", { name: "Set Fallback disclosure element" })
    .click();

  expect(popoverRenders.element().textContent).not.toBe(previousPopoverRenders);
});
