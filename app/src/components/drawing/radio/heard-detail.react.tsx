/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import { Code } from "@ariakit/ui/components/code.ariakit.react";
import { Glider } from "@ariakit/ui/components/glider.ariakit.react";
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
import { Tooltip } from "@ariakit/ui/components/tooltip.ariakit.react";
import { IconLayoutGrid, IconList } from "@tabler/icons-react";
import { HeardRow, HeardRows } from "../heard-rows.react.tsx";

const colors = [
  { label: "Sage", color: "#8fa889" },
  { label: "Navy", color: "#2c3e66" },
  { label: "Rust", color: "#b5552f" },
];

const views = [
  { label: "List", Icon: IconList },
  { label: "Grid", Icon: IconLayoutGrid },
];

function Plans() {
  return (
    <RadioGroup aria-label="Plan" defaultValue="pro" className="w-full">
      <RadioList>
        <RadioCard value="hobby">
          <RadioCardCheck />
          <RadioCardContent>
            <RadioCardLabel>Hobby</RadioCardLabel>
            <RadioCardDescription>1 project</RadioCardDescription>
          </RadioCardContent>
        </RadioCard>
        <RadioCard value="pro">
          <RadioCardCheck />
          <RadioCardContent>
            <RadioCardLabel>Pro</RadioCardLabel>
            <RadioCardDescription>20 projects</RadioCardDescription>
          </RadioCardContent>
          <RadioCardSlot $kind="box">
            <Badge $kind="solid">Popular</Badge>
          </RadioCardSlot>
        </RadioCard>
      </RadioList>
    </RadioGroup>
  );
}

function Colors() {
  return (
    <RadioGroup aria-label="Color" defaultValue="Sage">
      <RadioList $gap="md" className="flex-row flex-wrap">
        {colors.map(({ label, color }) => (
          <RadioCard
            key={label}
            value={label}
            aria-label={label}
            $rounded="full"
            $p={1}
          >
            {/* The class keeps the color in forced colors mode. */}
            <RadioCardSlot
              $layer={color}
              $border
              $rounded="full"
              $size="xl"
              className="forced-color-adjust-none"
            />
          </RadioCard>
        ))}
      </RadioList>
    </RadioGroup>
  );
}

function Views() {
  return (
    <RadioGroup aria-label="View" defaultValue="Grid" $kind="segmented">
      {views.map(({ label, Icon }) => (
        <Tooltip key={label} text={label}>
          <RadioCard value={label} aria-label={label} $kind="segmented">
            <RadioCardSlot>
              <Icon aria-hidden />
            </RadioCardSlot>
          </RadioCard>
        </Tooltip>
      ))}
      <Glider />
    </RadioGroup>
  );
}

function Shipping() {
  return (
    <RadioGroup aria-label="Shipping" className="w-full">
      <RadioCard value="same-day" disabled>
        <RadioCardCheck />
        <RadioCardContent>
          <RadioCardLabel>Same day</RadioCardLabel>
          <RadioCardDescription $truncate={false}>
            Not available for 94107
          </RadioCardDescription>
        </RadioCardContent>
      </RadioCard>
    </RadioGroup>
  );
}

export default function RadioHeardDetail() {
  return (
    <HeardRows
      label="What a screen reader reads for four kinds of cards"
      width="14rem"
    >
      <HeardRow
        element={<Plans />}
        selector=":checked"
        longest={{
          name: "Pro Popular",
          role: "radio button",
          states: ["checked", "2 of 2", "20 projects"],
        }}
      >
        All the text in a card is the name, also the badge. Only a{" "}
        <Code>RadioCardDescription</Code> comes after it.
      </HeardRow>
      <HeardRow
        element={<Colors />}
        selector=":checked"
        longest={{
          name: "Sage",
          role: "radio button",
          states: ["checked", "1 of 3"],
        }}
      >
        A card with only a color has no text, so <Code>aria-label</Code> has its
        name.
      </HeardRow>
      <HeardRow
        element={<Views />}
        selector=":checked"
        longest={{
          name: "Grid",
          role: "radio button",
          states: ["checked", "2 of 2"],
        }}
      >
        A segment with only an icon also needs an <Code>aria-label</Code>. A
        tooltip shows the same name to people who don’t know the icon.
      </HeardRow>
      <HeardRow
        element={<Shipping />}
        selector=":disabled"
        longest={{
          name: "Same day",
          role: "radio button",
          states: [
            "not checked",
            "unavailable",
            "1 of 1",
            "Not available for 94107",
          ],
        }}
      >
        A faded card doesn’t say why people can’t pick it, so a{" "}
        <Code>RadioCardDescription</Code> does.
      </HeardRow>
    </HeardRows>
  );
}
