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
  RadioCardLabel,
  RadioCardSlot,
  RadioGroup,
  RadioList,
} from "@ariakit/ui/components/radio.ariakit.react";
import { useId, useState } from "react";

const subtotal = 84;

const methods = [
  {
    value: "standard",
    label: "Standard",
    detail: "5 to 7 business days",
    price: 0,
  },
  {
    value: "express",
    label: "Express",
    detail: "2 business days",
    price: 12,
  },
  {
    value: "same-day",
    label: "Same day",
    detail: "Not available for 94107",
    price: 25,
    disabled: true,
  },
];

export default function Example() {
  const headingId = useId();
  const [value, setValue] = useState<string | number | null>("standard");
  const method = methods.find((item) => item.value === value);
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={<section aria-labelledby={headingId} />}
      className="grid w-[26rem] max-w-full gap-5 shadow-lg"
    >
      <div className="grid gap-1">
        <Heading $level={4} id={headingId}>
          Delivery
        </Heading>
        <HeadingDescription className="text-sm">
          To 410 Townsend Street, San Francisco 94107
        </HeadingDescription>
      </div>
      <RadioGroup
        aria-label="Shipping method"
        value={value}
        setValue={setValue}
      >
        <RadioList>
          {methods.map((item) => (
            <RadioCard
              key={item.value}
              value={item.value}
              disabled={item.disabled}
            >
              <RadioCardCheck />
              <RadioCardContent>
                <RadioCardLabel>{item.label}</RadioCardLabel>
                {/* Let the reason for disabling the card wrap so it stays
                    readable. */}
                <RadioCardDescription $truncate={false}>
                  {item.detail}
                </RadioCardDescription>
              </RadioCardContent>
              <RadioCardSlot $kind="text">
                {item.price ? `$${item.price}` : "Free"}
              </RadioCardSlot>
            </RadioCard>
          ))}
        </RadioList>
      </RadioGroup>
      <Button $layer="brand" $size="lg">
        Pay ${subtotal + (method?.price ?? 0)}
      </Button>
    </Frame>
  );
}
