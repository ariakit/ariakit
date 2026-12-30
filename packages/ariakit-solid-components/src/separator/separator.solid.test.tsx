import { render } from "@solidjs/web";
import { createSignal } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { Separator } from "./separator.tsx";

test("updates the separator orientation without forwarding the option", async () => {
  const container = document.createElement("div");
  const [orientation, setOrientation] = createSignal<"vertical">();
  const dispose = render(
    () => <Separator orientation={orientation()} />,
    container,
  );
  onTestFinished(dispose);

  const separator = container.querySelector("hr")!;
  const ariaOrientation = () => separator.getAttribute("aria-orientation");
  expect(ariaOrientation()).toBe("horizontal");
  setOrientation("vertical");
  await expect.poll(ariaOrientation).toBe("vertical");
  expect(separator.hasAttribute("orientation")).toBe(false);
});
