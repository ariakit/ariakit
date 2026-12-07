import { Avatar } from "@ariakit/ui/components/avatar.ariakit.react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { RollingNumber } from "@ariakit/ui/components/rolling-number.ariakit.react";
import {
  SlotFrame,
  SlotFrameContent,
  SlotFrameSlot,
  SlotFrameText,
} from "@ariakit/ui/components/slot-frame.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import type { ReactNode } from "react";
import { useState } from "react";

const FOLLOWERS = 1299;

interface StatProps {
  label: string;
  children: ReactNode;
}

function Stat({ label, children }: StatProps) {
  return (
    // The term comes first for screen readers, and the number shows above it.
    <div className="flex flex-col-reverse items-center gap-0.5">
      <Text render={<dt />} $size="sm" $ink={70}>
        {label}
      </Text>
      <Text render={<dd />} $size="xl" $weight="semibold">
        {children}
      </Text>
    </div>
  );
}

export default function Example() {
  const [following, setFollowing] = useState(false);
  return (
    <Frame
      $lighten
      $rounded="2xl"
      $border
      $p={5}
      className="grid w-sm max-w-full gap-5 shadow-sm"
    >
      <div className="flex items-center gap-3">
        <SlotFrame $p="none" className="min-w-0 flex-1">
          <SlotFrameSlot $kind="box" $rowSpan={2}>
            <Avatar $layer="brand">MC</Avatar>
          </SlotFrameSlot>
          <SlotFrameContent>
            <SlotFrameText $weight="semibold">Maya Chen</SlotFrameText>
            <SlotFrameText $size="sm" $ink={70}>
              @maya
            </SlotFrameText>
          </SlotFrameContent>
        </SlotFrame>
        {/* The button is outside the slot frame, which has no radius, so the
            button keeps its own. */}
        <Button
          $layer={following ? undefined : "brand"}
          $kind="bevel"
          onClick={() => setFollowing(!following)}
        >
          {following ? "Unfollow" : "Follow"}
        </Button>
      </div>
      <Frame $cover $darken={0.5} $divide="inherit">
        <dl className="grid grid-cols-3 gap-2">
          <Stat label="Followers">
            <RollingNumber
              value={following ? FOLLOWERS + 1 : FOLLOWERS}
              locales="en-US"
            />
          </Stat>
          <Stat label="Following">312</Stat>
          <Stat label="Posts">87</Stat>
        </dl>
      </Frame>
    </Frame>
  );
}
