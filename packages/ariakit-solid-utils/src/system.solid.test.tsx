import { render } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import {
  createContext,
  createSignal,
  flush,
  merge,
  onCleanup,
  useContext,
} from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { page } from "vitest/browser";
import { createInstance } from "./index.ts";
import type { RenderProp, WrapInstance } from "./index.ts";

const Context = createContext<() => string>(() => "Unwrapped");

function ContextValue() {
  const value = useContext(Context);
  return <span>{value()}</span>;
}

function mount(content: () => JSX.Element) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const dispose = render(content, container);
  onTestFinished(() => {
    dispose();
    container.remove();
  });
}

test.each([false, true])(
  "adding, changing, and removing wrappers updates context (render callback: %s)",
  async (customRender) => {
    const [wrapper, setWrapper] = createSignal<WrapInstance>();
    const wrapFirst: WrapInstance = (content) => (
      <Context value={() => "First"}>{content()}</Context>
    );
    const wrapSecond: WrapInstance = (content) => (
      <Context value={() => "Second"}>{content()}</Context>
    );
    mount(() =>
      createInstance("div", {
        role: "status",
        get children() {
          return <ContextValue />;
        },
        render: customRender
          ? (props) => <section role={props.role}>{props.children}</section>
          : undefined,
        get wrapInstance() {
          return wrapper();
        },
      }),
    );

    await expect
      .poll(() => page.getByRole("status").element().textContent)
      .toBe("Unwrapped");
    setWrapper(() => wrapFirst);
    await expect
      .poll(() => page.getByRole("status").element().textContent)
      .toBe("First");
    setWrapper(() => wrapSecond);
    await expect
      .poll(() => page.getByRole("status").element().textContent)
      .toBe("Second");
    setWrapper(undefined);
    await expect
      .poll(() => page.getByRole("status").element().textContent)
      .toBe("Unwrapped");
  },
);

test("renderer changes and removal keep the current wrapper context", async () => {
  const [renderer, setRenderer] = createSignal<RenderProp<"div">>();
  const [value, setValue] = createSignal("First");
  const renderSection: RenderProp<"div"> = (props) => (
    <section role={props.role}>{props.children}</section>
  );
  const renderArticle: RenderProp<"div"> = (props) => (
    <article role={props.role}>{props.children}</article>
  );
  mount(() =>
    createInstance("div", {
      role: "status",
      get children() {
        return <ContextValue />;
      },
      get render() {
        return renderer();
      },
      wrapInstance: (content) => <Context value={value}>{content()}</Context>,
    }),
  );

  await expect
    .poll(() => page.getByRole("status").element().textContent)
    .toBe("First");
  setRenderer(() => renderSection);
  await expect
    .poll(() => page.getByRole("status").element().tagName)
    .toBe("SECTION");
  expect(page.getByRole("status").element().textContent).toBe("First");
  setValue("Second");
  await expect
    .poll(() => page.getByRole("status").element().textContent)
    .toBe("Second");
  setRenderer(() => renderArticle);
  await expect
    .poll(() => page.getByRole("status").element().tagName)
    .toBe("ARTICLE");
  expect(page.getByRole("status").element().textContent).toBe("Second");
  setRenderer(undefined);
  await expect
    .poll(() => page.getByRole("status").element().tagName)
    .toBe("DIV");
  expect(page.getByRole("status").element().textContent).toBe("Second");
});

test("a reactive spread can add and remove both rendering options", () => {
  const [custom, setCustom] = createSignal(false);
  const render: RenderProp<"div"> = (props) => <article role={props.role} />;
  const wrapInstance: WrapInstance = (content) => (
    <section>{content()}</section>
  );
  mount(() =>
    createInstance(
      "div",
      merge({ role: "status" as const }, () =>
        custom() ? { render, wrapInstance } : {},
      ),
    ),
  );
  const status = page.getByRole("status");
  expect(status.element().localName).toBe("div");
  setCustom(true);
  flush();
  expect(status.element().localName).toBe("article");
  expect(status.element().parentElement?.localName).toBe("section");
  expect(status.element().getAttributeNames()).toEqual(["role"]);
  setCustom(false);
  flush();
  expect(status.element().localName).toBe("div");
  expect(status.element().closest("section")).toBeNull();
});

test("prop updates preserve the element, input state, and ref lifetime", () => {
  const [title, setTitle] = createSignal<string | undefined>("first");
  const calls: string[] = [];
  const ref = (element: HTMLInputElement) => {
    calls.push(element.localName);
  };
  const [visible, setVisible] = createSignal(true);
  function Field() {
    onCleanup(() => calls.push("cleanup"));
    return createInstance("input", {
      ref,
      get title() {
        return title();
      },
      get onClick() {
        const name = title();
        return () => calls.push(name ?? "removed");
      },
    });
  }
  mount(() => <>{visible() && <Field />}</>);
  const input = page.getByRole("textbox").element() as HTMLInputElement;
  input.value = "Ada";
  input.click();
  setTitle(undefined);
  flush();
  expect(page.getByRole("textbox").element()).toBe(input);
  expect(input.value).toBe("Ada");
  expect(input.hasAttribute("title")).toBe(false);
  input.click();
  setVisible(false);
  flush();
  expect(calls).toEqual(["input", "first", "removed", "cleanup"]);
});
