import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { IconChevronUp } from "@tabler/icons-react";
import { useState } from "react";

export default function Example() {
  const [voted, setVoted] = useState(false);
  const votes = voted ? 10 : 9;
  return (
    <Button
      aria-pressed={voted}
      aria-description={`${votes} votes`}
      onClick={() => setVoted(!voted)}
      $lightnessPush
      $selectedInvert
    >
      <ButtonSlot aria-hidden>
        <IconChevronUp />
      </ButtonSlot>
      <ButtonLabel>Upvote</ButtonLabel>
      <ButtonSlot $kind="box" aria-hidden>
        <Badge $kind="solid" $round>
          {votes}
        </Badge>
      </ButtonSlot>
    </Button>
  );
}
