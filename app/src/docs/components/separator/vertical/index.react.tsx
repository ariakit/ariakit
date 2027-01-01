import { Separator } from "@ariakit/react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { separator } from "@ariakit/ui/styles/separator";

export default function Example() {
  return (
    <Frame $rounded="xl" $p={4} $lighten className="flex gap-2 shadow">
      Item
      <Separator
        orientation="vertical"
        {...separator.jsx({
          $line: "solid",
          $my: 0,
          className: "h-auto border-s border-bs-0",
        })}
      />
      Item
    </Frame>
  );
}
