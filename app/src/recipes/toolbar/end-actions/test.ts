import { click, focus, press, q, sleep, type } from "@ariakit/test";
import { expect, test } from "vitest";

test("keeps Send in the arrow key order while it's disabled", async () => {
  await focus(q.button("Attach files"));
  await press.End();
  expect(q.button("Send")).toHaveFocus();
  expect(q.button("Send")).toHaveAttribute("aria-disabled", "true");
});

test("sends the message with the options of the toolbar", async () => {
  await click(q.button("Search"));
  expect(q.button("Search")).toHaveAttribute("aria-pressed", "true");
  await click(q.button("Model: Auto"));
  await click(q.menuitemradio("Thorough"));
  expect(q.button("Model: Thorough")).toBeInTheDocument();
  await click(q.textbox("Message"));
  await type("Summarize the launch notes");
  await click(q.button("Send"));
  expect(q.textbox("Message")).toHaveValue("");
  expect(q.list("Messages")).toHaveTextContent(
    "Summarize the launch notesThorough · search on",
  );
});

test("sends the message with Enter", async () => {
  await click(q.textbox("Message"));
  await type("Hello");
  await press.Enter();
  expect(q.listitem()).toHaveTextContent("HelloAuto");
});

test("doesn't send while an input method confirms the text", async () => {
  await click(q.textbox("Message"));
  await type("Hello");
  await press.down.Enter(q.textbox("Message"), { isComposing: true });
  expect(q.listitem.all()).toHaveLength(0);
  expect(q.textbox("Message")).toHaveValue("Hello");
});

test("doesn't send on the confirming Enter from Safari", async () => {
  await click(q.textbox("Message"));
  await type("Hello");
  // Safari can send the Enter that confirms the text after the composition
  // ends, with the keyCode 229 of an input method.
  const event = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    key: "Enter",
  });
  Object.defineProperty(event, "keyCode", { get: () => 229 });
  q.textbox("Message").dispatchEvent(event);
  await sleep();
  expect(q.listitem.all()).toHaveLength(0);
  expect(q.textbox("Message")).toHaveValue("Hello");
});
