import { render } from "@solidjs/web";
import { createSignal } from "solid-js";
import { expect, onTestFinished, test } from "vitest";
import { VisuallyHidden } from "./visually-hidden.tsx";
import type { VisuallyHiddenProps } from "./visually-hidden.tsx";

test("merges object and string style overrides with the hidden styles", async () => {
  const container = document.createElement("div");
  const [style, setStyle] = createSignal<VisuallyHiddenProps["style"]>({
    position: "fixed",
  });
  const dispose = render(
    () => <VisuallyHidden style={style()}>Undo</VisuallyHidden>,
    container,
  );
  onTestFinished(dispose);

  const span = container.querySelector("span")!;
  expect(span.style.position).toBe("fixed");
  expect(span.style.clipPath).toBe("inset(50%)");
  setStyle("width: 2px;");
  await expect.poll(() => span.style.width).toBe("2px");
  expect(span.style.position).toBe("absolute");
  expect(span.style.clipPath).toBe("inset(50%)");
});
