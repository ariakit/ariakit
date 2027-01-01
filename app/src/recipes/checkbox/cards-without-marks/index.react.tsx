import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  CheckboxCard,
  CheckboxCardContent,
  CheckboxCardGrid,
  CheckboxCardLabel,
  CheckboxGroup,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Heading,
  HeadingDescription,
} from "@ariakit/ui/components/heading.ariakit.react";
import { Progress } from "@ariakit/ui/components/progress.ariakit.react";
import {
  CookingPot,
  PawPrint,
  SquareParking,
  WashingMachine,
  WavesLadder,
  Wifi,
} from "lucide-react";
import { useId } from "react";

const amenities = [
  { value: "wifi", label: "Wi-Fi", icon: Wifi, checked: true },
  { value: "kitchen", label: "Kitchen", icon: CookingPot, checked: true },
  { value: "parking", label: "Parking", icon: SquareParking },
  { value: "pool", label: "Pool", icon: WavesLadder },
  { value: "washer", label: "Washer", icon: WashingMachine, checked: true },
  { value: "pets", label: "Pets allowed", icon: PawPrint },
];

export default function Example() {
  const headingId = useId();
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={<section aria-labelledby={headingId} />}
      className="grid w-[26rem] max-w-full gap-5 shadow-lg"
    >
      <Progress value={0.5} aria-label="Step 2 of 4" />
      <div className="grid gap-1">
        <Heading $level={4} id={headingId}>
          What does your place offer?
        </Heading>
        <HeadingDescription className="text-sm">
          Guests see this first. You can add more later.
        </HeadingDescription>
      </div>
      <CheckboxGroup aria-label="Amenities">
        {/* The width fits three columns, so the tiles make two full rows. */}
        <CheckboxCardGrid $minItemSize="6rem">
          {amenities.map((amenity) => (
            <CheckboxCard
              key={amenity.value}
              name="amenities"
              value={amenity.value}
              defaultChecked={amenity.checked}
              $orientation="vertical"
              $p={3}
            >
              <CheckboxCardContent className="items-center gap-2 text-center">
                {/* The icon is decoration, and the word names the amenity. */}
                <amenity.icon
                  aria-hidden
                  className="size-7"
                  strokeWidth={1.5}
                />
                {/* In a narrow grid, a long label wraps instead of losing its
                    end. */}
                <CheckboxCardLabel
                  $truncate={false}
                  className="text-center text-sm"
                >
                  {amenity.label}
                </CheckboxCardLabel>
              </CheckboxCardContent>
            </CheckboxCard>
          ))}
        </CheckboxCardGrid>
      </CheckboxGroup>
      <div className="flex justify-between gap-2">
        <Button>Back</Button>
        <Button $layer="brand">Next</Button>
      </div>
    </Frame>
  );
}
