import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { RollingNumber } from "@ariakit/ui/components/rolling-number.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { DicesIcon } from "lucide-react";
import { useState } from "react";

const noGrouping = { useGrouping: false };

function getRandomNumber() {
  return 10_000 + Math.floor(Math.random() * 90_000);
}

export default function Example() {
  const [number, setNumber] = useState(77_777);
  return (
    <Frame
      $lighten
      $rounded="2xl"
      $border
      $p={5}
      className="grid w-xs max-w-full gap-4 shadow-sm"
    >
      {/* The result is a status message, so screen readers read it after a
          spin. */}
      <div role="status" className="grid justify-items-center gap-2">
        <Text $size="sm" $ink={70}>
          Winning number
        </Text>
        <Frame
          $darken={0.5}
          $rounded="xl"
          $border
          $p={4}
          className="grid w-full place-items-center"
        >
          <RollingNumber
            value={number}
            format={noGrouping}
            locales="en-US"
            // Reels always spin forward, and each one stops 150 ms after the
            // reel on its left.
            trend={1}
            $duration={900}
            $stagger={150}
            $easing="overshoot"
            className="text-5xl font-semibold tracking-wide"
          />
        </Frame>
      </div>
      <Button
        $layer="brand"
        $kind="bevel"
        onClick={() => setNumber(getRandomNumber())}
      >
        <ButtonSlot>
          <DicesIcon />
        </ButtonSlot>
        <ButtonLabel>Spin</ButtonLabel>
      </Button>
    </Frame>
  );
}
