import { render } from "@solidjs/web";
import { flush } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { CompositeItem } from "./composite-item.tsx";
import { CompositeOverflowDisclosure } from "./composite-overflow-disclosure.ts";
import { createCompositeOverflowStore } from "./composite-overflow-store.ts";
import type { CompositeOverflowStore } from "./composite-overflow-store.ts";
import { CompositeOverflow } from "./composite-overflow.tsx";
import { createCompositeStore } from "./composite-store.ts";
import type { CompositeStore } from "./composite-store.ts";
import { Composite } from "./composite.tsx";

test("overflow keeps hidden items reachable and registers the disclosure only during focus", async () => {
  const root = document.body.appendChild(document.createElement("div"));
  let composite!: CompositeStore;
  let overflow!: CompositeOverflowStore;
  const dispose = render(() => {
    composite = createCompositeStore();
    overflow = createCompositeOverflowStore();
    return (
      <Composite store={composite}>
        <CompositeItem id="first">First</CompositeItem>
        <CompositeOverflowDisclosure store={overflow} id="more">
          More
        </CompositeOverflowDisclosure>
        <CompositeOverflow
          store={overflow}
          wrapperProps={{ "data-wrapper": "" }}
        >
          <CompositeItem id="extra">Extra</CompositeItem>
        </CompositeOverflow>
      </Composite>
    );
  }, root);
  onTestFinished(() => {
    dispose();
    root.remove();
  });
  flush();
  const wrapper = root.querySelector<HTMLElement>("[data-wrapper]")!;
  const button = root.querySelector<HTMLButtonElement>("#more")!;
  const extra = root.querySelector<HTMLButtonElement>("#extra")!;
  expect(overflow.getState().disclosureElement).toBe(button);
  expect(wrapper.style.opacity).toBe("0");
  expect(wrapper.style.pointerEvents).toBe("none");
  expect(button.getAttribute("aria-hidden")).toBe("true");
  expect(composite.item("more")).toBeNull();
  button.focus();
  flush();
  await expect.poll(() => composite.item("more")?.element).toBe(button);
  expect(button.getAttribute("aria-hidden")).toBe("false");
  extra.focus();
  flush();
  await expect.poll(() => composite.item("more")).toBeNull();
  expect(overflow.getState().open).toBe(true);
  expect(wrapper.style.opacity).toBe("");
});
