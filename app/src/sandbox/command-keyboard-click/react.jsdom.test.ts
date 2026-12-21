// @vitest-environment jsdom

import { act, createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { assert, expect, onTestFinished, test, vi } from "vitest";
import Example from "./index.react.tsx";

// https://github.com/ariakit/ariakit/issues/7395
test.each([
  { code: "Enter", key: "Enter" },
  { code: "Space", key: " " },
])(
  "$code activation works in Vitest's non-VM jsdom environment",
  async ({ code, key }) => {
    expect(document.defaultView).toBe(window);
    expect(window).not.toBeInstanceOf(Window);

    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const container = document.body.appendChild(document.createElement("div"));
    onTestFinished(() => container.remove());
    const root = createRoot(container);
    onTestFinished(async () => {
      await act(async () => root.unmount());
    });

    await act(async () => {
      root.render(createElement(StrictMode, null, createElement(Example)));
    });

    const button = container.querySelector<HTMLElement>('[role="button"]');
    assert.isNotNull(button);
    expect(button).toHaveTextContent("Report click");

    await act(async () => button.focus());
    const init = { code, key, bubbles: true, cancelable: true };
    // Command queues each synthesized click in a microtask.
    for (const type of ["keydown", "keyup"]) {
      await act(async () => {
        button.dispatchEvent(new KeyboardEvent(type, init));
      });
    }

    const items = container.querySelectorAll(
      '[aria-labelledby="document-click-events"] li',
    );
    expect(Array.from(items, (item) => item.textContent)).toEqual([
      'PointerEvent, own window, pointerId -1, pointerType ""',
    ]);
  },
);
