import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Glider } from "@ariakit/ui/components/glider.ariakit.react";
import {
  RadioCard,
  RadioCardLabel,
  RadioCardSlot,
  RadioGroup,
} from "@ariakit/ui/components/radio.ariakit.react";
import { IconBike, IconCar, IconFootsteps } from "@tabler/icons-react";
import { useState } from "react";

const modes = [
  {
    label: "Drive",
    Icon: IconCar,
    time: "14 min",
    detail: "5.8 km, light traffic on Harbor Street",
  },
  {
    label: "Bike",
    Icon: IconBike,
    time: "19 min",
    detail: "4.9 km, flat and mostly on bike paths",
  },
  {
    label: "Walk",
    Icon: IconFootsteps,
    time: "52 min",
    detail: "4.1 km, through the botanical garden",
  },
];

export default function Example() {
  const [value, setValue] = useState<string | number | null>("Bike");
  const mode = modes.find((item) => item.label === value);
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={<section aria-label="Directions" />}
      className="@container/directions grid w-96 max-w-full gap-5 shadow-lg"
    >
      <p className="font-medium">
        <span className="ak-ink-70 font-normal">From</span> Home{" "}
        <span className="ak-ink-70 font-normal">to</span> Central Market
      </p>
      <RadioGroup
        aria-label="Way to travel"
        value={value}
        setValue={setValue}
        $kind="segmented"
        $size="sm"
        $layout="stretch"
      >
        {modes.map(({ label, Icon }) => (
          <RadioCard key={label} value={label} $kind="segmented">
            {/* In a narrow card, the words need the room of the icons. */}
            <RadioCardSlot className="@max-2xs/directions:hidden">
              <Icon aria-hidden />
            </RadioCardSlot>
            <RadioCardLabel>{label}</RadioCardLabel>
          </RadioCard>
        ))}
        <Glider />
      </RadioGroup>
      <div role="status">
        <p className="text-4xl font-semibold tracking-tight tabular-nums">
          {mode?.time}
        </p>
        <p className="ak-ink-70 text-sm">{mode?.detail}</p>
      </div>
      <Button $layer="brand">Start</Button>
    </Frame>
  );
}
