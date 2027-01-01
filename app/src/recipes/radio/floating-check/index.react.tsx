import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Heading,
  HeadingDescription,
} from "@ariakit/ui/components/heading.ariakit.react";
import {
  RadioCard,
  RadioCardCheck,
  RadioCardContent,
  RadioCardGrid,
  RadioCardLabel,
  RadioGroup,
} from "@ariakit/ui/components/radio.ariakit.react";
import { useId } from "react";

const light = { page: "bg-white", bar: "bg-gray-200", text: "bg-gray-300" };
const dark = { page: "bg-gray-900", bar: "bg-gray-700", text: "bg-gray-600" };

const themes = [
  { value: "system", label: "System", halves: [light, dark] },
  { value: "light", label: "Light", halves: [light] },
  { value: "dark", label: "Dark", halves: [dark] },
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
      <div className="grid gap-1">
        <Heading $level={4} id={headingId}>
          Appearance
        </Heading>
        <HeadingDescription className="text-sm">
          System follows the setting of your device.
        </HeadingDescription>
      </div>
      <RadioGroup aria-label="Theme" defaultValue="system">
        {/* The width fits three columns, so the cards fill the row. The checks
            hang over the top of each card, so the rows take a larger gap when
            the cards wrap. */}
        <RadioCardGrid $minItemSize="6rem" $gap="lg">
          {themes.map((theme) => (
            <RadioCard
              key={theme.value}
              value={theme.value}
              $orientation="vertical"
              $p={2}
            >
              <RadioCardCheck $floating />
              <RadioCardContent className="gap-2">
                {/* A drawing of the theme. The label names it. */}
                <span
                  aria-hidden
                  className="flex aspect-4/3 overflow-clip rounded-md border border-gray-500/40"
                >
                  {theme.halves.map((half) => (
                    <span
                      key={half.page}
                      className={`${half.page} grid flex-1 content-start gap-1.5 p-2`}
                    >
                      <span className={`${half.bar} h-3 rounded-xs`} />
                      <span className={`${half.text} h-1 rounded-full`} />
                      <span className={`${half.text} h-1 w-2/3 rounded-full`} />
                    </span>
                  ))}
                </span>
                <RadioCardLabel>{theme.label}</RadioCardLabel>
              </RadioCardContent>
            </RadioCard>
          ))}
        </RadioCardGrid>
      </RadioGroup>
    </Frame>
  );
}
