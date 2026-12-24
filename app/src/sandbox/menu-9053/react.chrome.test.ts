import { createElement, lazy, Suspense } from "react";
import type { ComponentType } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, onTestFinished, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import OrderMenu from "./index.react.tsx";

function renderPage(Page: ComponentType) {
  return createElement(Suspense, null, createElement(Page));
}

for (const key of ["Enter", "ArrowDown"]) {
  // https://github.com/ariakit/ariakit/issues/9053
  test(`focuses the first item when ${key} hydrates the menu button`, async () => {
    // React 18 logs an error for each layout effect on the server.
    const consoleError = vi.spyOn(console, "error");
    consoleError.mockImplementation(() => {});
    const container = document.createElement("div");
    container.id = "server";
    container.innerHTML = renderToString(renderPage(OrderMenu));
    consoleError.mockRestore();
    document.body.append(container);
    onTestFinished(() => container.remove());

    const code = Promise.withResolvers<{ default: ComponentType }>();
    const loadCode = vi.fn(() => code.promise);
    const LazyMenu = lazy(loadCode);
    const root = hydrateRoot(container, renderPage(LazyMenu));
    onTestFinished(() => root.unmount());

    // React can hydrate the menu button during the key press only when it
    // already waits for the code.
    await expect.poll(() => loadCode).toHaveBeenCalled();

    // The test setup also mounts the preview, so look only in the container.
    const server = page.getByCss("#server");
    server.getByRole("button", { name: "Order actions" }).element().focus();
    // The code arrives right before the key press reaches React. So React
    // hydrates the menu button during the key press, and React 18 repeats the
    // focus event after it.
    window.addEventListener(
      "keydown",
      () => code.resolve({ default: OrderMenu }),
      { capture: true, once: true },
    );
    await userEvent.keyboard(`{${key}}`);
    await expect
      .element(server.getByRole("menuitem", { name: "Send invoice" }))
      .toHaveFocus();
  });
}
