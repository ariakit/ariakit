import * as React from "react";
import { createElement, Fragment, lazy, StrictMode } from "react";
import type { ComponentType } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, onTestFinished, test, vi } from "vitest";
import { page } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { CommentButton, ServerDialog } from "./index.react.tsx";

// Strict Mode is off because it renders each component twice.
test(
  "does not render the buttons again after the dialog opens",
  { meta: { strictMode: false } },
  async () => {
    await page.getByRole("button", { name: "Open options" }).click();
    await expect
      .element(page.getByRole("button", { name: "Copy" }))
      .toHaveFocus();
    // The dialog renders again after it moves focus, so wait for that render.
    await flushFrames();
    await expect.element(page.getByRole("status")).toHaveTextContent("0");
  },
);

test("focuses an element that mounts after the dialog opens", async () => {
  await page.getByRole("button", { name: "Open options" }).click();
  await expect
    .element(page.getByRole("button", { name: "Copy" }))
    .toHaveFocus();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect
    .element(page.getByRole("button", { name: "Confirm" }))
    .toHaveFocus();
});

interface HydrateServerDialogParams {
  nested?: boolean;
  strict?: boolean;
  Comment?: ComponentType;
}

function hydrateServerDialog({
  nested,
  strict,
  Comment,
}: HydrateServerDialogParams) {
  // React 18 logs an error for each layout effect on the server.
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  const container = document.createElement("div");
  container.innerHTML = renderToString(createElement(ServerDialog, { nested }));
  document.body.append(container);
  consoleError.mockClear();

  const focused: Array<string | null> = [];
  container.addEventListener("focusin", (event) => {
    const element = event.target as HTMLElement;
    focused.push(element.getAttribute("aria-label") || element.textContent);
  });

  const root = hydrateRoot(
    container,
    createElement(
      strict ? StrictMode : Fragment,
      null,
      createElement(ServerDialog, { nested, Comment }),
    ),
  );
  onTestFinished(() => {
    root.unmount();
    container.remove();
  });
  return { consoleError, focused };
}

for (const nested of [true, false]) {
  for (const strict of [true, false]) {
    const content = nested ? "nested content" : "direct content";
    const mode = strict ? "in Strict Mode" : "without Strict Mode";
    test(`keeps the initial focus when ${content} hydrates later ${mode}`, async () => {
      const { consoleError, focused } = hydrateServerDialog({ nested, strict });
      await expect
        .element(page.getByRole("textbox", { name: "Name" }))
        .toHaveFocus();
      // The content of the Suspense boundary hydrates in a later task.
      await flushFrames();
      await flushFrames();
      expect(focused).toEqual(["Name"]);
      expect(consoleError).not.toHaveBeenCalled();
    });
  }
}

// React 18 doesn't have Activity.
test.skipIf(!("Activity" in React))(
  "focuses an element from the server when Activity shows it again",
  async () => {
    hydrateServerDialog({ nested: true });
    const name = page.getByRole("textbox", { name: "Name" });
    const comment = page.getByRole("button", { name: "Comment" });
    await expect.element(name).toHaveFocus();
    // Wait until the content of the Suspense boundary hydrates.
    await flushFrames();
    await flushFrames();

    await page.getByRole("checkbox", { name: "Show comment" }).click();
    await expect.element(comment).not.toBeInTheDocument();
    await page.getByRole("checkbox", { name: "Show comment" }).click();
    await expect.element(comment).toHaveFocus();
  },
);

test("keeps the content from the server while its code loads", async () => {
  const code = Promise.withResolvers<{ default: ComponentType }>();
  const { consoleError, focused } = hydrateServerDialog({
    nested: true,
    Comment: lazy(() => code.promise),
  });
  const comment = page.getByRole("button", { name: "Comment" });
  await expect
    .element(page.getByRole("textbox", { name: "Name" }))
    .toHaveFocus();
  // Without the fix, the dialog renders the content again after it moves focus.
  await flushFrames();
  await flushFrames();
  await expect.element(comment).toBeVisible();
  await expect.element(page.getByText("Loading")).not.toBeInTheDocument();

  code.resolve({ default: CommentButton });
  await flushFrames();
  await flushFrames();
  await expect.element(comment).toBeVisible();
  expect(focused).toEqual(["Name"]);
  expect(consoleError).not.toHaveBeenCalled();
});
