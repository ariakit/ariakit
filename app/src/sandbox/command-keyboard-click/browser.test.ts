import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const NO_POINTER_CLICK =
  'PointerEvent, own window, pointerId -1, pointerType ""';
const CLICK_METADATA = "view own window, composed true";

// https://github.com/ariakit/ariakit/issues/7171
test("Enter dispatches a PointerEvent with no pointer behind it", async () => {
  const events = page
    .getByRole("list", { name: "Document click events" })
    .getByRole("listitem");
  page.getByRole("button", { name: "Report click" }).element().focus();

  await userEvent.keyboard("{Enter}");
  await expect.element(events).toHaveLength(1);
  await expect.element(events).toHaveTextContent(NO_POINTER_CLICK);
});

// https://github.com/ariakit/ariakit/issues/7171
//
// Space dispatches the click from the keyup handler, a separate path from
// Enter's keydown handler in `Command`.
test("Space dispatches a PointerEvent with no pointer behind it", async () => {
  const events = page
    .getByRole("list", { name: "Document click events" })
    .getByRole("listitem");
  page.getByRole("button", { name: "Report click" }).element().focus();

  await userEvent.keyboard("{Space}");
  await expect.element(events).toHaveLength(1);
  await expect.element(events).toHaveTextContent(NO_POINTER_CLICK);
});

// https://github.com/ariakit/ariakit/issues/7171
//
// A same-origin frame owns its own constructors, so the click has to be built
// by the frame's window for a listener inside it to recognize it.
test("Enter inside a frame dispatches an event built by the frame's window", async () => {
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Command frame']"),
  );
  const events = page
    .getByRole("list", { name: "Frame click events" })
    .getByRole("listitem");
  frame.getByRole("button", { name: "Frame command" }).element().focus();

  await userEvent.keyboard("{Enter}");
  await expect.element(events).toHaveLength(1);
  await expect.element(events).toHaveTextContent(NO_POINTER_CLICK);
});

// https://github.com/ariakit/ariakit/issues/7171
test("Space inside a frame dispatches an event built by the frame's window", async () => {
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Command frame']"),
  );
  const events = page
    .getByRole("list", { name: "Frame click events" })
    .getByRole("listitem");
  frame.getByRole("button", { name: "Frame command" }).element().focus();

  await userEvent.keyboard("{Space}");
  await expect.element(events).toHaveLength(1);
  await expect.element(events).toHaveTextContent(NO_POINTER_CLICK);
});

// https://github.com/ariakit/ariakit/issues/7192
test("Enter dispatches a click with its own view that is composed", async () => {
  const metadata = page
    .getByRole("list", { name: "Document click metadata" })
    .getByRole("listitem");
  page.getByRole("button", { name: "Report click" }).element().focus();

  await userEvent.keyboard("{Enter}");
  await expect.element(metadata).toHaveLength(1);
  await expect.element(metadata).toHaveTextContent(CLICK_METADATA);
});

// https://github.com/ariakit/ariakit/issues/7192
test("Space inside a frame dispatches a click with its own view that is composed", async () => {
  const frame = page.frameLocator(
    page.getByCss("iframe[title='Command frame']"),
  );
  const metadata = page
    .getByRole("list", { name: "Frame click metadata" })
    .getByRole("listitem");
  frame.getByRole("button", { name: "Frame command" }).element().focus();

  await userEvent.keyboard("{Space}");
  await expect.element(metadata).toHaveLength(1);
  await expect.element(metadata).toHaveTextContent(CLICK_METADATA);
});

// https://github.com/ariakit/ariakit/issues/7192
test("keyboard clicks cross a shadow boundary", async () => {
  const command = page.getByRole("button", { name: "Shadow command" });
  const status = page.getByRole("status");
  command.element().focus();

  await userEvent.keyboard("{Enter}");
  await expect.element(status).toHaveTextContent("Outer shadow clicks: 1");

  await userEvent.keyboard("{Space}");
  await expect.element(status).toHaveTextContent("Outer shadow clicks: 2");
});
