import { createElement, lazy } from "react";
import type { ComponentType } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, onTestFinished, test, vi } from "vitest";
import { page } from "vitest/browser";
import Example, { ShareMenu } from "./index.react.tsx";

// https://github.com/ariakit/ariakit/pull/9001
test("names a menu from the server that hydrates after its button", async () => {
  // React 18 logs an error for each layout effect on the server.
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  const container = document.createElement("div");
  container.id = "server";
  container.innerHTML = renderToString(createElement(Example));
  document.body.append(container);
  onTestFinished(() => container.remove());
  consoleError.mockClear();

  // The test setup also mounts the preview, so look only in the container.
  const server = page.getByCss("#server");
  const shareMenu = server
    .getByRole("menu", { includeHidden: true })
    .filter({ hasText: "Copy link" });
  const serverElement = shareMenu.element();
  const code = Promise.withResolvers<{ default: ComponentType }>();
  const root = hydrateRoot(
    container,
    createElement(Example, { LazyMenu: lazy(() => code.promise) }),
  );
  onTestFinished(() => root.unmount());
  // The other menus hydrate together with all the buttons, and get this
  // attribute after that.
  await expect
    .element(
      server
        .getByRole("menu", { includeHidden: true })
        .filter({ hasText: "Closed" }),
    )
    .toHaveAttribute("aria-labelledby", "task-1-status");
  await expect.element(shareMenu).not.toHaveAttribute("aria-labelledby");

  code.resolve({ default: ShareMenu });
  await expect.element(shareMenu).toHaveAttribute("aria-labelledby");
  await server.getByRole("button", { name: "Share" }).click();
  const menu = server.getByRole("menu", { name: "Share" });
  await expect.element(menu).toBeVisible();
  expect(menu.element()).toBe(serverElement);
  expect(consoleError).not.toHaveBeenCalled();
});
