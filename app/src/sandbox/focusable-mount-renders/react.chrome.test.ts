import { createElement } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { Links } from "./index.react.tsx";

// Strict Mode is off because it renders each component twice.
const meta = { strictMode: false };

function getRenders(label: string) {
  return page.getByRole("status", { name: `${label} renders after mount` });
}

test("does not render again when Ariakit knows the tag", { meta }, async () => {
  await expect.element(getRenders("Component")).toHaveTextContent("1");
  // A second render would come in a later frame.
  await flushFrames();
  await expect.element(getRenders("Default tag")).toHaveTextContent("0");
  await expect
    .element(getRenders("Disabled default tag"))
    .toHaveTextContent("0");
  await expect.element(getRenders("Disabled link")).toHaveTextContent("0");
  await expect.element(getRenders("Hidden tab panel")).toHaveTextContent("0");
});

test("adds the attributes for the tag after hydration", async () => {
  // React 18 logs an error for each layout effect on the server.
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  const container = document.createElement("div");
  container.innerHTML = renderToString(createElement(Links));
  document.body.append(container);
  const defaultTag = page.getByText("Server default");
  const disabledLink = page.getByRole("link", { name: "Server disabled link" });
  // Composite items don't know the active item yet, so elements that aren't
  // natively tabbable must not become tab stops in the HTML from the server.
  await expect.element(defaultTag).not.toHaveAttribute("tabindex");
  await expect.element(disabledLink).not.toHaveAttribute("tabindex");

  consoleError.mockClear();
  const root = hydrateRoot(container, createElement(Links));
  await expect.element(defaultTag).toHaveAttribute("tabindex", "0");
  await expect.element(disabledLink).toHaveAttribute("tabindex", "-1");
  await expect.element(disabledLink).not.toHaveAttribute("disabled");
  expect(consoleError).not.toHaveBeenCalled();

  root.unmount();
  container.remove();
});
