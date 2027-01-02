import { isSafari } from "@ariakit/utils";
import { beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

const remove = page.getByRole("button", { name: "Empty trash" });
const confirm = page.getByRole("button", { name: "Delete 3 files?" });
const deleted = page.getByRole("button", { name: "Deleted" });
const status = page.getByRole("status");

beforeEach(async () => {
  if (!isSafari()) return;
  // Safari skips a button without this attribute on Tab, and Ariakit adds it in
  // an effect after the first render.
  await expect.element(remove).toHaveAttribute("tabindex", "0");
});

test("deletes on the second press and stays in place", async () => {
  await expect.element(status).toHaveTextContent("3 files");
  await userEvent.tab();
  const box = getBox(remove).toJSON();
  await userEvent.keyboard("{Enter}");
  await expect.element(confirm).toHaveFocus();
  await expect.element(status).toHaveTextContent("Press again to confirm");
  expect(getBox(confirm).toJSON()).toEqual(box);
  await userEvent.keyboard("{Enter}");
  await expect.element(deleted).toHaveAttribute("aria-disabled", "true");
  await expect.element(deleted).toHaveFocus();
  await expect.element(status).toHaveTextContent("3 files deleted");
  await expect.element(page.getByText("The trash is empty.")).toBeVisible();
  await expect.element(page.getByRole("list")).toHaveLength(0);
  expect(getBox(deleted).toJSON()).toEqual(box);
});

test("doesn't delete on a double click", async () => {
  await remove.dblClick();
  await expect.element(confirm).toBeVisible();
  await expect.element(status).toHaveTextContent("Press again to confirm");
});

test("doesn't delete while a key is held", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{Enter>5/}");
  await expect.element(confirm).toHaveFocus();
  await expect.element(status).toHaveTextContent("Press again to confirm");
});

test("lets a held Tab key go past the button", async () => {
  const next = document.createElement("button");
  next.textContent = "Next";
  // Safari skips a button without it.
  next.tabIndex = 0;
  document.body.append(next);
  onTestFinished(() => next.remove());
  await userEvent.keyboard("{Tab>2/}");
  await expect
    .element(page.getByRole("button", { name: "Next" }))
    .toHaveFocus();
});

test("uses Escape only while it asks", async () => {
  const used: boolean[] = [];
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    used.push(event.defaultPrevented);
  };
  document.addEventListener("keydown", onKeyDown);
  onTestFinished(() => document.removeEventListener("keydown", onKeyDown));
  await remove.click();
  await expect.element(confirm).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.element(remove).toBeVisible();
  await userEvent.keyboard("{Escape}");
  // A dialog around the button closes only with the second one.
  expect(used).toEqual([true, false]);
});

test("goes back on Escape and when the focus leaves", async () => {
  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  await expect.element(confirm).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(remove).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(confirm).toHaveFocus();
  confirm.element().blur();
  await expect.element(status).toHaveTextContent("3 files");
  await expect.element(remove).toBeVisible();
});

test("goes back after 5 seconds", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  await remove.click();
  await expect.element(confirm).toBeVisible();
  // Waiting for a state moves the fake timers a little too, so stay well below
  // the 5 seconds here.
  await vi.advanceTimersByTimeAsync(3500);
  await expect.element(confirm).toBeVisible();
  await vi.advanceTimersByTimeAsync(1500);
  await expect.element(remove).toBeVisible();
  await expect.element(status).toHaveTextContent("3 files");
});
