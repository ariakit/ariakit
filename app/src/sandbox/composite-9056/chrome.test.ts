import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const nextKeys = [
  { key: "ArrowDown", next: /^notes\.txt/ },
  { key: "ArrowUp", next: /^invoice\.pdf/ },
];

for (const { key, next } of nextKeys) {
  // https://github.com/ariakit/ariakit/issues/9056
  test(`moves to the adjacent menu item with ${key} after the active one gets an ID`, async () => {
    await page.getByRole("button", { name: "Uploads" }).click();
    await expect.element(page.getByRole("menu")).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    const photo = page.getByRole("menuitem", { name: /^photo\.png/ });
    await expect.element(photo).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect.element(photo).toMatchTextContent("Uploaded");
    await expect.element(photo).toHaveFocus();
    await expect.element(photo).toHaveAttribute("data-active-item");
    await userEvent.keyboard(`{${key}}`);
    await expect
      .element(page.getByRole("menuitem", { name: next }))
      .toHaveFocus();
  });
}

// https://github.com/ariakit/ariakit/issues/9056
test("keeps the active option when it becomes the label that it creates", async () => {
  const combobox = page.getByRole("combobox", { name: "Labels" });
  await combobox.click();
  await userEvent.keyboard("urgent");
  await expect
    .element(page.getByRole("option", { name: "Create “urgent”" }))
    .toBeVisible();
  await userEvent.keyboard("{ArrowDown}{Enter}");
  const selectedLabels = page.getByText(/^Selected labels/);
  await expect
    .element(selectedLabels)
    .toHaveTextContent("Selected labels: urgent");
  const urgent = page.getByRole("option", { name: "urgent" });
  await expect.element(urgent).toHaveAttribute("data-active-item");
  await expect
    .element(combobox)
    .toHaveAttribute("aria-activedescendant", urgent.element().id);
  await userEvent.keyboard("{Enter}");
  await expect
    .element(selectedLabels)
    .toHaveTextContent("Selected labels: none");
});

// https://github.com/ariakit/ariakit/issues/9056
test("removes the focus ring from the created label when another option is hovered", async () => {
  await page.getByRole("combobox", { name: "Labels" }).click();
  await userEvent.keyboard("u");
  await expect
    .element(page.getByRole("option", { name: "Create “u”" }))
    .toBeVisible();
  await userEvent.keyboard("{ArrowUp}{Enter}");
  const created = page.getByRole("option", { name: "u" });
  await expect.element(created).toHaveAttribute("data-active-item");
  await expect.element(created).toHaveAttribute("data-focus-visible");
  const bug = page.getByRole("option", { name: "bug" });
  await bug.hover();
  await expect.element(bug).toHaveAttribute("data-active-item");
  await expect.element(created).not.toHaveAttribute("data-focus-visible");
});

// https://github.com/ariakit/ariakit/issues/9056
test("moves to the next button after the ID of the active one changes", async () => {
  await page.getByRole("button", { name: "Play" }).click();
  await expect
    .element(page.getByRole("button", { name: "Pause" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("button", { name: "Next" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/9056
test("moves to the next button after the ID of the active one changes back", async () => {
  await page.getByRole("button", { name: "Play" }).click();
  await page.getByRole("button", { name: "Pause" }).click();
  await expect
    .element(page.getByRole("button", { name: "Play" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("button", { name: "Next" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/9056
test("leaves the toolbar with Tab after the ID of the active button changes", async () => {
  await page.getByRole("button", { name: "Play" }).click();
  await expect
    .element(page.getByRole("button", { name: "Pause" }))
    .toHaveFocus();
  await userEvent.keyboard("{Tab}");
  await expect
    .element(page.getByRole("button", { name: "Show queue" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/pull/9061#pullrequestreview-6491259447
test("moves focus to the message that gets another ID when it becomes active", async () => {
  const inbox = page.getByRole("listbox", { name: "Inbox", exact: true });
  await inbox.getByRole("option", { name: /^Welcome/ }).click();
  for (const name of [/^Your invoice/, /^Team lunch/, /^Release notes/]) {
    await userEvent.keyboard("{ArrowDown}");
    const message = inbox.getByRole("option", { name });
    await expect.element(message).toHaveFocus();
    await expect.element(message).toMatchTextContent("Read");
  }
});

// https://github.com/ariakit/ariakit/pull/9061#pullrequestreview-6491259447
test("scrolls to the message that gets another ID when it becomes active", async () => {
  const inbox = page.getByRole("listbox", { name: "Inbox with virtual focus" });
  await inbox.getByRole("option", { name: /^Welcome/ }).click();
  await userEvent.keyboard("{ArrowDown>5/}");
  const lastMessage = inbox.getByRole("option", { name: /^Weekly report/ });
  await expect.element(lastMessage).toHaveAttribute("data-active-item");
  await expect.element(lastMessage).toBeInViewport();
});

// Without a limit, the toolbar freezes the page.
// https://github.com/ariakit/ariakit/pull/9061
test("keeps working when the ID of an item depends on the active item", async () => {
  await page.getByRole("button", { name: "Show steps" }).click();
  for (const name of ["Shipping", "Payment", "Cart"]) {
    const step = page.getByRole("button", { name });
    await step.click();
    await expect.element(step).toHaveFocus();
  }
});

// https://github.com/ariakit/ariakit/pull/9061#discussion_r5044181065
test("keeps the last file in view when its ID changes during a smooth scroll", async () => {
  await page.getByRole("button", { name: "Show files" }).click();
  const list = page.getByRole("listbox", { name: "Files" });
  await list.getByRole("option", { name: "file-1", exact: true }).click();
  const scrollEnd = new Promise<void>((resolve) => {
    list
      .element()
      .addEventListener("scrollend", () => resolve(), { once: true });
  });
  await userEvent.keyboard("{End}");
  await scrollEnd;
  const file = list.getByRole("option", { name: "file-12" });
  await expect.element(file).toHaveAttribute("id", "file-uploaded");
  await expect.element(file).toHaveAttribute("data-active-item");
  await expect.element(file).toBeInViewport({ ratio: 0.9 });
});
