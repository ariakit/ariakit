import { Button, Separator } from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { separator } from "@ariakit/ui/styles/separator";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

export default function Example() {
  const [vertical, setVertical] = createSignal(false);
  return (
    <div class={vertical() ? "flex items-center gap-2" : "grid gap-2"}>
      <Button {...styles(button)} onClick={() => setVertical(!vertical())}>
        Switch layout
      </Button>
      <Separator
        orientation={vertical() ? "vertical" : undefined}
        {...styles(separator, {
          class: vertical() ? "h-6 border-l" : undefined,
        })}
      />
      Preview
    </div>
  );
}
