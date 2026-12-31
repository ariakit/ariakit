import { Tooltip, TooltipAnchor, TooltipProvider } from "@ariakit/react";
import { link } from "@ariakit/ui/styles/link";
import { tooltip } from "@ariakit/ui/styles/tooltip";
import { useId } from "react";

export default function Example() {
  const id = useId();
  return (
    <TooltipProvider>
      <TooltipAnchor
        aria-describedby={id}
        render={<a href="https://github.com/ariakit/ariakit" />}
        {...link.jsx()}
      >
        Ariakit on GitHub
      </TooltipAnchor>
      <Tooltip id={id} {...tooltip.jsx()}>
        Browse the code and report issues
      </Tooltip>
    </TooltipProvider>
  );
}
