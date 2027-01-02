import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  RadioCard,
  RadioCardContent,
  RadioCardGrid,
  RadioCardLabel,
  RadioGroup,
} from "@ariakit/ui/components/radio.ariakit.react";
import {
  IconMoodAngry,
  IconMoodEmpty,
  IconMoodHappy,
  IconMoodSad,
  IconMoodSmile,
} from "@tabler/icons-react";
import { useState } from "react";
import { getPhoto } from "../../photos.ts";

const ratings = [
  { value: "terrible", label: "Terrible", icon: IconMoodAngry },
  { value: "bad", label: "Bad", icon: IconMoodSad },
  { value: "okay", label: "Okay", icon: IconMoodEmpty },
  { value: "good", label: "Good", icon: IconMoodSmile },
  { value: "great", label: "Great", icon: IconMoodHappy },
];

export default function Example() {
  const [rating, setRating] = useState<string | number | null>("good");
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={<section aria-label="Feedback" />}
      className="grid w-[26rem] max-w-full gap-5 shadow-lg"
    >
      <div className="flex items-center gap-3">
        <Avatar $size={10}>
          <AvatarImage {...getPhoto("1507003211169-0a1dd7228f2d", 40)} />
          <AvatarFallback>OR</AvatarFallback>
        </Avatar>
        <div>
          <p className="font-medium">Omar closed the chat</p>
          <p className="ak-ink-70 text-sm">Your refund is on its way.</p>
        </div>
      </div>
      <RadioGroup
        label="How was the support you got?"
        value={rating}
        setValue={setRating}
      >
        {/* This size fits five columns in the card, and no empty sixth one. */}
        <RadioCardGrid $minItemSize="3.6rem" $gap="md">
          {ratings.map((item) => (
            <RadioCard
              key={item.value}
              value={item.value}
              $orientation="vertical"
              $p={2}
              $px="0.25rem"
            >
              <RadioCardContent className="items-center gap-1 text-center">
                {/* The face is decoration, and the word names the option. */}
                <item.icon aria-hidden className="size-7" stroke={1.5} />
                <RadioCardLabel className="text-sm">
                  {item.label}
                </RadioCardLabel>
              </RadioCardContent>
            </RadioCard>
          ))}
        </RadioCardGrid>
      </RadioGroup>
      <div className="flex justify-between gap-2">
        {/* A click on a checked radio doesn't uncheck it, so a button clears
            the rating. */}
        <Button
          disabled={rating == null}
          accessibleWhenDisabled
          onClick={() => setRating(null)}
        >
          Clear
        </Button>
        <Button $layer="brand" disabled={rating == null} accessibleWhenDisabled>
          Send feedback
        </Button>
      </div>
    </Frame>
  );
}
