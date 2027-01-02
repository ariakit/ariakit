import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Tooltip } from "@ariakit/ui/components/tooltip.ariakit.react";
import {
  IconDownload,
  IconEye,
  IconHeart,
  IconShare,
  IconSparkles,
} from "@tabler/icons-react";

export default function Example() {
  return (
    <div className="flex max-w-[30rem] flex-wrap justify-center gap-3">
      {/* By default, the tooltip inverts the page colors. */}
      <Tooltip text="Download the PDF">
        <Button $lightnessPush>
          <ButtonSlot>
            <IconDownload aria-hidden />
          </ButtonSlot>
          <ButtonLabel>Download</ButtonLabel>
        </Button>
      </Tooltip>
      {/* The popover surface, with an edge. */}
      <Tooltip text="Open a preview" $invert={false}>
        <Button $lightnessPush>
          <ButtonSlot>
            <IconEye aria-hidden />
          </ButtonSlot>
          <ButtonLabel>Preview</ButtonLabel>
        </Button>
      </Tooltip>
      {/* A layer color keeps its hue. */}
      <Tooltip text="Available on the Pro plan" $layer="brand">
        <Button $lightnessPush>
          <ButtonSlot>
            <IconSparkles aria-hidden />
          </ButtonSlot>
          <ButtonLabel>Upgrade</ButtonLabel>
        </Button>
      </Tooltip>
      <Tooltip text="Share with your team" arrow>
        <Button $lightnessPush>
          <ButtonSlot>
            <IconShare aria-hidden />
          </ButtonSlot>
          <ButtonLabel>Share</ButtonLabel>
        </Button>
      </Tooltip>
      <Tooltip text="Add to favorites" $rounded="full">
        <Button $lightnessPush>
          <ButtonSlot>
            <IconHeart aria-hidden />
          </ButtonSlot>
          <ButtonLabel>Favorite</ButtonLabel>
        </Button>
      </Tooltip>
    </div>
  );
}
