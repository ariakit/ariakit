import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";
import { expect, onTestFinished, test, vi } from "vitest";
import { Button } from "./button.tsx";

function mount(content: () => JSX.Element) {
  const root = document.createElement("div");
  document.body.appendChild(root);
  const dispose = render(content, root);
  onTestFinished(() => {
    dispose();
    root.remove();
  });
  return root;
}

test("adds button semantics only when needed", async () => {
  const root = mount(() => (
    <>
      <Button>Native</Button>
      <Button<"div"> render={(props) => <div {...props} />}>Custom</Button>
      <Button<"a"> render={(props) => <a {...props} href="#next" />}>
        Link
      </Button>
    </>
  ));
  await expect
    .poll(() => root.querySelector("div")?.getAttribute("role"))
    .toBe("button");
  expect(root.querySelector("button")?.type).toBe("button");
  expect(root.querySelector("button")?.hasAttribute("role")).toBe(false);
  expect(root.querySelector("div")?.hasAttribute("type")).toBe(false);
  expect(root.querySelector("div")?.tabIndex).toBe(0);
  expect(root.querySelector("a")?.hasAttribute("role")).toBe(false);
});

test("a disabled link can remain focusable without accepting clicks", async () => {
  const [accessible, setAccessible] = createSignal(false);
  const onClick = vi.fn();
  const root = mount(() => (
    <Button<"a">
      render={(props) => <a {...props} href="#action" />}
      disabled
      accessibleWhenDisabled={accessible()}
      onClick={onClick}
    >
      Action
    </Button>
  ));
  const link = root.querySelector("a")!;
  await expect.poll(() => link.tabIndex).toBe(-1);
  expect(link.hasAttribute("disabled")).toBe(false);
  expect(link.style.pointerEvents).toBe("none");
  setAccessible(true);
  await expect.poll(() => link.tabIndex).toBe(0);
  expect(link.dataset.trulyDisabled).toBe("false");
  expect(link.style.pointerEvents).toBe("");
  for (const type of ["click", "auxclick"]) {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true });
    expect(link.dispatchEvent(event)).toBe(false);
  }
  expect(onClick).not.toHaveBeenCalled();
});

test("onFocusVisible can cancel the indicator on autofocus", async () => {
  let target: EventTarget | undefined;
  const root = mount(() => (
    <Button
      autoFocus
      onFocusVisible={(event) => {
        target = event.currentTarget;
        event.preventDefault();
      }}
    >
      Cancel
    </Button>
  ));
  const button = root.querySelector("button")!;
  await expect.poll(() => target).toBe(button);
  expect(document.activeElement).toBe(button);
  expect(button.hasAttribute("data-focus-visible")).toBe(false);
});

test("a spread can replace a ref without replacing the button", async () => {
  const first = vi.fn();
  const second = vi.fn();
  const [ref, setRef] = createSignal(() => first);
  const [title, setTitle] = createSignal("first");
  const root = mount(() => (
    <Button {...{ ref: ref(), title: title() }}>Action</Button>
  ));
  const button = root.querySelector("button")!;
  await expect.poll(() => first.mock.calls.length).toBe(1);
  setTitle("second");
  await expect.poll(() => button.title).toBe("second");
  expect(first).toHaveBeenCalledTimes(1);
  setRef(() => second);
  await expect.poll(() => second.mock.calls.length).toBe(1);
  expect(second).toHaveBeenCalledWith(button);
  expect(root.querySelector("button")).toBe(button);
});

test("preventing native Space activation preserves keyboard focus visibility", async () => {
  const root = mount(() => (
    <Button<"div"> render={(props) => <div {...props} />}>Action</Button>
  ));
  const button = root.querySelector("div")!;
  button.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  button.focus();
  const event = new KeyboardEvent("keydown", {
    key: " ",
    bubbles: true,
    cancelable: true,
  });
  button.dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
  await expect.poll(() => button.dataset.focusVisible).toBe("true");
});
