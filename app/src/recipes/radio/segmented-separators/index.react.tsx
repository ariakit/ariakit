import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Glider } from "@ariakit/ui/components/glider.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import {
  RadioCard,
  RadioCardLabel,
  RadioCardSlot,
  RadioGroup,
} from "@ariakit/ui/components/radio.ariakit.react";
import {
  IconCalendar,
  IconCalendarMonth,
  IconCalendarWeek,
  IconSun,
} from "@tabler/icons-react";
import { useId, useState } from "react";

const ranges = [
  {
    label: "Day",
    Icon: IconSun,
    distance: "6.2 km",
    detail: "1 run in 34 min, your fastest this month",
  },
  {
    label: "Week",
    Icon: IconCalendarWeek,
    distance: "24.6 km",
    detail: "4 runs, 5 km more than last week",
  },
  {
    label: "Month",
    Icon: IconCalendarMonth,
    distance: "88.1 km",
    detail: "15 runs, 12 km less than in May",
  },
  // The first year isn't over.
  { label: "Year", Icon: IconCalendar, disabled: true },
];

export default function Example() {
  const headingId = useId();
  const [value, setValue] = useState<string | number | null>("Week");
  const range = ranges.find((item) => item.label === value);
  return (
    <Frame
      $lighten
      $border
      $rounded="3xl"
      $p={5}
      render={<section aria-labelledby={headingId} />}
      className="grid w-[26rem] max-w-full gap-5 shadow-lg"
    >
      <div>
        <Heading $level={5} id={headingId}>
          Running
        </Heading>
        <div role="status">
          <p className="text-4xl font-semibold tracking-tight tabular-nums">
            {range?.distance}
          </p>
          <p className="ak-ink-70 text-sm">{range?.detail}</p>
        </div>
      </div>
      <RadioGroup
        aria-label="Range"
        value={value}
        setValue={setValue}
        $kind="segmented"
        $size="sm"
        $rounded="full"
        $forceRounded
        className="justify-self-start"
      >
        {ranges.map(({ label, Icon, disabled }, index) => (
          <RadioCard
            key={label}
            value={label}
            disabled={disabled}
            separator={!!index}
            $kind="segmented"
            $invert
            $px="xl"
          >
            <RadioCardSlot>
              <Icon aria-hidden />
            </RadioCardSlot>
            <RadioCardLabel>{label}</RadioCardLabel>
          </RadioCard>
        ))}
        <Glider />
      </RadioGroup>
    </Frame>
  );
}
