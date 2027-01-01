import {
  Button,
  Tooltip,
  TooltipAnchor,
  TooltipProvider,
} from "@ariakit/react";
import { ButtonSlot } from "@ariakit/ui/components/button.ariakit.react";
import { button } from "@ariakit/ui/styles/button";
import { tooltip } from "@ariakit/ui/styles/tooltip";
import { BookmarkIcon } from "lucide-react";

export default function Example() {
  return (
    <TooltipProvider>
      <TooltipAnchor
        render={
          <Button
            aria-label="Bookmark"
            {...button.jsx({ $lightnessPush: true })}
          />
        }
      >
        <ButtonSlot>
          <BookmarkIcon />
        </ButtonSlot>
      </TooltipAnchor>
      <Tooltip {...tooltip.jsx()}>Bookmark</Tooltip>
    </TooltipProvider>
  );
}
