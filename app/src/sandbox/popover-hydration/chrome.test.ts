import { createElement, lazy } from "react";
import type { ComponentType } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, onTestFinished, test, vi } from "vitest";
import { page } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import Example, { UpdateTime } from "./index.react.tsx";

const popups = [
  { title: "an open Popover", role: "dialog", name: "Delivery" },
  { title: "an open Hovercard", role: "dialog", name: "Customer" },
  { title: "an open Tooltip", role: "tooltip", name: /^Updated/ },
  {
    title: "a closed Popover that becomes always visible",
    role: "dialog",
    name: "Notes",
  },
] as const;

function hydrateExample() {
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
  const code = Promise.withResolvers<{ default: ComponentType }>();
  const hydrate = async () => {
    const root = hydrateRoot(
      container,
      createElement(Example, { Time: lazy(() => code.promise) }),
    );
    onTestFinished(() => root.unmount());
    // All the popups hydrate at the same time, and an open one gets this
    // attribute after that.
    await expect
      .element(server.getByRole("dialog", { name: "Delivery" }))
      .toHaveAttribute("data-enter");
  };

  const loadCode = () => code.resolve({ default: UpdateTime });
  return { server, hydrate, loadCode, consoleError };
}

for (const { title, role, name } of popups) {
  test(`${title} keeps the content from the server while its code loads`, async () => {
    const { server, hydrate, loadCode, consoleError } = hydrateExample();
    const content = server
      .getByRole(role, { name, includeHidden: true })
      .getByText("today");
    const serverElement = content.element();
    await hydrate();
    // Without the fix, React replaces the content in a later task, and no state
    // shows that this task ended.
    await flushFrames();
    expect(content.query()).toBe(serverElement);
    await expect.element(content).toBeVisible();

    loadCode();
    // Nothing on the page shows when the content hydrates.
    await flushFrames();
    expect(content.query()).toBe(serverElement);
    expect(consoleError).not.toHaveBeenCalled();
  });
}

test("a Popover that opens before the code of its content loads keeps the content from the server", async () => {
  const { server, hydrate, loadCode, consoleError } = hydrateExample();
  const popover = server.getByRole("dialog", {
    name: "Refund",
    includeHidden: true,
  });
  const content = popover.getByText("today");
  const serverElement = content.element();
  await hydrate();
  await server.getByRole("button", { name: "Refund" }).click();
  await expect.element(popover).toHaveFocus();
  // Without the fix, React replaces the content in a later task, and no state
  // shows that this task ended.
  await flushFrames();
  expect(content.query()).toBe(serverElement);
  await expect.element(content).toBeVisible();

  loadCode();
  // Nothing on the page shows when the content hydrates.
  await flushFrames();
  expect(content.query()).toBe(serverElement);
  expect(consoleError).not.toHaveBeenCalled();
});
