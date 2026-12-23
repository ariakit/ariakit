import { expect, onTestFinished, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

const visible = "data-focus-visible";

test("moves the attribute to a focused child and back", async () => {
  const card = page.getByRole("group", { name: "Project card" });
  const open = page.getByRole("button", { name: "Open project" });

  await userEvent.keyboard("{Tab}");
  await expect.element(card).toHaveFocus();
  await expect.element(card).toHaveAttribute(visible, "true");

  await userEvent.keyboard("{Tab}");
  await expect.element(open).toHaveAttribute(visible, "true");
  await expect.element(card).not.toHaveAttribute(visible);

  await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
  await expect.element(card).toHaveAttribute(visible, "true");
  await expect.element(open).not.toHaveAttribute(visible);
});

test("shows focus-visible on a key press after a click on the parent", async () => {
  const card = page.getByRole("group", { name: "Project card" });
  const open = page.getByRole("button", { name: "Open project" });

  // The card must be focus-visible before focus moves to its child.
  await userEvent.keyboard("{Tab}");
  await expect.element(card).toHaveAttribute(visible, "true");
  await userEvent.keyboard("{Tab}");
  await expect.element(open).toHaveAttribute(visible, "true");

  await card.click({ position: { x: 4, y: 4 } });
  await expect.element(card).toHaveFocus();
  await expect.element(open).not.toHaveAttribute(visible);

  await userEvent.keyboard("a");
  await expect.element(card).toHaveAttribute(visible, "true");
});

test("passes the attribute to the component in the render prop", async () => {
  await userEvent.keyboard("{Tab}{Tab}{Tab}");
  const status = page.getByRole("button", { name: "Focused by keyboard" });
  await expect.element(status).toHaveFocus();
  await expect.element(status).toHaveAttribute(visible, "true");

  await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
  await expect
    .element(page.getByRole("button", { name: "Not focused" }))
    .not.toHaveAttribute(visible);
});

test("does not show focus-visible on a link that is disabled", async () => {
  const link = page.getByRole("link", { name: "Archive project" });
  await userEvent.keyboard("{Tab}{Tab}{Tab}{Tab}");
  await expect.element(link).toHaveAttribute(visible, "true");

  await userEvent.keyboard("{Enter}");
  await expect.element(link).toHaveAttribute("aria-disabled", "true");
  await expect.element(link).toHaveFocus();
  await expect.element(link).not.toHaveAttribute(visible);

  await userEvent.keyboard("a");
  // The attribute is added from a queued callback, so wait for it to run.
  await flushFrames();
  await expect.element(link).not.toHaveAttribute(visible);
});

test("does not show focus-visible after the key press turns off focusable", async () => {
  const leave = page.getByRole("button", { name: "Leave project" });
  // Focus moves with the mouse first, so only the key press can add the
  // attribute.
  await page.getByRole("group", { name: "Project card" }).click();
  (leave.element() as HTMLElement).focus();
  await expect.element(leave).toHaveFocus();
  await expect.element(leave).not.toHaveAttribute(visible);

  await userEvent.keyboard("{Enter}");
  await flushFrames();
  await expect.element(leave).not.toHaveAttribute(visible);
});

test("removes the attribute from a hidden link that got focus when it loaded", async () => {
  const load = page.getByRole("button", { name: "Load report" });
  const link = page.getByText("Open report", { exact: true });
  await userEvent.keyboard("{Tab}{Tab}{Tab}{Tab}{Tab}{Tab}");
  await expect.element(load).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(link).toHaveFocus();
  await expect.element(link).toHaveAttribute(visible, "true");

  // Some browsers don't fire blur events when the element that has focus
  // becomes hidden, but Chrome does.
  const stopEvent = (event: Event) => event.stopImmediatePropagation();
  window.addEventListener("focusout", stopEvent, true);
  onTestFinished(() => window.removeEventListener("focusout", stopEvent, true));

  await userEvent.keyboard("{Escape}");
  await expect.element(link).not.toBeVisible();
  await expect.element(link).not.toHaveAttribute(visible);
});
