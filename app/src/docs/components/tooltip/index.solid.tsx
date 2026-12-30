import { Tooltip, TooltipAnchor, TooltipProvider } from "@ariakit/solid";
import { link } from "@ariakit/ui/styles/link";
import { tooltip } from "@ariakit/ui/styles/tooltip";
import { createUniqueId } from "solid-js";

export default function Example() {
  const id = createUniqueId();
  return (
    <TooltipProvider>
      <TooltipAnchor<"a">
        aria-describedby={id}
        render={(props) => (
          <a {...props} href="https://github.com/ariakit/ariakit" />
        )}
        {...link.html()}
      >
        Ariakit on GitHub
      </TooltipAnchor>
      <Tooltip id={id} {...tooltip.html()}>
        Browse the code and report issues
      </Tooltip>
    </TooltipProvider>
  );
}
