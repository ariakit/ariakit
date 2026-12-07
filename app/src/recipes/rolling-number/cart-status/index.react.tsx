import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { RollingNumber } from "@ariakit/ui/components/rolling-number.ariakit.react";
import {
  SlotFrame,
  SlotFrameContent,
  SlotFrameSlot,
  SlotFrameText,
} from "@ariakit/ui/components/slot-frame.ariakit.react";
import { Tooltip } from "@ariakit/ui/components/tooltip.ariakit.react";
import { CoffeeIcon, MinusIcon, ShoppingBagIcon } from "lucide-react";
import { useState } from "react";

export default function Example() {
  const [count, setCount] = useState(0);
  return (
    <Frame
      $lighten
      $rounded="2xl"
      $border
      $p={5}
      className="grid w-xs max-w-full gap-4 shadow-sm"
    >
      <Frame
        $layer="brand"
        $mix={15}
        $rounded="xl"
        className="grid aspect-3/2 place-items-center"
      >
        <CoffeeIcon aria-hidden className="size-10" />
      </Frame>
      <SlotFrame $p="none">
        <SlotFrameContent>
          <SlotFrameText $weight="semibold">Stoneware mug</SlotFrameText>
          <SlotFrameText $size="sm" $ink={70}>
            Speckled glaze, 12 oz.
          </SlotFrameText>
        </SlotFrameContent>
        <SlotFrameSlot $kind="text" className="font-medium">
          $24
        </SlotFrameSlot>
      </SlotFrame>
      <div className="flex gap-2">
        <Button
          $layer="brand"
          $kind="bevel"
          className="grow"
          onClick={() => setCount(count + 1)}
        >
          Add to cart
        </Button>
        <Tooltip text="Remove one">
          <Button
            aria-label="Remove one"
            $kind="bevel"
            disabled={!count}
            accessibleWhenDisabled
            onClick={() => setCount(Math.max(count - 1, 0))}
          >
            <ButtonSlot>
              <MinusIcon />
            </ButtonSlot>
          </Button>
        </Tooltip>
      </div>
      <Frame $cover $darken={0.5} $divide="inherit">
        <SlotFrame $p="none" $size="sm">
          <SlotFrameSlot aria-hidden $ink={70}>
            <ShoppingBagIcon />
          </SlotFrameSlot>
          {/* A status message is read after the action, so screen readers say
              the new count once, as a whole phrase. */}
          <SlotFrameText role="status">
            <RollingNumber
              value={count}
              locales="en-US"
              className="font-semibold"
            />{" "}
            {count === 1 ? "item" : "items"} in your cart
          </SlotFrameText>
        </SlotFrame>
      </Frame>
    </Frame>
  );
}
