import {
  Badge,
  BadgeLabel,
  BadgeSlot,
} from "@ariakit/ui/components/badge.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Glider } from "@ariakit/ui/components/glider.ariakit.react";
import {
  RadioCard,
  RadioCardLabel,
  RadioGroup,
} from "@ariakit/ui/components/radio.ariakit.react";
import { RollingNumber } from "@ariakit/ui/components/rolling-number.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { TrendingUpIcon } from "lucide-react";
import { useState } from "react";

const periods = {
  Day: { views: 980, change: 0.042 },
  Week: { views: 12_400, change: 0.125 },
  Month: { views: 386_000, change: 0.081 },
  Year: { views: 1_240_000, change: 0.243 },
};

type Period = keyof typeof periods;

const compact = { notation: "compact", maximumFractionDigits: 1 } as const;

const percent = {
  style: "percent",
  maximumFractionDigits: 1,
  signDisplay: "always",
} as const;

function isPeriod(value: unknown): value is Period {
  return typeof value === "string" && Object.hasOwn(periods, value);
}

export default function Example() {
  const [period, setPeriod] = useState<Period>("Day");
  const { views, change } = periods[period];
  return (
    <Frame
      $lighten
      $rounded="2xl"
      $border
      $p={5}
      className="grid w-sm max-w-full gap-5 shadow-sm"
    >
      <RadioGroup
        aria-label="Period"
        value={period}
        setValue={(value) => {
          if (!isPeriod(value)) return;
          setPeriod(value);
        }}
        $kind="segmented"
        $size="sm"
        $layout="stretch"
      >
        {Object.keys(periods).map((label) => (
          <RadioCard key={label} value={label} $kind="segmented">
            <RadioCardLabel>{label}</RadioCardLabel>
          </RadioCard>
        ))}
        <Glider />
      </RadioGroup>
      <div className="grid gap-1">
        <Text $size="sm" $ink={70}>
          Page views
        </Text>
        <div className="flex flex-wrap items-center gap-3">
          <RollingNumber
            value={views}
            format={compact}
            locales="en-US"
            className="text-4xl font-semibold"
          />
          <Badge $layer="success">
            <BadgeSlot>
              <TrendingUpIcon aria-hidden />
            </BadgeSlot>
            <BadgeLabel>
              <RollingNumber value={change} format={percent} locales="en-US" />
            </BadgeLabel>
          </Badge>
        </div>
      </div>
    </Frame>
  );
}
