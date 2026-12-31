import { act, createElement } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import type { LocatorSelectors } from "vitest/browser";
import {
  expectNativeButtonTypes,
  expectSharedButtonTypes,
} from "./button-types.test-helper.ts";
import { TypeFixture } from "./index.react.tsx";

async function expectServerButtonTypes(query: LocatorSelectors) {
  await expectSharedButtonTypes(query);
  const divButton = query.getByText("Div button");
  await expect.element(divButton).not.toHaveAttribute("type");
}

// React attaches refs after applying the DOM attributes. Solid can run a ref
// before assigning the other props in the same spread.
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
