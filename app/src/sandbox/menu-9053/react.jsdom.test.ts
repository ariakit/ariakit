import * as ak from "@ariakit/react";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { assert, expect, onTestFinished, test, vi } from "vitest";

interface OrderMenuProps {
  actions: string[];
}

function OrderMenu({ actions }: OrderMenuProps) {
  return createElement(
    ak.MenuProvider,
    null,
    createElement(ak.MenuButton, null, "Order actions"),
    createElement(
      ak.Menu,
      null,
      actions.map((name) => createElement(ak.MenuItem, { key: name }, name)),
    ),
  );
}

// The menu button ignores the focus events that React repeats, which aren't
// trusted. happy-dom doesn't say if its focus events are trusted.
// https://github.com/ariakit/ariakit/issues/9053
test("keeps focus on the menu button when an item loads in happy-dom", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  const container = document.body.appendChild(document.createElement("div"));
  onTestFinished(() => container.remove());
  const root = createRoot(container);
  onTestFinished(() => act(() => root.unmount()));
  const render = (...actions: string[]) =>
    act(async () => root.render(createElement(OrderMenu, { actions })));

  await render("Print label");
  const button = container.querySelector("button");
  assert.isNotNull(button);
  await act(async () => button.focus());
  await act(async () => {
    const init = { key: "ArrowDown", bubbles: true, cancelable: true };
    button.dispatchEvent(new KeyboardEvent("keydown", init));
  });
  expect(container.querySelector('[role="menuitem"]')).toHaveFocus();

  await act(async () => button.focus());
  await render("Send invoice", "Print label");
  expect(button).toHaveFocus();
});
