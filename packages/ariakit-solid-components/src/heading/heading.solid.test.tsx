import { render } from "@solidjs/web";
import { createSignal } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { HeadingLevel } from "./heading-level.tsx";
import { Heading } from "./heading.tsx";
import type { HeadingProps } from "./heading.tsx";

test("updates the native tag and custom heading level when a parent level changes", async () => {
  const container = document.createElement("div");
  const [level, setLevel] = createSignal<1 | 4>(1);
  let custom: HTMLElement | undefined;
  const dispose = render(
    () => (
      <HeadingLevel level={level()}>
        <HeadingLevel>
          <Heading>Chapter</Heading>
          <Heading
            ref={(element) => {
              custom = element;
            }}
            render={(props) => <div {...props} />}
          >
            Appendix
          </Heading>
        </HeadingLevel>
      </HeadingLevel>
    ),
    container,
  );
  onTestFinished(dispose);

  const tag = () => container.firstElementChild?.tagName;
  const ariaLevel = () => custom?.getAttribute("aria-level");
  await expect.poll(tag).toBe("H2");
  await expect.poll(ariaLevel).toBe("2");
  setLevel(4);
  await expect.poll(tag).toBe("H5");
  await expect.poll(ariaLevel).toBe("5");
});

test("restores native semantics when a custom renderer changes", async () => {
  const container = document.createElement("div");
  const [renderer, setRenderer] = createSignal<HeadingProps["render"]>();
  const dispose = render(
    () => (
      <HeadingLevel level={3}>
        <Heading render={renderer()}>Chapter</Heading>
      </HeadingLevel>
    ),
    container,
  );
  onTestFinished(dispose);

  setRenderer(() => (props) => <div {...props} />);
  await expect
    .poll(() => container.firstElementChild?.getAttribute("aria-level"))
    .toBe("3");
  setRenderer(() => (props) => <h2 {...props} />);
  await expect.poll(() => container.firstElementChild?.tagName).toBe("H2");
  expect(container.firstElementChild?.hasAttribute("role")).toBe(false);
  expect(container.firstElementChild?.hasAttribute("aria-level")).toBe(false);
  setRenderer(undefined);
  await expect.poll(() => container.firstElementChild?.tagName).toBe("H3");
});
