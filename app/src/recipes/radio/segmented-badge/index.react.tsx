import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Glider } from "@ariakit/ui/components/glider.ariakit.react";
import {
  Heading,
  HeadingDescription,
} from "@ariakit/ui/components/heading.ariakit.react";
import {
  RadioCard,
  RadioCardLabel,
  RadioCardSlot,
  RadioGroup,
} from "@ariakit/ui/components/radio.ariakit.react";
import { useId, useState } from "react";

export default function Example() {
  const headingId = useId();
  const [billing, setBilling] = useState<string | number | null>("Yearly");
  const yearly = billing === "Yearly";
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={<section aria-labelledby={headingId} />}
      className="grid w-96 max-w-full gap-5 shadow-lg"
    >
      <div className="grid gap-1">
        <Heading $level={4} id={headingId}>
          Studio
        </Heading>
        <HeadingDescription className="text-sm">
          Unlimited projects for a small team.
        </HeadingDescription>
      </div>
      <RadioGroup
        aria-label="Billing"
        value={billing}
        setValue={setBilling}
        $kind="segmented"
        $size="sm"
        $rounded="full"
        $forceRounded
        className="justify-self-start"
      >
        <RadioCard value="Monthly" $kind="segmented" $invert>
          <RadioCardLabel>Monthly</RadioCardLabel>
        </RadioCard>
        <RadioCard value="Yearly" $kind="segmented" $invert>
          <RadioCardLabel>Yearly</RadioCardLabel>
          <RadioCardSlot $kind="box">
            <Badge $layer="success">Save 20%</Badge>
          </RadioCardSlot>
        </RadioCard>
        <Glider />
      </RadioGroup>
      <div role="status">
        <p>
          <span className="text-4xl font-semibold tracking-tight tabular-nums">
            {yearly ? "$24" : "$30"}
          </span>{" "}
          <span className="ak-ink-70">per month</span>
        </p>
        <p className="ak-ink-70 text-sm">
          {yearly ? "$288 billed once a year" : "$360 over a year"}
        </p>
      </div>
      <Button $layer="brand">Start free trial</Button>
    </Frame>
  );
}
