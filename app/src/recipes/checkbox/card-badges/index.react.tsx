import * as ak from "@ariakit/react";
import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  CheckboxCard,
  CheckboxCardCheck,
  CheckboxCardContent,
  CheckboxCardDescription,
  CheckboxCardLabel,
  CheckboxCardLabelRow,
  CheckboxCardSlot,
  CheckboxGroup,
  CheckboxList,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { useId, useState } from "react";
import { getPhoto } from "../../photos.ts";

const laptopPrice = 1299;

const addOns = [
  {
    value: "warranty",
    label: "Extended warranty",
    description: "Two more years of free repairs",
    price: 49,
    badge: "Popular",
  },
  {
    value: "setup",
    label: "Home setup",
    description: "We install it and move your data",
    price: 29,
    badge: "New",
  },
  {
    value: "wrap",
    label: "Gift wrap",
    description: "Wrapped in paper with a card",
    price: 5,
  },
];

function formatPrice(price: number) {
  return `$${price.toLocaleString("en-US")}`;
}

export default function Example() {
  const headingId = useId();
  const [selected, setSelected] = useState(["warranty"]);
  const total = addOns
    .filter((addOn) => selected.includes(addOn.value))
    .reduce((sum, addOn) => sum + addOn.price, laptopPrice);
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={<section aria-labelledby={headingId} />}
      className="grid w-[26rem] max-w-full gap-5 shadow-lg"
    >
      <div className="flex items-center gap-3">
        <Frame
          $lightnessPush
          $rounded="xl"
          $p="none"
          render={
            <img {...getPhoto("1499951360447-b19be8fe80f5", 56)} alt="" />
          }
          className="size-14 object-cover"
        />
        <div className="min-w-0 flex-1">
          <Heading $level={5} id={headingId}>
            Studio 14 laptop
          </Heading>
          <p className="ak-ink-70 text-sm">16 GB memory, 512 GB storage</p>
        </div>
        <p className="font-medium tabular-nums">{formatPrice(laptopPrice)}</p>
      </div>
      <CheckboxGroup label="Add-ons">
        <ak.CheckboxProvider value={selected} setValue={setSelected}>
          <CheckboxList>
            {addOns.map((addOn) => (
              <CheckboxCard key={addOn.value} name="addOns" value={addOn.value}>
                <CheckboxCardCheck />
                <CheckboxCardContent>
                  {/* The badge is on the row of the label, so the description
                      takes the full width below them. */}
                  <CheckboxCardLabelRow>
                    <CheckboxCardLabel $truncate={false}>
                      {addOn.label}
                    </CheckboxCardLabel>
                    {addOn.badge && (
                      <CheckboxCardSlot $kind="box">
                        <Badge $kind="solid">{addOn.badge}</Badge>
                      </CheckboxCardSlot>
                    )}
                  </CheckboxCardLabelRow>
                  <CheckboxCardDescription $truncate={false}>
                    {addOn.description}
                  </CheckboxCardDescription>
                </CheckboxCardContent>
                <CheckboxCardSlot $kind="text">
                  {formatPrice(addOn.price)}
                </CheckboxCardSlot>
              </CheckboxCard>
            ))}
          </CheckboxList>
        </ak.CheckboxProvider>
      </CheckboxGroup>
      <div className="flex items-center justify-between gap-3">
        <p role="status">
          <span className="ak-ink-70 block text-sm">Total</span>
          <span className="text-2xl font-semibold tabular-nums">
            {formatPrice(total)}
          </span>
        </p>
        <Button $layer="brand" $size="lg">
          Add to cart
        </Button>
      </div>
    </Frame>
  );
}
