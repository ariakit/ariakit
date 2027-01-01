import * as ak from "@ariakit/react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  CheckboxCard,
  CheckboxCardCheck,
  CheckboxCardContent,
  CheckboxCardDescription,
  CheckboxCardLabel,
  CheckboxGroup,
  CheckboxList,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Heading,
  HeadingDescription,
} from "@ariakit/ui/components/heading.ariakit.react";
import { useId, useState } from "react";

const categories = [
  {
    value: "necessary",
    label: "Strictly necessary",
    description: "Always on. Sign-in and security need these cookies.",
    disabled: true,
  },
  {
    value: "preferences",
    label: "Preferences",
    description: "Remember your language and region",
  },
  {
    value: "analytics",
    label: "Analytics",
    description: "Count visits so we can make the site better",
  },
];

export default function Example() {
  const headingId = useId();
  const [allowed, setAllowed] = useState(["necessary", "preferences"]);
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
          Your cookies, your choice
        </Heading>
        <HeadingDescription className="text-sm">
          Pick what this site can store on your device. You can change it later
          in the settings.
        </HeadingDescription>
      </div>
      <CheckboxGroup aria-label="Cookies">
        <ak.CheckboxProvider value={allowed} setValue={setAllowed}>
          <CheckboxList>
            {categories.map((category) => (
              <CheckboxCard
                key={category.value}
                name="cookies"
                value={category.value}
                disabled={category.disabled}
              >
                <CheckboxCardCheck />
                <CheckboxCardContent>
                  <CheckboxCardLabel>{category.label}</CheckboxCardLabel>
                  {/* Let the reason for disabling the card wrap so it stays
                      readable. */}
                  <CheckboxCardDescription $truncate={false}>
                    {category.description}
                  </CheckboxCardDescription>
                </CheckboxCardContent>
              </CheckboxCard>
            ))}
          </CheckboxList>
        </ak.CheckboxProvider>
      </CheckboxGroup>
      <div className="grid grid-cols-2 gap-2">
        <Button
          $lightnessPush
          onClick={() => setAllowed(categories.map(({ value }) => value))}
        >
          Allow all
        </Button>
        <Button $layer="brand">Save choices</Button>
      </div>
    </Frame>
  );
}
