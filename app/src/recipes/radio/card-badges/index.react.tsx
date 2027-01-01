import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Heading,
  HeadingDescription,
} from "@ariakit/ui/components/heading.ariakit.react";
import {
  RadioCard,
  RadioCardCheck,
  RadioCardContent,
  RadioCardDescription,
  RadioCardGrid,
  RadioCardLabel,
  RadioCardSlot,
  RadioGroup,
} from "@ariakit/ui/components/radio.ariakit.react";
import { useId, useState } from "react";

const plans = [
  { value: "hobby", label: "Hobby", price: "$0", detail: "1 project, 1 GB" },
  {
    value: "pro",
    label: "Pro",
    price: "$12",
    detail: "20 projects, 50 GB",
    popular: true,
  },
  {
    value: "team",
    label: "Team",
    price: "$25",
    detail: "No limits, 10 people",
  },
];

export default function Example() {
  const headingId = useId();
  const [value, setValue] = useState<string | number | null>("pro");
  const currentPlan = plans.find((plan) => plan.value === value);
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={<section aria-labelledby={headingId} />}
      className="grid w-[44rem] max-w-full gap-5 shadow-lg"
    >
      <div className="grid gap-1">
        <Heading $level={4} id={headingId}>
          Your trial ends on Friday
        </Heading>
        <HeadingDescription className="text-sm">
          Pick a plan to keep your projects. You can change it at any time.
        </HeadingDescription>
      </div>
      <RadioGroup aria-label="Plan" value={value} setValue={setValue}>
        <RadioCardGrid $minItemSize="11rem">
          {plans.map((plan) => (
            <RadioCard
              key={plan.value}
              value={plan.value}
              $orientation="vertical"
              $p={4}
            >
              <RadioCardCheck />
              <RadioCardContent>
                <RadioCardLabel>{plan.label}</RadioCardLabel>
                <RadioCardDescription $truncate={false}>
                  <span className="ak-ink-100 text-2xl font-semibold">
                    {plan.price}
                  </span>{" "}
                  per month <span className="block">{plan.detail}</span>
                </RadioCardDescription>
              </RadioCardContent>
              {/* A vertical card shows the content below the top row, so the
                  badge can come after the label in the source. The radio is
                  then named "Pro Popular". */}
              {plan.popular && (
                <RadioCardSlot $kind="box">
                  <Badge $kind="solid">Popular</Badge>
                </RadioCardSlot>
              )}
            </RadioCard>
          ))}
        </RadioCardGrid>
      </RadioGroup>
      {/* The width fits the longest plan, so the button keeps its size. */}
      <Button $layer="brand" className="min-w-52 justify-self-end">
        Continue with {currentPlan?.label}
      </Button>
    </Frame>
  );
}
