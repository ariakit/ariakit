import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  RadioCard,
  RadioCardCheck,
  RadioCardLabel,
  RadioGroup,
  RadioList,
} from "@ariakit/ui/components/radio.ariakit.react";
import { useState } from "react";
import { getPhoto } from "../../photos.ts";

const features = [
  { value: "dark", label: "Dark mode for reports", votes: 96 },
  { value: "export", label: "Export to spreadsheet", votes: 141 },
  { value: "mobile", label: "Mobile app", votes: 175 },
];

const voteCount = features.reduce((sum, feature) => sum + feature.votes, 0);

export default function Example() {
  const [choice, setChoice] = useState<string | number | null>(null);
  const [voted, setVoted] = useState(false);
  const feature = features.find((item) => item.value === choice);
  const share =
    feature && Math.round(((feature.votes + 1) / (voteCount + 1)) * 100);
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      className="grid w-96 max-w-full gap-4 shadow-lg"
      render={
        <form
          aria-label="Poll"
          onSubmit={(event) => {
            event.preventDefault();
            setVoted(true);
          }}
        />
      }
    >
      <div className="flex items-center gap-3">
        <Avatar $size={10}>
          <AvatarImage {...getPhoto("1494790108377-be9c29b29330", 40)} />
          <AvatarFallback>MC</AvatarFallback>
        </Avatar>
        <div>
          <p className="font-medium">Maya Chen</p>
          <p className="ak-ink-70 text-sm">Poll, 2 days left</p>
        </div>
      </div>
      <RadioGroup
        label="What should we build next?"
        value={choice}
        setValue={setChoice}
        disabled={voted}
      >
        <RadioList>
          {features.map((item) => (
            <RadioCard key={item.value} value={item.value}>
              <RadioCardCheck />
              <RadioCardLabel $truncate={false}>{item.label}</RadioCardLabel>
            </RadioCard>
          ))}
        </RadioList>
      </RadioGroup>
      <div className="flex items-center justify-between gap-3">
        <p role="status" className="ak-ink-70 text-sm">
          {voted
            ? `Thanks. ${share}% picked the same.`
            : `${voteCount} votes so far`}
        </p>
        {/* The button keeps focus after the vote, so it stays focusable while
            disabled. */}
        <Button
          type="submit"
          $layer="brand"
          disabled={choice == null || voted}
          accessibleWhenDisabled
        >
          Vote
        </Button>
      </div>
    </Frame>
  );
}
