import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/3031
test("hides the popover when focus moves to the parent document", async () => {
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Embedded combobox']"),
  );
  await frame.getByRole("combobox", { name: "Favorite food" }).click();
  await expect
    .element(frame.getByRole("listbox", { name: "Suggestions" }))
    .toBeVisible();

  await userEvent.tab();

  await expect
    .element(page.getByRole("textbox", { name: "Parent target" }))
    .toHaveFocus();
  await expect
    .element(frame.getByRole("listbox", { name: "Suggestions" }))
    .not.toBeInTheDocument();
});

test("toggles an iframe popover from its parent disclosure", async () => {
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Embedded combobox']"),
  );
  const disclosure = page.getByRole("button", {
    name: "Toggle iframe popover",
  });

  await disclosure.click();
  await expect
    .element(frame.getByRole("dialog", { name: "Iframe popover" }))
    .toBeVisible();
  await disclosure.click();

  await expect
    .element(frame.getByRole("dialog", { name: "Iframe popover" }))
    .not.toBeInTheDocument();
});

test("sets the viewport height of the iframe on the popover in it", async () => {
  const iframe = page.getByCss("iframe[title='Embedded combobox']");
  const popover = page
    .frameLocator(iframe)
    .getByRole("dialog", { name: "Iframe popover" });
  await page.getByRole("button", { name: "Toggle iframe popover" }).click();
  await expect.element(popover).toBeVisible();
  const frame = iframe.element();
  if (!(frame instanceof HTMLIFrameElement)) {
    throw new Error("Expected an iframe");
  }
  const getFrameHeight = () => frame.contentWindow?.visualViewport?.height;
  expect(getFrameHeight()).not.toBe(window.visualViewport?.height);
  // The popover can add a scrollbar to the iframe, which changes the height, so
  // read both values each time.
  await expect
    .poll(() => {
      const style = getComputedStyle(popover.element());
      const height = style.getPropertyValue("--dialog-viewport-height");
      return height === `${getFrameHeight()}px`;
    })
    .toBe(true);
});

test("keeps the iframe popover open when dragging from its parent disclosure", async () => {
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Embedded combobox']"),
  );
  const disclosure = page.getByRole("button", {
    name: "Toggle iframe popover",
  });
  await disclosure.click();
  await expect
    .element(frame.getByRole("dialog", { name: "Iframe popover" }))
    .toBeVisible();

  await disclosure.dropTo(page.getByRole("textbox", { name: "Parent target" }));

  await expect
    .element(frame.getByRole("dialog", { name: "Iframe popover" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/3250
test("hides the popover when clicking an existing sibling iframe", async () => {
  const dialog = page.getByRole("dialog", { name: "Root popover" });

  const outsideFrame = page.frameLocator(
    page.getByCss("iframe[title='Outside frame']"),
  );
  await page.getByRole("button", { name: "Open root popover" }).click();
  await expect.element(dialog).toBeVisible();

  const outsideInput = outsideFrame.getByRole("textbox", {
    name: "Outside frame target",
  });
  outsideInput.element().focus();
  await expect.element(outsideInput).toHaveFocus();
  await outsideInput.click();

  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(outsideInput).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/3031
test("hides the popover when a sibling frame reuses the disclosure ID", async () => {
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Embedded combobox']"),
  );
  const outsideFrame = page.frameLocator(
    page.getByCss("iframe[title='Outside frame']"),
  );
  await frame.getByRole("combobox", { name: "Favorite food" }).click();
  await expect
    .element(frame.getByRole("listbox", { name: "Suggestions" }))
    .toBeVisible();

  const outsideCombobox = outsideFrame.getByRole("combobox", {
    name: "Outside active descendant target",
  });
  outsideCombobox.element().focus();

  await expect.element(outsideCombobox).toHaveFocus();
  await expect
    .element(frame.getByRole("listbox", { name: "Suggestions" }))
    .not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/3250
test("hides the popover when clicking a bodyless frame document", async () => {
  const dialog = page.getByRole("dialog", { name: "Root popover" });

  const frame = page.getByTitle("Outside SVG frame");
  const iframe = frame.element() as HTMLIFrameElement;
  await expect
    .poll(() => iframe.contentDocument?.documentElement.localName)
    .toBe("svg");
  expect(iframe.contentDocument?.body).toBeNull();
  await page.getByRole("button", { name: "Open root popover" }).click();
  await expect.element(dialog).toBeVisible();

  // The SVG root fills the first 40 pixels of the frame.
  await userEvent.pointer({
    target: frame,
    coords: { x: 20, y: 20 },
    keys: "[MouseLeft]",
  });

  await expect.element(dialog).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/3250
test("keeps the popover open when clicking an existing contained iframe", async () => {
  const dialog = page.getByRole("dialog", { name: "Root popover" });

  const containedFrame = page.frameLocator(
    page.getByCss("iframe[title='Contained frame']"),
  );
  await page.getByRole("button", { name: "Open root popover" }).click();
  await expect.element(dialog).toBeVisible();

  await containedFrame
    .getByRole("button", { name: "Contained frame target" })
    .click();
  await new Promise((resolve) => setTimeout(resolve, 250));

  await expect.element(dialog).toBeVisible();
});

test("renders a dialog in the page when its disclosure is in an iframe", async () => {
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Disclosure frame']"),
  );
  await frame.getByRole("button", { name: "Open page dialog" }).click();

  await expect
    .element(page.getByRole("dialog", { name: "Page dialog" }))
    .toBeVisible();
  await expect
    .element(frame.getByRole("dialog", { name: "Page dialog" }))
    .toHaveLength(0);
});
