import * as ak from "@ariakit/react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  CheckboxCard,
  CheckboxCardCheck,
  CheckboxCardGrid,
  CheckboxCardLabel,
  CheckboxCardSlot,
  CheckboxGroup,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Heading,
  HeadingDescription,
} from "@ariakit/ui/components/heading.ariakit.react";
import {
  IconCarrot,
  IconEgg,
  IconFish,
  IconGrain,
  IconSalad,
  IconSeedling,
} from "@tabler/icons-react";
import { useId, useState } from "react";
import { getPhoto } from "../../photos.ts";

const toppings = [
  { value: "salmon", label: "Salmon", icon: IconFish },
  { value: "egg", label: "Egg", icon: IconEgg },
  { value: "edamame", label: "Edamame", icon: IconSeedling },
  { value: "carrots", label: "Carrots", icon: IconCarrot },
  { value: "spinach", label: "Spinach", icon: IconSalad },
  { value: "cashews", label: "Cashews", icon: IconGrain },
];

const maxToppings = 3;

export default function Example() {
  const headingId = useId();
  const [selected, setSelected] = useState(["salmon", "egg"]);
  const full = selected.length >= maxToppings;
  return (
    // Switch to two columns when the toppings still fit two in a row.
    <div className="@container/bowl w-[44rem] max-w-full">
      <Frame
        $lighten
        $border
        $rounded="3xl"
        $p={3}
        render={<section aria-labelledby={headingId} />}
        className="grid gap-3 shadow-lg @2xl/bowl:grid-cols-[2fr_3fr]"
      >
        <Frame
          $p="none"
          render={
            <img
              {...getPhoto("1546069901-ba9599a7e63c", 280, 380)}
              alt="A bowl of salmon, egg, and greens"
            />
          }
          className="h-40 w-full object-cover @2xl/bowl:h-full"
        />
        <div className="grid content-start gap-5 p-3">
          <div className="grid gap-1">
            <Heading $level={4} id={headingId}>
              Build your bowl
            </Heading>
            <HeadingDescription className="text-sm">
              Rice, greens, and sesame dressing for $12.
            </HeadingDescription>
          </div>
          <CheckboxGroup label={`Pick up to ${maxToppings} toppings`}>
            <ak.CheckboxProvider value={selected} setValue={setSelected}>
              <CheckboxCardGrid $minItemSize="10rem">
                {toppings.map((topping) => (
                  <CheckboxCard
                    key={topping.value}
                    name="toppings"
                    value={topping.value}
                    // At the limit, the toppings that are not picked are
                    // disabled. The status below tells why.
                    disabled={full && !selected.includes(topping.value)}
                  >
                    <CheckboxCardSlot aria-hidden>
                      <topping.icon />
                    </CheckboxCardSlot>
                    <CheckboxCardLabel>{topping.label}</CheckboxCardLabel>
                    <CheckboxCardCheck />
                  </CheckboxCard>
                ))}
              </CheckboxCardGrid>
            </ak.CheckboxProvider>
            {/* The status is a hint of the group, so the group spaces it like
                the hint of a field. A narrow card keeps room for its second
                line, so the button doesn't move. */}
            <p
              role="status"
              className="ak-ink-70 min-h-[2lh] text-sm @sm/bowl:min-h-0"
            >
              {selected.length} of {maxToppings} picked.
              {full && " Clear one to pick another."}
            </p>
          </CheckboxGroup>
          <Button $layer="brand">Add to order</Button>
        </div>
      </Frame>
    </div>
  );
}
