import {
  Button,
  Tooltip,
  TooltipAnchor,
  TooltipProvider,
} from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { tooltip } from "@ariakit/ui/styles/tooltip";

export default function Example() {
  return (
    <TooltipProvider>
      <TooltipAnchor
        render={
          <Button
            disabled
            accessibleWhenDisabled
            aria-describedby="delete-reason"
            {...button.jsx({ $lightnessPush: true })}
          />
        }
      >
        Delete
      </TooltipAnchor>
      <Tooltip id="delete-reason" {...tooltip.jsx()}>
        Only the owner can delete this file
      </Tooltip>
    </TooltipProvider>
  );
}
