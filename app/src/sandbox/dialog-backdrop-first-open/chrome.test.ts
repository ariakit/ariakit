import { expect, onTestFinished, test } from "vitest";
import { page } from "vitest/browser";

const backdrop = page.getByCss(".invite-backdrop");

test("renders the backdrop when the dialog first opens, and keeps it", async () => {
  const disclosure = page.getByRole("button", { name: "Invite people" });
  const dialog = page.getByRole("dialog", { name: "Invite people" });
  await expect.element(disclosure).toBeVisible();
  await expect.element(backdrop).not.toBeInTheDocument();

  await disclosure.click();
  await expect.element(dialog).toBeVisible();
  await expect.element(backdrop).toBeVisible();
  const element = backdrop.element();

  await page.getByRole("button", { name: "Close" }).click();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(backdrop).toHaveAttribute("hidden");

  await disclosure.click();
  await expect.element(backdrop).toBeVisible();
  expect(backdrop.element()).toBe(element);
});

test("runs the enter transition of the backdrop when the dialog first opens", async () => {
  const transitions: string[] = [];
  const onTransitionEnd = (event: TransitionEvent) => {
    if (event.target !== backdrop.query()) return;
    transitions.push(event.propertyName);
  };
  document.addEventListener("transitionend", onTransitionEnd);
  onTestFinished(() => {
    document.removeEventListener("transitionend", onTransitionEnd);
  });

  await page.getByRole("button", { name: "Invite people" }).click();

  await expect.poll(() => transitions).toEqual(["opacity"]);
  await expect.element(backdrop).toHaveStyle({ opacity: "1" });
});

test("renders the backdrop of a dialog that is visible without being open", async () => {
  await expect
    .element(page.getByRole("dialog", { name: "Maintenance on Sunday" }))
    .toBeVisible();
  await expect.element(page.getByCss(".notice-backdrop")).toBeVisible();
});
