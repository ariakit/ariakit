import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Glider } from "@ariakit/ui/components/glider.ariakit.react";
import {
  RadioCard,
  RadioCardLabel,
  RadioCardSlot,
  RadioGroup,
} from "@ariakit/ui/components/radio.ariakit.react";
import {
  SlotFrame,
  SlotFrameSlot,
  SlotFrameText,
} from "@ariakit/ui/components/slot-frame.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import {
  rollingNumber,
  rollingNumberDigit,
  rollingNumberLayers,
  rollingNumberPart,
  rollingNumberRun,
  rollingNumberSymbol,
  rollingNumberText,
  rollingNumberTextBox,
  rollingNumberVisual,
} from "@ariakit/ui/styles/rolling-number";
import type {
  RollingNumberPart,
  RollingNumberZone,
} from "@ariakit/ui/utils/rolling-number-parts";
import {
  getRollingNumberParts,
  getRollingPositions,
} from "@ariakit/ui/utils/rolling-number-parts";
import { UserIcon, UsersIcon } from "lucide-react";

const plans = [
  {
    name: "Starter",
    description: "For a single site and its first visitors.",
    Icon: UserIcon,
    monthly: 15,
    yearly: 12,
  },
  {
    name: "Team",
    description: "For teams that ship every week.",
    Icon: UsersIcon,
    monthly: 35,
    yearly: 28,
  },
];

const showMonthly = "group-has-[[value=Yearly]:checked]/billing:hidden";
const showYearly = "hidden group-has-[[value=Yearly]:checked]/billing:inline";

const usd = {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
} as const;

interface PriceProps {
  monthly: number;
  yearly: number;
}

/**
 * A price that rolls when the --yearly flag of an ancestor changes from 0 to
 * 1. It has no state, so it works before the page hydrates, and it can render
 * in a Server Component. Both prices must have the same parts, such as two
 * digits after the currency symbol.
 */
function Price({ monthly, yearly }: PriceProps) {
  const from = getRollingNumberParts(monthly, {
    format: usd,
    locales: "en-US",
  });
  const to = getRollingNumberParts(yearly, { format: usd, locales: "en-US" });
  const positions = getRollingPositions(from, to);

  const renderPart = (part: RollingNumberPart) => {
    if (part.type === "symbol") {
      return (
        <span key={part.key} {...rollingNumberPart.jsx()}>
          <span {...rollingNumberSymbol.jsx({ $text: part.text })} />
        </span>
      );
    }
    const steps = (positions[part.key] ?? part.digit) - part.digit;
    return (
      <span key={part.key} {...rollingNumberPart.jsx()}>
        <span
          {...rollingNumberDigit.jsx({
            $position: `calc(${part.digit} + ${steps} * var(--yearly))`,
          })}
        />
      </span>
    );
  };

  const renderZone = (zone: RollingNumberZone) => {
    return from.parts.filter((part) => part.zone === zone).map(renderPart);
  };

  return (
    <span dir="auto" translate="no" {...rollingNumber.jsx()}>
      <span {...rollingNumberLayers.jsx()}>
        {/* Each price has its own text layer, and CSS shows one of them. */}
        <span className={showMonthly}>
          <span {...rollingNumberTextBox.jsx()}>
            <span {...rollingNumberText.jsx()}>{from.text}</span>
          </span>
        </span>
        <span className={showYearly}>
          <span {...rollingNumberTextBox.jsx()}>
            <span {...rollingNumberText.jsx()}>{to.text}</span>
          </span>
        </span>
        <span aria-hidden {...rollingNumberVisual.jsx()}>
          {renderZone("start")}
          <span {...rollingNumberRun.jsx()}>{renderZone("run")}</span>
          {renderZone("end")}
        </span>
      </span>
    </span>
  );
}

export default function Example() {
  return (
    <div
      // The checked radio sets the flag that the prices read.
      className="group/billing @container/billing grid w-[36rem] max-w-full gap-4 [--yearly:0] has-[[value=Yearly]:checked]:[--yearly:1]"
    >
      <RadioGroup
        aria-label="Billing period"
        defaultValue="Monthly"
        $kind="segmented"
        $size="sm"
        $rounded="full"
        className="justify-self-center"
      >
        <RadioCard
          // A shared name keeps one radio checked before the page hydrates.
          name="billing-period"
          value="Monthly"
          $kind="segmented-flat"
        >
          <RadioCardLabel>Monthly</RadioCardLabel>
        </RadioCard>
        <RadioCard name="billing-period" value="Yearly" $kind="segmented-flat">
          <RadioCardLabel>Yearly</RadioCardLabel>
          <RadioCardSlot $kind="box">
            <Badge $layer="success">Save 20%</Badge>
          </RadioCardSlot>
        </RadioCard>
        <Glider />
      </RadioGroup>
      <ul className="grid gap-3 @md/billing:grid-cols-2">
        {plans.map(({ name, description, Icon, monthly, yearly }) => (
          <Frame
            key={name}
            $lighten
            $rounded="2xl"
            $border
            $p={5}
            render={<li />}
            className="grid gap-4 shadow-sm"
          >
            <div className="grid gap-1">
              <SlotFrame $p="none" $weight="semibold">
                <SlotFrameSlot aria-hidden $ink={70}>
                  <Icon />
                </SlotFrameSlot>
                <SlotFrameText>{name}</SlotFrameText>
              </SlotFrame>
              <Text $size="sm" $ink={70} render={<p />}>
                {description}
              </Text>
            </div>
            <p className="grid gap-0.5">
              <span className="flex items-baseline gap-1">
                <span className="text-3xl font-semibold">
                  <Price monthly={monthly} yearly={yearly} />
                </span>
                <Text $size="sm" $ink={70}>
                  per month
                </Text>
              </span>
              <Text $size="sm" $ink={70}>
                <span className={showMonthly}>Billed monthly</span>
                <span className={showYearly}>
                  Billed yearly at ${yearly * 12}
                </span>
              </Text>
            </p>
          </Frame>
        ))}
      </ul>
    </div>
  );
}
