import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import type { ButtonProps } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import type { TablerIcon } from "@tabler/icons-react";
import {
  IconBookmark,
  IconBookmarkFilled,
  IconHeart,
  IconHeartFilled,
  IconRepeat,
} from "@tabler/icons-react";
import { useState } from "react";
import { getPhoto } from "../../photos.ts";

interface PostActionProps {
  label: string;
  icon: TablerIcon;
  /** The color of the pressed button. */
  color: ButtonProps["$selectedLayer"];
  /** Replaces the icon while the button is pressed. */
  pressedIcon?: TablerIcon;
  /** How many other people did the same. */
  count?: number;
  defaultPressed?: boolean;
  className?: string;
}

function PostAction({
  label,
  icon,
  color,
  pressedIcon = icon,
  count,
  defaultPressed = false,
  className,
}: PostActionProps) {
  const [pressed, setPressed] = useState(defaultPressed);
  const Icon = pressed ? pressedIcon : icon;
  const total = count == null ? undefined : count + Number(pressed);
  return (
    // The name stays the same, and the description tells the count, which
    // changes with the state.
    <Button
      aria-label={label}
      aria-description={total == null ? undefined : `${total} people`}
      aria-pressed={pressed}
      onClick={() => setPressed(!pressed)}
      $selectedLayer={color}
      $rounded="full"
      className={className}
    >
      <ButtonSlot>
        <Icon aria-hidden />
      </ButtonSlot>
      {total != null && (
        <ButtonLabel className="tabular-nums">{total}</ButtonLabel>
      )}
    </Button>
  );
}

export default function Example() {
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={4}
      render={<article aria-label="Post by Isla Morgan" />}
      className="grid w-96 max-w-full gap-4 shadow-sm"
    >
      <div className="flex items-center gap-3">
        <Avatar $layer="brand" $size={10}>
          <AvatarImage {...getPhoto("1494790108377-be9c29b29330", 40)} />
          <AvatarFallback>IM</AvatarFallback>
        </Avatar>
        <div className="text-sm">
          <p className="font-semibold">Isla Morgan</p>
          <p className="ak-ink-70">Isle of Skye · 2h</p>
        </div>
      </div>
      <p>
        Five hours of rain, ten minutes of this. I would walk up here again
        tomorrow.
      </p>
      <Frame
        $p="none"
        render={
          <img
            {...getPhoto("1470071459604-3b5ec3a7fe05", 352, 220)}
            alt="Clouds over green cliffs as the sun comes up"
          />
        }
        className="aspect-8/5 w-full object-cover"
      />
      <ButtonGroup
        aria-label="Post actions"
        $p="none"
        $rounded="full"
        $forceRounded
      >
        <PostAction
          label="Like"
          icon={IconHeart}
          pressedIcon={IconHeartFilled}
          color="danger"
          count={128}
          defaultPressed
        />
        <PostAction
          label="Repost"
          icon={IconRepeat}
          color="success"
          count={24}
        />
        <PostAction
          label="Save"
          icon={IconBookmark}
          pressedIcon={IconBookmarkFilled}
          color="brand"
          defaultPressed
          className="ms-auto"
        />
      </ButtonGroup>
    </Frame>
  );
}
