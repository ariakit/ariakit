import { Button, VisuallyHidden } from "@ariakit/solid";
import type { VisuallyHiddenProps } from "@ariakit/solid";
import { createSignal } from "solid-js";

export default function Example() {
  const [style, setStyle] = createSignal<VisuallyHiddenProps["style"]>();
  return (
    <Button
      onClick={() => setStyle(style() ? "width: 2px;" : { position: "fixed" })}
    >
      <span aria-hidden="true">↶</span>
      <VisuallyHidden style={style()}>Undo</VisuallyHidden>
    </Button>
  );
}
