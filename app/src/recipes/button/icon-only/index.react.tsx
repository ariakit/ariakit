import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import type { ButtonProps } from "@ariakit/ui/components/button.ariakit.react";
import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Heading,
  HeadingLevel,
} from "@ariakit/ui/components/heading.ariakit.react";
import { Separator } from "@ariakit/ui/components/separator.ariakit.react";
import { Tooltip } from "@ariakit/ui/components/tooltip.ariakit.react";
import {
  IconArchive,
  IconArrowBackUp,
  IconBell,
  IconPencil,
  IconSearch,
  IconTrash,
} from "@tabler/icons-react";
import { getPhoto } from "../../photos.ts";

interface IconButtonProps extends Omit<ButtonProps, "recipe"> {
  /** Names the button, and shows in its tooltip. */
  label: string;
}

function IconButton({ label, ...props }: IconButtonProps) {
  return (
    <Tooltip text={label}>
      <Button aria-label={label} {...props} />
    </Tooltip>
  );
}

export default function Example() {
  return (
    <Frame
      $lighten
      $border
      $rounded="2xl"
      $p={4}
      $gap="auto"
      className="grid w-[28rem] max-w-full shadow-sm"
    >
      <div className="flex items-center justify-between gap-4">
        <HeadingLevel level={3}>
          <Heading $level={4}>Inbox</Heading>
        </HeadingLevel>
        <div className="flex gap-2">
          <IconButton label="Search" $lightnessPush $rounded="full">
            <ButtonSlot>
              <IconSearch aria-hidden />
            </ButtonSlot>
          </IconButton>
          <IconButton
            label="Notifications, 3 unread"
            $lightnessPush
            $rounded="full"
          >
            <ButtonSlot>
              <IconBell aria-hidden />
            </ButtonSlot>
            <ButtonSlot $kind="box" $floating aria-hidden>
              <Badge $kind="solid" $layer="danger" $round>
                3
              </Badge>
            </ButtonSlot>
          </IconButton>
          <IconButton label="New message" $layer="brand" $rounded="full">
            <ButtonSlot>
              <IconPencil aria-hidden />
            </ButtonSlot>
          </IconButton>
        </div>
      </div>
      {/* The gap of the card is the only space around the line. */}
      <Separator $line="solid" $edgeWeight="normal" $my={0} />
      <article aria-label="Message from Isla Morgan" className="grid gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <div className="flex flex-1 basis-40 items-center gap-3">
            <Avatar $layer="brand" $size={10}>
              <AvatarImage {...getPhoto("1494790108377-be9c29b29330", 40)} />
              <AvatarFallback>IM</AvatarFallback>
            </Avatar>
            <div className="text-sm">
              <p className="font-semibold">Isla Morgan</p>
              <p className="ak-ink-70">9:41 AM</p>
            </div>
          </div>
          {/* These buttons have no surface, so the last icon ends where the
              message ends. */}
          <div className="-me-2.5 flex">
            <IconButton label="Reply">
              <ButtonSlot>
                <IconArrowBackUp aria-hidden />
              </ButtonSlot>
            </IconButton>
            <IconButton label="Archive">
              <ButtonSlot>
                <IconArchive aria-hidden />
              </ButtonSlot>
            </IconButton>
            <IconButton label="Delete">
              <ButtonSlot>
                <IconTrash aria-hidden />
              </ButtonSlot>
            </IconButton>
          </div>
        </div>
        <p>
          The photos from Saturday are up. Which one do you want on the wall?
        </p>
      </article>
    </Frame>
  );
}
