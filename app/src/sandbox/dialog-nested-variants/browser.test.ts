import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  expectActive,
  expectInactive,
  expectScrollLocked,
  expectScrollRestored,
  openDialog,
  variants,
} from "./browser.test-helper.ts";

async function clickOutside() {
  await userEvent.pointer({ coords: { x: 1, y: 1 }, keys: "[MouseLeft]" });
}

async function clickParent(parent: Element, child: Element) {
  const box = parent.getBoundingClientRect();
  const childBox = child.getBoundingClientRect();
  // The dialogs overlap. Find an exposed corner of the parent.
  const corners = [
    { x: box.left + 1, y: box.top + 1 },
    { x: box.right - 1, y: box.top + 1 },
    { x: box.left + 1, y: box.bottom - 1 },
    { x: box.right - 1, y: box.bottom - 1 },
  ];
  const point = corners.find(
    ({ x, y }) =>
      x < childBox.left ||
      x > childBox.right ||
      y < childBox.top ||
      y > childBox.bottom,
  );
  if (!point) throw new Error("The parent dialog has no exposed corner.");
  await userEvent.pointer({ coords: point, keys: "[MouseLeft]" });
}

for (const name of ["nested", "sibling"]) {
  for (const type of variants) {
    test(`hide ${name}${type} dialog by clicking outside`, async () => {
      const first = await openDialog("Open dialog", "Dialog");
      const second = await openDialog(`${name}${type}`);
      const third = await openDialog(`${name}${type} ${name}`);
      await expectInactive(first);
      await expectInactive(second);
      await expectActive(third);
      await expectScrollLocked();

      await clickOutside();
      await expect.element(third).not.toBeVisible();
      await expectInactive(first);
      await expectActive(second);
      await expectScrollLocked();

      await clickOutside();
      await expect.element(second).not.toBeVisible();
      await expectActive(first);
      await expectScrollLocked();

      await clickOutside();
      await expect.element(first).not.toBeVisible();
      await expect
        .element(page.getByRole("button", { name: "Open dialog" }))
        .not.toHaveFocus();
      await expectScrollRestored();
    });
  }

  test(`hide all ${name} no backdrop dialogs by clicking outside`, async () => {
    const first = await openDialog("Open dialog", "Dialog");
    const second = await openDialog(`${name} no backdrop`);
    await expectInactive(first);
    await expect
      .element(
        page
          .getByRole("dialog", { name: `${name} no backdrop` })
          .getByRole("button", { name: "Close" }),
      )
      .toHaveFocus();
    const third = await openDialog(`${name} no backdrop ${name}`);
    await expectInactive(first);
    await expectInactive(second);
    await expectActive(third);
    await expect
      .element(
        page
          .getByRole("dialog", { name: `${name} no backdrop ${name}` })
          .getByRole("button", { name: "Close" }),
      )
      .toHaveFocus();
    await expectScrollLocked();

    await clickOutside();
    await expect.element(first).not.toBeInTheDocument();
    await expect.element(second).not.toBeVisible();
    await expect.element(third).not.toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Open dialog" }))
      .not.toHaveFocus();
    await expectScrollRestored();
  });

  test(`hide only the topmost ${name} no backdrop dialog by clicking on the parent dialog`, async () => {
    const first = await openDialog("Open dialog", "Dialog");
    const second = await openDialog(`${name} no backdrop`);
    const third = await openDialog(`${name} no backdrop ${name}`);
    await expect.element(first).toBeVisible();
    await expect.element(second).toBeVisible();
    await clickParent(second, third);
    await expect.element(third).not.toBeVisible();
    await expect.element(first).toBeVisible();
    await expectActive(second);
    await clickParent(first, second);
    await expect.element(second).not.toBeVisible();
    await expectActive(first);
  });
}

for (const label of [
  "nested dismiss animated",
  "sibling dismiss animated",
  "sibling dismiss animated unmount",
]) {
  test(label, async () => {
    const first = await openDialog("Open dialog", "Dialog");
    const second = await openDialog(label);
    await expect.element(first).not.toBeVisible();
    await expectScrollLocked();
    const third = await openDialog(
      `${label} ${label.startsWith("nested") ? "nested" : "sibling"}`,
    );
    await expect.element(second).not.toBeVisible();
    await expectScrollLocked();
    await userEvent.keyboard("{Escape}");
    await expect
      .element(page.getByRole("button", { name: "Open dialog" }))
      .toHaveFocus();
    await expect.element(third).not.toBeVisible();
    await expectScrollRestored();
  });
}
