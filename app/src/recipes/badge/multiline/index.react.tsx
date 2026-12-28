import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import {
  SlotFrame,
  SlotFrameContent,
  SlotFrameSlot,
  SlotFrameText,
} from "@ariakit/ui/components/slot-frame.ariakit.react";

export default function Example() {
  return (
    <SlotFrame $p={4} $border $rounded="xl" className="w-80 max-w-full">
      <SlotFrameContent>
        <SlotFrameText $weight="medium">Cedar Falls day pass</SlotFrameText>
        <SlotFrameText $size="sm" $ink={70}>
          June 14 · 2 adults
        </SlotFrameText>
      </SlotFrameContent>
      <SlotFrameSlot $kind="box">
        <Badge $layer="transparent" $border $edgeWeight="normal">
          Valid
        </Badge>
      </SlotFrameSlot>
    </SlotFrame>
  );
}
