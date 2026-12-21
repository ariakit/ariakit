import { act, createElement } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { LocatorSelectors } from "vitest/browser";
import { TypeFixture } from "./index.react.tsx";

async function expectSharedButtonTypes(query: LocatorSelectors) {
  await expect
    .element(query.getByRole("tab", { name: "Default tab" }))
    .toHaveAttribute("type", "button");
  await expect
    .element(query.getByRole("tab", { name: "Submit tab" }))
    .toHaveAttribute("type", "submit");
  await expect
    .element(query.getByRole("tab", { name: "Reset tab" }))
    .toHaveAttribute("type", "reset");
  await expect
    .element(query.getByRole("tab", { name: "Div tab" }))
    .not.toHaveAttribute("type");
  await expect
    .element(query.getByRole("tab", { name: "Hook tab" }))
    .not.toHaveAttribute("type");
  await expect
    .element(query.getByRole("button", { name: "Input command" }))
    .toHaveAttribute("type", "submit");
  await expect
    .element(query.getByRole("button", { name: "Default command" }))
    .toHaveAttribute("type", "button");
  await expect
    .element(query.getByRole("button", { name: "Default button" }))
    .toHaveAttribute("type", "button");
  await expect
    .element(query.getByRole("button", { name: "Submit button" }))
    .toHaveAttribute("type", "submit");
  await expect
    .element(query.getByRole("button", { name: "Reset button" }))
    .toHaveAttribute("type", "reset");
  await expect
    .element(query.getByRole("link", { name: "Link button" }))
    .toHaveAttribute("href", "#button-link");
  await expect
    .element(query.getByRole("button", { name: "Toolbar item" }))
    .toHaveAttribute("type", "button");
  await expect
    .element(query.getByRole("button", { name: "Root menu" }))
    .toHaveAttribute("type", "button");
  const nestedMenuButton = query.getByRole("menuitem", { name: "Nested menu" });
  await expect.element(nestedMenuButton).toHaveProperty("tagName", "DIV");
  await expect.element(nestedMenuButton).not.toHaveAttribute("type");
}

async function expectServerButtonTypes(query: LocatorSelectors) {
  await expectSharedButtonTypes(query);
  const divButton = query.getByText("Div button");
  await expect.element(divButton).not.toHaveAttribute("type");
}

async function expectNativeButtonTypes(query: LocatorSelectors) {
  await expectSharedButtonTypes(query);
  await expect
    .element(query.getByRole("tab", { name: "Button tab" }))
    .toHaveAttribute("type", "button");
  const divButton = query.getByRole("button", { name: "Div button" });
  await expect.element(divButton).not.toHaveAttribute("type");
  await expect.element(divButton).toHaveAttribute("role", "button");
  await expect.element(divButton).toHaveAttribute("tabindex", "0");
}

test("declares native button types before refs run", async () => {
  await expectNativeButtonTypes(page);
  await expect
    .element(page.getByRole("status", { name: "Default button ref type" }))
    .toHaveTextContent("button");
  await expect
    .element(page.getByRole("status", { name: "Default command ref type" }))
    .toHaveTextContent("button");
  await expect
    .element(page.getByRole("status", { name: "Default tab ref type" }))
    .toHaveTextContent("button");
  await expect
    .element(page.getByRole("status", { name: "Toolbar item ref type" }))
    .toHaveTextContent("button");
});

test("preserves custom element semantics", async () => {
  await expect
    .element(page.getByText("Focusable div"))
    .toHaveAttribute("tabindex", "0");
  await expect
    .element(page.getByRole("link", { name: "Disabled anchor" }))
    .toHaveAttribute("tabindex", "-1");
  await expect
    .element(page.getByRole("link", { name: "Disabled anchor" }))
    .not.toHaveAttribute("disabled");
  await expect
    .element(page.getByRole("button", { name: "Disabled button" }))
    .toHaveAttribute("disabled");
});

test("updates custom focusability", async () => {
  const focusable = page.getByText("Focusable div");
  await expect.element(focusable).toHaveAttribute("tabindex", "0");

  await page.getByRole("button", { name: "Toggle focusable" }).click();
  await expect.element(focusable).not.toHaveAttribute("tabindex");

  await page.getByRole("button", { name: "Toggle focusable" }).click();
  await expect.element(focusable).toHaveAttribute("tabindex", "0");
});

test("clears submit focus visibility when focusable is disabled", async () => {
  const button = page.getByRole("button", { name: "Submit focus target" });
  button.element().focus();
  await userEvent.keyboard("a");
  await expect.element(button).toHaveAttribute("data-focus-visible", "true");

  await userEvent.keyboard("f");
  await expect.element(button).not.toHaveAttribute("data-focus-visible");
});

test("server markup and hydration use the same native button type", async () => {
  const scope = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
  const previousActEnvironment = scope.IS_REACT_ACT_ENVIRONMENT;
  scope.IS_REACT_ACT_ENVIRONMENT = true;
  const element = createElement(TypeFixture, {});
  const container = document.createElement("div");
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  let root: ReturnType<typeof hydrateRoot> | undefined;
  try {
    container.innerHTML = renderToString(element);
    const unexpectedServerErrors = consoleError.mock.calls.filter(
      ([message]) =>
        !String(message).includes("useLayoutEffect does nothing on the server"),
    );
    expect(unexpectedServerErrors).toEqual([]);
    consoleError.mockClear();
    document.body.appendChild(container);

    const containerQuery = page.elementLocator(container);
    await expectServerButtonTypes(containerQuery);

    await act(async () => {
      root = hydrateRoot(container, element);
    });
    expect(consoleError).not.toHaveBeenCalled();

    await expectNativeButtonTypes(containerQuery);
  } finally {
    consoleError.mockRestore();
    if (root) {
      await act(async () => root?.unmount());
    }
    container.remove();
    scope.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
  }
});
