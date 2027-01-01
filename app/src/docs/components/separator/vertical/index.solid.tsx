import { Separator } from "@ariakit/solid";
import { frame } from "@ariakit/ui/styles/frame";
import { separator } from "@ariakit/ui/styles/separator";

export default function Example() {
  return (
    <div
      {...frame.html({
        $rounded: "xl",
        $p: 4,
        $lighten: true,
        class: "flex gap-2 shadow",
      })}
    >
      Item
      <Separator
        orientation="vertical"
        {...separator.html({
          $line: "solid",
          $my: 0,
          class: "h-auto border-s border-bs-0",
        })}
      />
      Item
    </div>
  );
}
