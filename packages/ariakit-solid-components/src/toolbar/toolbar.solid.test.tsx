import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createSignal, flush } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { ToolbarContainer } from "./toolbar-container.tsx";
import { ToolbarInput } from "./toolbar-input.tsx";
import { ToolbarItem } from "./toolbar-item.tsx";
import { ToolbarProvider } from "./toolbar-provider.tsx";
import { ToolbarSeparator } from "./toolbar-separator.tsx";
import { createToolbarStore, useToolbarStore } from "./toolbar-store.ts";
import { Toolbar } from "./toolbar.tsx";

function mount(content: () => JSX.Element) {
  const root = document.body.appendChild(document.createElement("div"));
  const dispose = render(content, root);
  onTestFinished(() => {
    dispose();
    root.remove();
  });
  flush();
  return root;
}

function key(node: HTMLElement, key: string) {
  node.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
  );
  flush();
}

test("toolbar items loop past disabled buttons and keep input caret navigation", async () => {
  const root = mount(() => (
    <Toolbar>
      <ToolbarItem id="undo">Undo</ToolbarItem>
      <ToolbarItem disabled>Redo</ToolbarItem>
      <ToolbarInput value="abc" />
    </Toolbar>
  ));
  const undo = root.querySelector("button")!;
  const input = root.querySelector("input")!;
  expect(undo.type).toBe("button");
  expect(input.type).toBe("text");
  await expect.poll(() => input.tabIndex).toBe(-1);
  undo.focus();
  key(undo, "ArrowRight");
  await expect.poll(() => document.activeElement).toBe(input);
  input.setSelectionRange(1, 1);
  key(input, "ArrowRight");
  expect(document.activeElement).toBe(input);
  input.setSelectionRange(3, 3);
  key(input, "ArrowRight");
  await expect.poll(() => document.activeElement).toBe(undo);
});

test("orientation updates reach the toolbar and its implicit divider only", () => {
  const [orientation, setOrientation] = createSignal<
    "horizontal" | "vertical" | "both"
  >("horizontal");
  const root = mount(() => (
    <ToolbarProvider orientation={orientation()}>
      <Toolbar>
        <ToolbarSeparator />
        <ToolbarSeparator orientation="horizontal" />
      </Toolbar>
    </ToolbarProvider>
  ));
  const bar = root.querySelector("[role=toolbar]")!;
  const dividers = root.querySelectorAll("hr");
  expect(bar.getAttribute("aria-orientation")).toBe("horizontal");
  expect(dividers[0]?.getAttribute("aria-orientation")).toBe("vertical");
  expect(dividers[1]?.getAttribute("aria-orientation")).toBe("horizontal");
  setOrientation("vertical");
  flush();
  expect(bar.getAttribute("aria-orientation")).toBe("vertical");
  expect(dividers[0]?.getAttribute("aria-orientation")).toBe("horizontal");
  setOrientation("both");
  flush();
  expect(bar.hasAttribute("aria-orientation")).toBe(false);
});

test("container enters its field and returns to the linked toolbar on Escape", async () => {
  const root = mount(() => {
    const parent = useToolbarStore();
    const linked = createToolbarStore({ store: parent });
    return (
      <Toolbar store={linked}>
        <ToolbarContainer id="container">
          <input />
        </ToolbarContainer>
        <ToolbarItem>Apply</ToolbarItem>
      </Toolbar>
    );
  });
  const container = root.querySelector<HTMLElement>("#container")!;
  const input = root.querySelector("input")!;
  await expect.poll(() => input.tabIndex).toBe(-1);
  container.focus();
  key(container, "Enter");
  await expect.poll(() => document.activeElement).toBe(input);
  key(input, "Escape");
  await expect.poll(() => document.activeElement).toBe(container);
});
