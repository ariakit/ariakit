import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import type { FrameProps } from "@ariakit/ui/components/frame.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Heading,
  HeadingLevel,
} from "@ariakit/ui/components/heading.ariakit.react";
import {
  IconAdjustmentsHorizontal,
  IconArrowRight,
  IconCalendar,
  IconPlus,
} from "@tabler/icons-react";
import { getPhoto } from "../../photos.ts";

function Card({ className = "", ...props }: FrameProps) {
  return (
    <Frame
      $lighten
      $border
      $rounded="2xl"
      $p={5}
      $gap="auto"
      {...props}
      className={`flex flex-col justify-between shadow-sm ${className}`}
    />
  );
}

export default function Example() {
  return (
    <HeadingLevel level={3}>
      <div className="@container/trip w-[60rem] max-w-full">
        <div className="grid gap-4 @xl/trip:grid-cols-2 @3xl/trip:grid-cols-3">
          <Card className="@xl/trip:col-span-2" $p={7}>
            <div className="grid gap-2">
              <Heading $level={1}>Plan the trip together</Heading>
              <p className="ak-ink-70">
                One map, one list, and no more hotels in the group chat.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button $invert $size="lg" $rounded="full">
                <ButtonLabel>Start a trip</ButtonLabel>
                <ButtonSlot aria-hidden className="rtl:-scale-x-100">
                  <IconArrowRight />
                </ButtonSlot>
              </Button>
              <Button $size="lg" $rounded="full">
                See how it works
              </Button>
            </div>
          </Card>
          <Card className="items-center text-center @xl/trip:row-span-2">
            <div className="grid justify-items-center gap-3">
              <Avatar $layer="brand" $size={24}>
                <AvatarImage {...getPhoto("1507003211169-0a1dd7228f2d", 96)} />
                <AvatarFallback>OR</AvatarFallback>
              </Avatar>
              <div>
                <Heading $level={4}>Omar Reyes</Heading>
                <p className="ak-ink-70">Guide in Lisbon</p>
              </div>
              <p>Walks for people who would rather eat than queue.</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button $layer="brand" $rounded="full">
                Follow
              </Button>
              <Button $border $rounded="full">
                Message
              </Button>
            </div>
          </Card>
          <Card>
            <div>
              <Heading $level={5}>Three days in Porto</Heading>
              <p className="ak-ink-70 text-sm">Isla invited you to this trip</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button $layer="success">Join</Button>
              <Button $border>Decline</Button>
            </div>
          </Card>
          <Card>
            <div>
              <Heading $level={5}>Your calendar</Heading>
              <p className="ak-ink-70 text-sm">See who is free, and when</p>
            </div>
            <div className="flex">
              <Button $layer="#7c3aed">
                <ButtonSlot aria-hidden>
                  <IconCalendar />
                </ButtonSlot>
                <ButtonLabel>Connect</ButtonLabel>
              </Button>
            </div>
          </Card>
          <Card className="@3xl/trip:col-span-2">
            <div>
              <Heading $level={5}>12 places to stay</Heading>
              <p className="ak-ink-70 text-sm">Lisbon, March 4 to 8</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button $lightnessPush $size="xs">
                <ButtonSlot aria-hidden>
                  <IconAdjustmentsHorizontal />
                </ButtonSlot>
                <ButtonLabel>Sort by price</ButtonLabel>
              </Button>
              <Button $lightnessPush $size="xs">
                Under $120
              </Button>
              <Button $lightnessPush $size="xs">
                Breakfast
              </Button>
              <Button $size="xs">
                <ButtonSlot aria-hidden>
                  <IconPlus />
                </ButtonSlot>
                <ButtonLabel>Add filter</ButtonLabel>
              </Button>
            </div>
          </Card>
          <Card>
            <div>
              <Heading $level={5}>Delete this trip</Heading>
              <p className="ak-ink-70 text-sm">Nobody can open it again</p>
            </div>
            <div className="flex">
              <Button $layer="danger">Delete trip</Button>
            </div>
          </Card>
        </div>
      </div>
    </HeadingLevel>
  );
}
