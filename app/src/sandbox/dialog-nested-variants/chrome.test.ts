import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import {
  expectActive,
  expectInactive,
  expectScrollLocked,
  expectScrollRestored,
  openDialog,
  variants,
} from "./browser.test-helper.ts";
import { setScrollbar } from "./scrollbar.test-helper.ts";

function expectGutterLock(locked: boolean) {
  const { documentElement: html, body } = document;
  expect(html.style.scrollbarGutter).toBe(locked ? "stable" : "");
  expect(html.style.overflowX).toBe(locked ? "hidden" : "");
  expect(html.style.overflowY).toBe(locked ? "hidden" : "");
  expect(html.style.getPropertyValue("--scrollbar-width")).toBe("");
  expect(body.style.overflowY).toBe("");
  expect(body.style.paddingRight).toBe("");
}

test("show dialog and hide with escape", async () => {
  setScrollbar();
  await expect
    .element(page.getByRole("dialog", { name: "Dialog" }))
    .not.toBeInTheDocument();
  expectGutterLock(false);
  const dialog = await openDialog("Open dialog", "Dialog");
  await expect
    .element(page.getByRole("button", { name: "Close" }))
    .toHaveFocus();
  expectGutterLock(true);
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("button", { name: "Open dialog" }))
    .toHaveFocus();
  expectGutterLock(false);
});

test("fall back to body padding without scrollbar-gutter support", async () => {
  setScrollbar({ gutter: false });
  const { documentElement: html, body } = document;
  const dialog = await openDialog("Open dialog", "Dialog");
  expect(html.style.getPropertyValue("--scrollbar-width")).toBe("16px");
  expect(html.style.scrollbarGutter).toBe("");
  // The page scrolls through the body, so only the body needs a lock.
  expect(html.style.overflowY).toBe("");
  await expect
    .element(body)
    .toHaveStyle({ overflowY: "hidden", paddingRight: "16px" });
  await userEvent.keyboard("{Escape}");
  await expect.element(dialog).not.toBeInTheDocument();
  expect(html.style.getPropertyValue("--scrollbar-width")).toBe("");
  expect(body.style.overflowY).toBe("");
  expect(body.style.paddingRight).toBe("");
});

async function expectCloseFocus(name: string) {
  const dialog = page.getByRole("dialog", { name });
  await expect
    .element(dialog.getByRole("button", { name: "Close" }))
    .toHaveFocus();
}

async function checkReverseTab(name: string) {
  // A modal lets Tab reach browser chrome. Shift+Tab can focus the browser
  // before it re-enters the dialog, but never a control behind the modal.
  const dialog = page.getByRole("dialog", { name }).element();
  const expectNoFocusBehind = () => {
    const active = document.activeElement;
    expect(active === document.body || dialog.contains(active)).toBe(true);
  };
  await userEvent.tab({ shift: true });
  expectNoFocusBehind();
  await userEvent.tab();
  // The tester iframe can be a separate stop when focus re-enters the page. The
  // browser can also move focus after the key press ends, so let that focus
  // land before each check, and press Tab again only while the page has no
  // focus.
  await expect
    .poll(async () => {
      await flushFrames();
      expectNoFocusBehind();
      if (document.activeElement !== document.body) return true;
      await userEvent.tab();
      return false;
    })
    .toBe(true);
  await expectCloseFocus(name);
}

for (const name of ["nested", "sibling"]) {
  for (const type of [...variants, " no backdrop"]) {
    test(`hide ${name}${type} dialog by pressing Escape`, async () => {
      setScrollbar();
      const middle = `${name}${type}`;
      const last = `${middle} ${name}`;
      const first = await openDialog("Open dialog", "Dialog");
      const second = await openDialog(middle);
      await expectInactive(first);
      await expectCloseFocus(middle);
      expectGutterLock(true);
      if (type.startsWith(" no portal")) {
        if (name === "nested") {
          await expect.element(first).toHaveAttribute("role", "none");
        }
        await checkReverseTab(middle);
      }

      const third = await openDialog(last);
      await expectInactive(first);
      await expectInactive(second);
      await expectActive(third);
      await expectCloseFocus(last);
      expectGutterLock(true);
      if (type === " no portal") {
        if (name === "nested") {
          await expect.element(second).toHaveAttribute("role", "none");
        }
        await checkReverseTab(last);
      }
      await expectScrollLocked();

      await userEvent.keyboard("{Escape}");
      await expect.element(third).not.toBeVisible();
      if (type === " unmount") {
        await expect.element(third).not.toBeInTheDocument();
      }
      if (type === " no portal") {
        await expect
          .element(page.getByCss(`[data-backdrop="${third.id}"]`))
          .not.toBeVisible();
      }
      await expectInactive(first);
      await expectActive(second);
      await expect
        .element(page.getByRole("button", { name: last }))
        .toHaveFocus();
      expectGutterLock(true);
      await expectScrollLocked();

      await userEvent.keyboard("{Escape}");
      await expect.element(second).not.toBeVisible();
      if (type === " unmount") {
        await expect.element(second).not.toBeInTheDocument();
      }
      if (type === " no portal") {
        await expect
          .element(page.getByCss(`[data-backdrop="${second.id}"]`))
          .not.toBeVisible();
      }
      await expectActive(first);
      await expect
        .element(page.getByRole("button", { name: middle }))
        .toHaveFocus();
      expectGutterLock(true);
      await expectScrollLocked();

      await userEvent.keyboard("{Escape}");
      await expect.element(first).not.toBeInTheDocument();
      await expect
        .element(page.getByRole("button", { name: "Open dialog" }))
        .toHaveFocus();
      expectGutterLock(false);
      await expectScrollRestored();
    });
  }
}

for (const label of [
  "nested dismiss",
  "sibling dismiss",
  "sibling dismiss unmount",
]) {
  test(`show ${label} dialog and hide with escape`, async () => {
    setScrollbar();
    const last = `${label} ${label.startsWith("nested") ? "nested" : "sibling"}`;
    const first = await openDialog("Open dialog", "Dialog");
    const second = await openDialog(label);
    await expect.element(first).not.toBeVisible();
    await expectCloseFocus(label);
    expectGutterLock(true);

    const third = await openDialog(last);
    await expect.element(second).not.toBeVisible();
    if (label.endsWith("unmount")) {
      await expect.element(first).not.toBeInTheDocument();
      await expect.element(second).not.toBeInTheDocument();
    }
    await expectCloseFocus(last);
    expectGutterLock(true);
    await userEvent.keyboard("{Escape}");
    await expect.element(third).not.toBeVisible();
    if (label.endsWith("unmount")) {
      await expect.element(third).not.toBeInTheDocument();
    }
    await expect
      .element(page.getByRole("button", { name: "Open dialog" }))
      .toHaveFocus();
    expectGutterLock(false);
  });
}
