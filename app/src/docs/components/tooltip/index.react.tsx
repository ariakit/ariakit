import {
  Button,
  Tooltip,
  TooltipAnchor,
  TooltipProvider,
} from "@ariakit/react";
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
        <BookmarkIcon className="size-[1em]" />
      </TooltipAnchor>
      <Tooltip {...tooltip.jsx()}>Bookmark</Tooltip>
    </TooltipProvider>
  );
}
