import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  AvatarSlot,
} from "@ariakit/ui/components/avatar.ariakit.react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { IconCheck } from "@tabler/icons-react";
import { useState } from "react";
import { getPhoto } from "../../photos.ts";

export default function Example() {
  const [following, setFollowing] = useState(false);
  return (
    <Frame
      $lighten
      $border
      $rounded="2xl"
      $p={5}
      render={<article aria-label="Omar Reyes" />}
      className="grid w-72 max-w-full gap-4 text-sm shadow-sm"
    >
      <div className="flex items-center justify-between gap-4">
        <Avatar $layer="brand" $size={16}>
          <AvatarImage {...getPhoto("1507003211169-0a1dd7228f2d", 56)} />
          <AvatarFallback>OR</AvatarFallback>
          <AvatarSlot $layer="success">
            <IconCheck aria-hidden stroke={4} />
          </AvatarSlot>
        </Avatar>
        <Button
          $layer={following ? undefined : "brand"}
          $lightnessPush={following}
          onClick={() => setFollowing(!following)}
        >
          {following ? "Unfollow" : "Follow"}
        </Button>
      </div>
      <div>
        <p className="text-base font-semibold">Omar Reyes</p>
        <p className="ak-ink-70">Engineer in Lisbon · Available</p>
      </div>
      <p>Builds the parts of the app that nobody sees.</p>
    </Frame>
  );
}
