import { invariant } from "@ariakit/utils";
import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// Records the elements that join or leave the children of an element until the
// returned function runs. A portal used to add a placeholder element in place
// and remove it before the next frame, so the rendered page never shows it.
function recordChildChanges(element: Element) {
  const changes: string[] = [];
  const collect = (records: MutationRecord[]) => {
    for (const record of records) {
      for (const node of Array.from(record.addedNodes)) {
        changes.push(`added ${node.nodeName}`);
      }
      for (const node of Array.from(record.removedNodes)) {
        changes.push(`removed ${node.nodeName}`);
      }
    }
  };
  const observer = new MutationObserver(collect);
  observer.observe(element, { childList: true });
  return () => {
    collect(observer.takeRecords());
    observer.disconnect();
    return changes;
  };
}

function getShell() {
  const shell = page.getByRole("main").element().parentElement;
  invariant(shell, "The main area must be in the shell");
  return shell;
}

test("opens a modal dialog without adding elements to the shell", async () => {
  const stopRecording = recordChildChanges(getShell());
  await page.getByRole("button", { name: "Invite people" }).click();
  await expect
    .element(page.getByRole("dialog", { name: "Invite people" }))
    .toBeVisible();
  expect(stopRecording()).toEqual([]);
});

test("opens a popover in a portal without adding elements to the shell", async () => {
  const stopRecording = recordChildChanges(getShell());
  await page.getByRole("button", { name: "Notifications" }).click();
  await expect
    .element(page.getByRole("dialog", { name: "Notifications" }))
    .toBeVisible();
  expect(stopRecording()).toEqual([]);
});

test("opens a dialog from a plain button again without adding elements to the shell", async () => {
  // The first open finds no disclosure element, so it uses the placeholder. The
  // dialog then knows the button that opened it.
  await page.getByRole("button", { name: "Help" }).click();
  await expect
    .element(page.getByRole("dialog", { name: "Help" }))
    .toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("dialog", { name: "Help" }))
    .not.toBeInTheDocument();
  const stopRecording = recordChildChanges(getShell());
  await page.getByRole("button", { name: "Help" }).click();
  await expect
    .element(page.getByRole("dialog", { name: "Help" }))
    .toBeVisible();
  expect(stopRecording()).toEqual([]);
});
