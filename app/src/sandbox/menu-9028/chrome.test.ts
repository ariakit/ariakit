import { createElement, lazy } from "react";
import type { ComponentType, ReactElement } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, onTestFinished, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import {
  ReportActions,
  ReportGroup,
  ReportMenu,
  ReportMenuList,
} from "./index.react.tsx";

type RenderReport = (group: ReactElement) => ReactElement;

// Renders the menu on the server and hydrates it, but holds the code of the
// menu items until loadCode runs.
function hydrateMenu(renderReport: RenderReport) {
  // React 18 logs an error for each layout effect on the server.
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  const container = document.createElement("div");
  container.id = "server";
  container.innerHTML = renderToString(
    renderReport(createElement(ReportGroup)),
  );
  document.body.append(container);
  onTestFinished(() => container.remove());
  consoleError.mockClear();

  // The test setup also mounts the preview, so look only in the container.
  const server = page.getByCss("#server");
  const button = server.getByRole("button", { includeHidden: true });
  const menu = server.getByRole("menu", { includeHidden: true });
  const item = menu.getByRole("menuitem", {
    name: "Share",
    includeHidden: true,
  });
  const serverItem = item.element();

  const code = Promise.withResolvers<{ default: ComponentType }>();
  const Actions = lazy(() => code.promise);
  const root = hydrateRoot(
    container,
    renderReport(createElement(ReportGroup, { Actions })),
  );
  onTestFinished(() => root.unmount());

  const expectServerItem = async () => {
    // Without the fix, React replaces the items in a later task, and no state
    // shows that this task ended. Nothing shows when the items hydrate either.
    await flushFrames();
    expect(item.query()).toBe(serverItem);
    await expect.element(item).toBeVisible();
    expect(consoleError).not.toHaveBeenCalled();
  };
  const loadCode = () => code.resolve({ default: ReportActions });
  return { button, menu, item, expectServerItem, loadCode };
}

// https://github.com/ariakit/ariakit/issues/9028
for (const autoFocusOnShow of [true, false]) {
  const focus = autoFocusOnShow ? "with auto focus" : "without auto focus";

  test(`keeps the items from the server in a menu that is open on load ${focus}`, async () => {
    const { menu, expectServerItem, loadCode } = hydrateMenu((group) =>
      createElement(
        ReportMenu,
        { label: "Sales", openOnLoad: true, autoFocusOnShow },
        group,
      ),
    );
    await expect.element(menu).toHaveAttribute("data-enter");
    await expectServerItem();
    loadCode();
    await expectServerItem();
  });

  // https://github.com/ariakit/ariakit/issues/9028
  test(`keeps the items from the server in a menu that opens before their code loads ${focus}`, async () => {
    const { button, menu, expectServerItem, loadCode } = hydrateMenu((group) =>
      createElement(ReportMenu, { label: "Sales", autoFocusOnShow }, group),
    );
    await button.click();
    await expect.element(menu).toHaveAttribute("data-enter");
    await expectServerItem();
    loadCode();
    await expectServerItem();
  });
}

// https://github.com/ariakit/ariakit/issues/9028
test("focuses the first item from the server when its code loads after the menu opens with the keyboard", async () => {
  const { button, menu, item, expectServerItem, loadCode } = hydrateMenu(
    (group) => createElement(ReportMenu, { label: "Sales" }, group),
  );
  button.element().focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(menu).toHaveAttribute("data-enter");
  await expectServerItem();
  loadCode();
  await expect.element(item).toHaveFocus();
  await expectServerItem();
});

// https://github.com/ariakit/ariakit/issues/9028
test("keeps the items from the server in a menu list that opens before their code loads", async () => {
  const { button, menu, item, expectServerItem, loadCode } = hydrateMenu(
    (group) => createElement(ReportMenuList, { label: "Costs" }, group),
  );
  await button.click();
  await expect.element(menu).toBeVisible();
  await expectServerItem();
  loadCode();
  await expectServerItem();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(item).toHaveFocus();
});
