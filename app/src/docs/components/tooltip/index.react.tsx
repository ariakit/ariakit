import {
  Button,
  Tooltip,
  TooltipAnchor,
  TooltipProvider,
} from "@ariakit/react";
import { ButtonSlot } from "@ariakit/ui/components/button.ariakit.react";
import { button } from "@ariakit/ui/styles/button";
import { tooltip } from "@ariakit/ui/styles/tooltip";
import { IconBookmark } from "@tabler/icons-react";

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
          <IconBookmark aria-hidden />
        </ButtonSlot>
      </TooltipAnchor>
      <Tooltip {...tooltip.jsx()}>Bookmark</Tooltip>
    </TooltipProvider>
  );
}
