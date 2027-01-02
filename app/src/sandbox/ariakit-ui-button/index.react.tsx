/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import * as ak from "@ariakit/react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import {
  Badge,
  BadgeLabel,
  BadgeSlot,
} from "@ariakit/ui/components/badge.ariakit.react";
import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import {
  Button,
  ButtonContent,
  ButtonDescription,
  ButtonLabel,
  ButtonSeparator,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import type {
  ButtonLabelProps,
  ButtonProps,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Input,
  InputGroup,
  InputSlot,
} from "@ariakit/ui/components/input.ariakit.react";
import { Kbd } from "@ariakit/ui/components/kbd.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { button, buttonGroup } from "@ariakit/ui/styles/button";
import { control } from "@ariakit/ui/styles/control";
import {
  IconAlertTriangle,
  IconArchive,
  IconArrowRight,
  IconArrowUpRight,
  IconBell,
  IconCheck,
  IconChevronDown,
  IconCommand,
  IconFileText,
  IconFolderOpen,
  IconInbox,
  IconPencil,
  IconPlus,
  IconSettings,
  IconShare,
  IconShoppingBag,
  IconSparkles,
  IconTrash,
} from "@tabler/icons-react";
import { useState } from "react";
import {
  Example,
  ExampleGrid,
} from "#app/components/ariakit-ui-example.react.tsx";

// A local image, so the screenshots never wait on the network.
const avatarImage =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Crect width='40' height='40' fill='%23f59e0b'/%3E%3Ccircle cx='20' cy='16' r='7' fill='%23fff7ed'/%3E%3Cpath d='M6 40c2-9 7-13 14-13s12 4 14 13z' fill='%23fff7ed'/%3E%3C/svg%3E";

function AvatarPicture() {
  const [purple, setPurple] = useState(false);
  return (
    <ak.Button
      aria-label="Change avatar color"
      className="size-full"
      onClick={() => setPurple(!purple)}
    >
      <img
        alt=""
        src={purple ? avatarImage.replace("f59e0b", "6366f1") : avatarImage}
        className="size-full"
      />
    </ak.Button>
  );
}

function AvatarShape() {
  const [round, setRound] = useState(true);
  return (
    <div className="flex items-center gap-3">
      <ButtonSlot
        $kind={round ? "box" : "icon"}
        $size="xl"
        $aspect="square"
        $rounded={round ? "full" : "auto"}
        className="overflow-clip"
      >
        <AvatarPicture />
      </ButtonSlot>
      <Button aria-pressed={round} onClick={() => setRound(!round)}>
        Round avatar
      </Button>
    </div>
  );
}

/** A label that shows the shorter of its two texts. */
function StackedLabel(props: ButtonLabelProps) {
  return (
    <ButtonLabel $stack {...props}>
      <span>Copy address</span>
      <span data-show>Copied</span>
    </ButtonLabel>
  );
}

function StackedLabels() {
  const icon = (
    <ButtonSlot>
      <IconFileText aria-hidden />
    </ButtonSlot>
  );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button $border>
        {icon}
        <StackedLabel />
      </Button>
      <Button $border>
        <StackedLabel />
        {icon}
      </Button>
      <Button $border>
        {icon}
        <StackedLabel />
        {icon}
      </Button>
      <Button $border>
        <StackedLabel />
      </Button>
      <Button $border>
        <ButtonSlot hidden>
          <IconFileText aria-hidden />
        </ButtonSlot>
        <StackedLabel />
      </Button>
      <Button $border $rounded="full">
        {icon}
        <StackedLabel />
      </Button>
      <Button $border $p={4}>
        {icon}
        <StackedLabel />
      </Button>
      <Button $border className="w-56">
        {icon}
        <StackedLabel $grow />
      </Button>
      <Button $p="none">
        {icon}
        <StackedLabel />
      </Button>
      <Badge>
        <BadgeSlot>
          <IconFileText aria-hidden />
        </BadgeSlot>
        <BadgeLabel $stack>
          <span>Copy address</span>
          <span data-show>Copied</span>
        </BadgeLabel>
      </Badge>
      <div dir="rtl">
        <Button $border>
          {icon}
          <StackedLabel />
        </Button>
      </div>
      {/* The round ends of the field must not move the text of its button. */}
      <InputGroup $rounded="full" className="w-full">
        <Input aria-label="Address" readOnly value="ariakit.com" />
        <InputSlot $kind="box" $size="2xl">
          <Button $size="sm" $border>
            {icon}
            <StackedLabel />
          </Button>
        </InputSlot>
      </InputGroup>
    </div>
  );
}

const floatingPlaces = [
  "top-start",
  "top-end",
  "top",
  "bottom",
  "bottom-start",
  "bottom-end",
] as const;

interface FloatingPlacesProps extends Pick<ButtonProps, "$rounded"> {
  labels: readonly string[];
}

/**
 * One button for each place of a floating badge. The labels name the places in
 * the language of the surrounding text.
 */
function FloatingPlaces({ labels, $rounded }: FloatingPlacesProps) {
  return (
    <div className="grid grid-cols-2 gap-6 p-3">
      {floatingPlaces.map((place, index) => (
        <Button key={place} $lightnessPush $rounded={$rounded}>
          <ButtonLabel>{labels[index]}</ButtonLabel>
          <ButtonSlot $kind="box" $floating={place}>
            <Badge $kind="solid" $round>
              {index + 1}
            </Badge>
          </ButtonSlot>
        </Button>
      ))}
    </div>
  );
}

const floatingPlaceLabels = [
  "Top start",
  "Top end",
  "Top",
  "Bottom",
  "Bottom start",
  "Bottom end",
];

/**
 * Links whose author marks idle links with an empty or false aria-current and
 * the clicked link with a token ARIA does not list. ARIA reads the first two as
 * not current and the unknown token as current. React's types reject the empty
 * value and the unknown token, so the values pass through a plain record, the
 * way markup outside React would carry them.
 */
function LooseCurrentLinks() {
  const [current, setCurrent] = useState<string>();
  const link = (name: string, idle: "" | "false") => {
    const currentProps: Record<string, string> = {
      "aria-current": current === name ? "active" : idle,
    };
    return (
      <Button
        $selectedOffset={2}
        render={
          <a
            href={`#${name.toLowerCase()}`}
            {...currentProps}
            onClick={(event) => {
              event.preventDefault();
              setCurrent(name);
            }}
          />
        }
      >
        {name}
      </Button>
    );
  };
  return (
    <ButtonGroup aria-label="Sections" $border>
      {link("Overview", "")}
      <ButtonSeparator $kind="slash" />
      {link("Activity", "false")}
      <ButtonSeparator $kind="slash" />
      {link("Settings", "")}
    </ButtonGroup>
  );
}

export default function ButtonExamples() {
  const firstInitial = "W";
  const lastInitial = "W";
  return (
    <ExampleGrid>
      <Example
        title="Native checkbox selection"
        description="The surface follows the checked state of a native checkbox."
        code={`
          <label htmlFor="choice">Pin this item</label>
          <ButtonGroup>
            <input {...button.jsx({ $selectedOffset: 2 })} id="choice" type="checkbox" />
          </ButtonGroup>
        `}
      >
        <label htmlFor="native-selection-choice">Pin this item</label>
        <ButtonGroup>
          <input
            {...button.jsx({ $selectedOffset: 2 })}
            id="native-selection-choice"
            type="checkbox"
            tabIndex={0}
          />
        </ButtonGroup>
      </Example>
      <Example
        title="Native submit input"
        description="A button can render a void element, which takes no children."
        code={`
          <Button render={<input type="submit" value="Submit form" />} />
        `}
      >
        <Button render={<input type="submit" value="Submit form" />} />
      </Example>
      <Example
        title="Default"
        description="The button is see-through at rest and shows the surface behind it. It paints only on hover and press."
        code={`
          <Button>Cancel</Button>
        `}
      >
        <Button>Cancel</Button>
      </Example>

      <Example
        title="Card action"
        description="Set $lightnessPush on an action at the end of a card, so its box shows at rest and lines up with the text above it, instead of its icon and text looking indented."
        code={`
          <Frame $border $rounded="2xl" $p={5} className="grid justify-items-start gap-3 text-sm">
            <p>Pro plan, $12 per month.</p>
            <Button $lightnessPush>
              <ButtonSlot><IconFileText aria-hidden /></ButtonSlot>
              <ButtonLabel>View invoice history</ButtonLabel>
            </Button>
          </Frame>
        `}
      >
        <Frame
          $border
          $rounded="2xl"
          $p={5}
          className="grid justify-items-start gap-3 text-sm"
        >
          <p>Pro plan, $12 per month.</p>
          <Button $lightnessPush>
            <ButtonSlot>
              <IconFileText aria-hidden />
            </ButtonSlot>
            <ButtonLabel>View invoice history</ButtonLabel>
          </Button>
        </Frame>
      </Example>

      <Example
        title="Layer disabled"
        description="Disable the layer system while keeping the button's spacing."
        code={`
          <Button $layer={false}>Cancel action</Button>
        `}
      >
        <Button $layer={false}>Cancel action</Button>
      </Example>

      <Example
        title="Lifted"
        description="A neutral surface that shows at rest. Increased contrast reduces the lift, so a button that must keep its box, such as a card action, uses $lightnessPush."
        code={`
          <Button $lightnessOffset>Edit</Button>
        `}
      >
        <Button $lightnessOffset>Edit</Button>
      </Example>

      <Example
        title="Pushed"
        description="A neutral surface with a minimum lightness shift, which grows when the user asks for more contrast."
        code={`
          <Button $lightnessPush={2}>Publish changes</Button>
          <Button $lightnessPush={0}>Cancel changes</Button>
        `}
      >
        <Button $lightnessPush={2}>Publish changes</Button>
        <Button $lightnessPush={0}>Cancel changes</Button>
      </Example>

      <Example
        title="Shifted layer"
        description="A layer with an explicit lightness shift. The shift replaces the default lift, so a lightened button stays lighter than a light surface."
        code={`
          <Button $lighten={0.5} $border>Show fewer lines</Button>
          <Button $darken={0.5} $border>Show more lines</Button>
          <Button $lightnessPush $border>Show all lines</Button>
        `}
      >
        <Button $lighten={0.5} $border>
          Show fewer lines
        </Button>
        <Button $darken={0.5} $border>
          Show more lines
        </Button>
        <Button $lightnessPush $border>
          Show all lines
        </Button>
      </Example>

      <Example
        title="Contrast"
        description="A surface with increased contrast against the surface around it."
        code={`
          <Button $contrast>Review changes</Button>
        `}
      >
        <Button $contrast>Review changes</Button>
      </Example>

      <Example
        title="Desaturated"
        description="Remove color from a button on a colored surface. Zero chroma keeps a neutral fill."
        code={`
          <Frame $layer="brand" $p={3}>
            <Button $chroma={0}>Preview changes</Button>
          </Frame>
        `}
      >
        <Frame $layer="brand" $p={3}>
          <Button $chroma={0}>Preview changes</Button>
        </Frame>
      </Example>

      <Example
        title="Brand"
        description="The primary action. The color paints the button at rest, and the text stays readable on it."
        code={`
          <Button $layer="brand">Save changes</Button>
        `}
      >
        <Button $layer="brand">Save changes</Button>
      </Example>

      <Example
        title="Danger"
        description="A destructive action. The text turns dark or light, as the color of each theme needs."
        code={`
          <Button $layer="danger">Delete</Button>
        `}
      >
        <Button $layer="danger">Delete</Button>
      </Example>

      <Example
        title="Custom color"
        description="Any CSS color paints the button through the same path as a named color."
        code={`
          <Button $layer="#635bff">Connect account</Button>
        `}
      >
        <Button $layer="#635bff">Connect account</Button>
      </Example>

      <Example
        title="Inverted"
        description="A neutral surface with high contrast: dark on a light surface, and light on a dark one."
        code={`
          <Button $invert>Continue</Button>
        `}
      >
        <Button $invert>Continue</Button>
      </Example>

      <Example
        title="Ring borders"
        description="Ring and inset edges keep the requested width when the button has a colored or neutral surface."
        code={`
          <Button $layer="brand" $border $borderType="ring">Export report</Button>
          <Button $lightnessPush $border={2} $borderType="ring">Download report</Button>
          <Button $layer="brand" $border $borderType="inset">Save report</Button>
          <Button $lightnessPush $border={2} $borderType="inset">Print report</Button>
        `}
      >
        <Button $layer="brand" $border $borderType="ring">
          Export report
        </Button>
        <Button $lightnessPush $border={2} $borderType="ring">
          Download report
        </Button>
        <Button $layer="brand" $border $borderType="inset">
          Save report
        </Button>
        <Button $lightnessPush $border={2} $borderType="inset">
          Print report
        </Button>
      </Example>

      <Example
        title="Submit"
        description="A button that submits its form."
        code={`
          <Button type="submit" $layer="brand">Create account</Button>
        `}
      >
        <form
          onSubmit={(event) => {
            // The sandbox has nowhere to send the form.
            event.preventDefault();
          }}
        >
          <Button type="submit" $layer="brand">
            Create account
          </Button>
        </form>
      </Example>

      <Example
        title="Extra small"
        description="The padding, the gap and the slot size all come from the font size."
        code={`
          <Button $lightnessPush $size="xs">
            <ButtonSlot>
              <IconPlus aria-hidden />
            </ButtonSlot>
            <ButtonLabel>Add filter</ButtonLabel>
          </Button>
        `}
      >
        <Button $lightnessPush $size="xs">
          <ButtonSlot>
            <IconPlus aria-hidden />
          </ButtonSlot>
          <ButtonLabel>Add filter</ButtonLabel>
        </Button>
      </Example>

      <Example
        title="Extra large"
        description="A larger font scales the whole button, the trailing icon included."
        code={`
          <Button $lightnessPush $size="xl">
            <ButtonLabel>Get started</ButtonLabel>
            <ButtonSlot>
              <IconArrowRight aria-hidden />
            </ButtonSlot>
          </Button>
        `}
      >
        <Button $lightnessPush $size="xl">
          <ButtonLabel>Get started</ButtonLabel>
          <ButtonSlot className="rtl:-scale-x-100">
            <IconArrowRight aria-hidden />
          </ButtonSlot>
        </Button>
      </Example>

      <Example
        title="Relative size"
        description="In larger text, a named size keeps the size of its Tailwind text class, and a number multiplies the size of the text around it."
        code={`
          <div className="text-lg">
            Ready to publish?
            <Button $lightnessPush $size="sm">
              <ButtonLabel>Fixed</ButtonLabel>
            </Button>
            <Button $lightnessPush $size={0.875}>
              <ButtonLabel>Relative</ButtonLabel>
            </Button>
          </div>
        `}
      >
        <div className="flex flex-wrap items-baseline gap-3 text-lg">
          <span>Ready to publish?</span>
          <Button $lightnessPush $size="sm">
            <ButtonLabel>Fixed</ButtonLabel>
          </Button>
          <Button $lightnessPush $size={0.875}>
            <ButtonLabel>Relative</ButtonLabel>
          </Button>
        </div>
      </Example>

      <Example
        title="Pill"
        description="A full radius with more side padding, so the text keeps its distance from the round ends."
        code={`
          <Button $lightnessPush $rounded="full" $px="lg">Follow</Button>
        `}
      >
        <Button $lightnessPush $rounded="full" $px="lg">
          Follow
        </Button>
      </Example>

      <Example
        title="Round ends below a pill"
        description="The room at balanced round ends grows with the area that the corners cut, so text moves in a little at small corners and the most on a pill."
        code={`
          <Button $lightnessPush $balanceRoundEnds $rounded="none">Archive</Button>
          <Button $lightnessPush $balanceRoundEnds $rounded="10px">Archive</Button>
          <Button $lightnessPush $balanceRoundEnds $rounded="15px">Archive</Button>
          <Button $lightnessPush $balanceRoundEnds $rounded="18.75px">Archive</Button>
          <Button $lightnessPush $rounded="full">Archive</Button>
        `}
      >
        <div className="grid justify-items-start gap-2">
          <Button $lightnessPush $balanceRoundEnds $rounded="none">
            Archive
          </Button>
          <Button $lightnessPush $balanceRoundEnds $rounded="10px">
            Archive
          </Button>
          <Button $lightnessPush $balanceRoundEnds $rounded="15px">
            Archive
          </Button>
          <Button $lightnessPush $balanceRoundEnds $rounded="18.75px">
            Archive
          </Button>
          <Button $lightnessPush $rounded="full">
            Archive
          </Button>
        </div>
      </Example>

      <Example
        title="Angular icons at round ends"
        description="A slot moves away from a round end by a share of its icon size, for an icon whose ink reaches into the corners of its box. A trailing slot with an auto margin keeps the room. An icon alone stays centered, also when a container size hides the label and a floating badge sits between them, but an icon that a count still follows keeps the room. A frame without balanced round ends adds no room."
        code={`
          <Button $lightnessPush $rounded="full">
            <ButtonSlot $roundEndInset="md"><IconAlertTriangle aria-hidden /></ButtonSlot>
            <ButtonLabel>Report issue</ButtonLabel>
          </Button>
          <Button $lightnessPush $rounded="full">
            <ButtonLabel>Open file</ButtonLabel>
            <ButtonSlot $roundEndInset="lg"><IconFileText aria-hidden /></ButtonSlot>
          </Button>
          <Button $lightnessPush $rounded="full">
            <ButtonLabel>Export file</ButtonLabel>
            <ButtonSlot $mx="auto" $roundEndInset="lg"><IconFileText aria-hidden /></ButtonSlot>
          </Button>
          <Button $lightnessPush $rounded="full" aria-label="Report issue">
            <ButtonSlot $roundEndInset="md"><IconAlertTriangle aria-hidden /></ButtonSlot>
          </Button>
          <div className="@container w-64">
            <Button $lightnessPush $rounded="full">
              <ButtonSlot $roundEndInset="md"><IconAlertTriangle aria-hidden /></ButtonSlot>
              <ButtonLabel $show="xs">Report issue</ButtonLabel>
            </Button>
          </div>
          <div className="@container w-64 pt-3">
            <Button $lightnessPush $rounded="full">
              <ButtonSlot $roundEndInset="md"><IconAlertTriangle aria-hidden /></ButtonSlot>
              <ButtonSlot $kind="box" $floating>
                <Badge $kind="solid" $layer="danger">2</Badge>
              </ButtonSlot>
              <ButtonLabel $show="xs">Issues</ButtonLabel>
            </Button>
          </div>
          <div className="@container w-64">
            <Button $lightnessPush $rounded="full">
              <ButtonSlot $roundEndInset="md"><IconAlertTriangle aria-hidden /></ButtonSlot>
              <ButtonLabel $show="xs">Issues</ButtonLabel>
              <ButtonSlot $kind="text">12</ButtonSlot>
            </Button>
          </div>
          <Button $lightnessPush $rounded="lg">
            <ButtonSlot $roundEndInset="md"><IconAlertTriangle aria-hidden /></ButtonSlot>
            <ButtonLabel>Report issue</ButtonLabel>
          </Button>
        `}
      >
        <div className="grid justify-items-start gap-2">
          <Button $lightnessPush $rounded="full">
            <ButtonSlot $roundEndInset="md">
              <IconAlertTriangle aria-hidden />
            </ButtonSlot>
            <ButtonLabel>Report issue</ButtonLabel>
          </Button>
          <Button $lightnessPush $rounded="full">
            <ButtonLabel>Open file</ButtonLabel>
            <ButtonSlot $roundEndInset="lg">
              <IconFileText aria-hidden />
            </ButtonSlot>
          </Button>
          <Button $lightnessPush $rounded="full">
            <ButtonLabel>Export file</ButtonLabel>
            <ButtonSlot $mx="auto" $roundEndInset="lg">
              <IconFileText aria-hidden />
            </ButtonSlot>
          </Button>
          <Button $lightnessPush $rounded="full" aria-label="Report issue">
            <ButtonSlot $roundEndInset="md">
              <IconAlertTriangle aria-hidden />
            </ButtonSlot>
          </Button>
          <div
            role="group"
            aria-label="Narrow container"
            className="@container w-64"
          >
            <Button $lightnessPush $rounded="full">
              <ButtonSlot $roundEndInset="md">
                <IconAlertTriangle aria-hidden />
              </ButtonSlot>
              <ButtonLabel $show="xs">Report issue</ButtonLabel>
            </Button>
          </div>
          <div
            role="group"
            aria-label="Narrow container with a badge"
            className="@container w-64 pt-3"
          >
            <Button $lightnessPush $rounded="full">
              <ButtonSlot $roundEndInset="md">
                <IconAlertTriangle aria-hidden />
              </ButtonSlot>
              <ButtonSlot $kind="box" $floating>
                <Badge $kind="solid" $layer="danger">
                  2
                </Badge>
              </ButtonSlot>
              <ButtonLabel $show="xs">Issues</ButtonLabel>
            </Button>
          </div>
          <div
            role="group"
            aria-label="Narrow container with a count"
            className="@container w-64"
          >
            <Button $lightnessPush $rounded="full">
              <ButtonSlot $roundEndInset="md">
                <IconAlertTriangle aria-hidden />
              </ButtonSlot>
              <ButtonLabel $show="xs">Issues</ButtonLabel>
              <ButtonSlot $kind="text">12</ButtonSlot>
            </Button>
          </div>
          <Button $lightnessPush $rounded="lg">
            <ButtonSlot $roundEndInset="md">
              <IconAlertTriangle aria-hidden />
            </ButtonSlot>
            <ButtonLabel>Report issue</ButtonLabel>
          </Button>
        </div>
      </Example>

      <Example
        title="Decorative icon"
        description="Hide a decorative symbol so it does not add text to the button name."
        code={`
          <Button>
            <ButtonSlot aria-hidden>+</ButtonSlot>
            <ButtonLabel>Add item</ButtonLabel>
          </Button>
        `}
      >
        <Button>
          <ButtonSlot aria-hidden>+</ButtonSlot>
          <ButtonLabel>Add item</ButtonLabel>
        </Button>
      </Example>

      <Example
        title="Meaningful icon"
        description="Label an icon when it adds information to the button name."
        code={`
          <Button>
            <ButtonSlot role="img" aria-label="Starred">
              ★
            </ButtonSlot>
            <ButtonLabel>Project</ButtonLabel>
          </Button>
        `}
      >
        <Button>
          <ButtonSlot role="img" aria-label="Starred">
            ★
          </ButtonSlot>
          <ButtonLabel>Project</ButtonLabel>
        </Button>
      </Example>

      <Example
        title="Icon only"
        description="A single icon slot makes the button square. Its label is for assistive technology."
        code={`
          <Button $lightnessOffset>
            <ButtonSlot>
              <IconSettings aria-hidden />
            </ButtonSlot>
          </Button>
        `}
      >
        <Button aria-label="Settings" $lightnessOffset>
          <ButtonSlot>
            <IconSettings aria-hidden />
          </ButtonSlot>
        </Button>
      </Example>

      <Example
        title="As a link"
        description="An anchor that looks like a button."
        code={`
          <Button render={<a />}>
            <ButtonLabel>Documentation</ButtonLabel>
            <ButtonSlot>
              <IconArrowUpRight aria-hidden />
            </ButtonSlot>
          </Button>
        `}
      >
        <Button render={<a href="#docs" />}>
          <ButtonLabel>Documentation</ButtonLabel>
          <ButtonSlot>
            <IconArrowUpRight aria-hidden />
          </ButtonSlot>
        </Button>
      </Example>

      <Example
        title="Small slot"
        description="A slot smaller than the text. The label moves closer to it, so the gap looks even."
        code={`
          <Button $lightnessOffset>
            <ButtonLabel>Sort by</ButtonLabel>
            <ButtonSlot $size="sm">
              <IconChevronDown aria-hidden />
            </ButtonSlot>
          </Button>
        `}
      >
        <Button $lightnessOffset>
          <ButtonLabel>Sort by</ButtonLabel>
          <ButtonSlot $size="sm">
            <IconChevronDown aria-hidden />
          </ButtonSlot>
        </Button>
      </Example>

      <Example
        title="Large slot"
        description="A slot taller than the line grows into the padding, and the label moves away from it."
        code={`
          <Button $lightnessOffset>
            <ButtonSlot $size="2xl">
              <IconFolderOpen aria-hidden />
            </ButtonSlot>
            <ButtonLabel>Open folder</ButtonLabel>
          </Button>
        `}
      >
        <Button $lightnessOffset>
          <ButtonSlot $size="2xl">
            <IconFolderOpen aria-hidden />
          </ButtonSlot>
          <ButtonLabel>Open folder</ButtonLabel>
        </Button>
      </Example>

      <Example
        title="Close slot gap"
        description="The slot sits closer to the text than its size alone puts it."
        code={`
          <Button $lightnessOffset>
            <ButtonLabel>Filter</ButtonLabel>
            <ButtonSlot $mx="closeGap">
              <IconChevronDown aria-hidden />
            </ButtonSlot>
          </Button>
        `}
      >
        <Button $lightnessOffset>
          <ButtonLabel>Filter</ButtonLabel>
          <ButtonSlot $mx="closeGap">
            <IconChevronDown aria-hidden />
          </ButtonSlot>
        </Button>
      </Example>

      <Example
        title="Painted icon slot"
        description="An icon slot with a color of its own paints a tile, and the icon sits inside it."
        code={`
          <Button $lightnessOffset>
            <ButtonSlot $size="xl" $layer="brand" $mix={20}>
              <IconShare aria-hidden />
            </ButtonSlot>
            <ButtonLabel>Share</ButtonLabel>
          </Button>
        `}
      >
        <Button $lightnessOffset>
          <ButtonSlot $size="xl" $layer="brand" $mix={20}>
            <IconShare aria-hidden />
          </ButtonSlot>
          <ButtonLabel>Share</ButtonLabel>
        </Button>
      </Example>

      <Example
        title="Initial avatar"
        description="A round avatar in a box slot paints its own surface behind two initials."
        code={`
          <Button>
            <ButtonSlot $kind="box"><Avatar $layer="brand">WW</Avatar></ButtonSlot>
            <ButtonLabel>Will Williams</ButtonLabel>
          </Button>
        `}
      >
        <Button>
          <ButtonSlot $kind="box">
            <Avatar $layer="brand">WW</Avatar>
          </ButtonSlot>
          <ButtonLabel>Will Williams</ButtonLabel>
        </Button>
      </Example>

      <Example
        title="Large avatar initials"
        description="Avatars in slots that extend into the button padding. The initials scale with the avatar."
        code={`
          <Button>
            <ButtonSlot $kind="box" $size="2xl"><Avatar>AT</Avatar></ButtonSlot>
            <ButtonLabel>Ava Thompson</ButtonLabel>
          </Button>
          <Button>
            <ButtonSlot $kind="box" $size="full"><Avatar>NP</Avatar></ButtonSlot>
            <ButtonLabel>Noah Patel</ButtonLabel>
          </Button>
        `}
      >
        <Button>
          <ButtonSlot $kind="box" $size="2xl">
            <Avatar>AT</Avatar>
          </ButtonSlot>
          <ButtonLabel>Ava Thompson</ButtonLabel>
        </Button>
        <Button>
          <ButtonSlot $kind="box" $size="full">
            <Avatar>NP</Avatar>
          </ButtonSlot>
          <ButtonLabel>Noah Patel</ButtonLabel>
        </Button>
      </Example>

      <Example
        title="Avatar with normal line height"
        description="An avatar follows the font's normal line height in a small button."
        code={`
          <Button $size="xs" style={{ lineHeight: "normal" }}>
            <ButtonSlot $kind="box"><Avatar $layer="brand">WW</Avatar></ButtonSlot>
            <ButtonLabel>Will Williams</ButtonLabel>
          </Button>
        `}
      >
        <Button $size="xs" style={{ lineHeight: "normal" }}>
          <ButtonSlot $kind="box">
            <Avatar $layer="brand">WW</Avatar>
          </ButtonSlot>
          <ButtonLabel>Will Williams</ButtonLabel>
        </Button>
      </Example>

      <Example
        title="Composed avatar initials"
        description="Initials from separate first and last name values fit in one avatar."
        code={`
          <Button>
            <ButtonSlot $kind="box">
              <Avatar $layer="brand">
                {firstInitial}{lastInitial}
              </Avatar>
            </ButtonSlot>
            <ButtonLabel>Will Williams</ButtonLabel>
          </Button>
        `}
      >
        <Button>
          <ButtonSlot $kind="box">
            <Avatar $layer="brand">
              {firstInitial}
              {lastInitial}
            </Avatar>
          </ButtonSlot>
          <ButtonLabel>Will Williams</ButtonLabel>
        </Button>
      </Example>

      <Example
        title="Fragment avatar initials"
        description="A fragment can group initials without changing their size."
        code={`
          <Button>
            <ButtonSlot $kind="box">
              <Avatar $layer="brand">
                <>{firstInitial}<>{lastInitial}</></>
              </Avatar>
            </ButtonSlot>
            <ButtonLabel>Will Williams</ButtonLabel>
          </Button>
        `}
      >
        <Button>
          <ButtonSlot $kind="box">
            <Avatar $layer="brand">
              <>
                {firstInitial}
                <>{lastInitial}</>
              </>
            </Avatar>
          </ButtonSlot>
          <ButtonLabel>Will Williams</ButtonLabel>
        </Button>
      </Example>

      <Example
        title="Avatar shape"
        description="Change the image color, then switch the slot between a round box and a square icon. The selected color stays the same."
        code={`
          <ButtonSlot
            $kind={round ? "box" : "icon"}
            $rounded={round ? "full" : "auto"}
            $size="xl"
            $aspect="square"
            className="overflow-clip"
          >
            <AvatarPicture />
          </ButtonSlot>
        `}
      >
        <AvatarShape />
      </Example>

      <Example
        title="Image avatar"
        description="An image avatar fills a slot that reaches the edge of a round button."
        code={`
          <Button $lightnessPush $rounded="full">
            <ButtonSlot $kind="box" $size="full">
              <Avatar>
                <AvatarImage src={avatarImage} />
              </Avatar>
            </ButtonSlot>
            <ButtonLabel>Ariakit</ButtonLabel>
          </Button>
        `}
      >
        <Button $lightnessPush $rounded="full">
          <ButtonSlot $kind="box" $size="full">
            <Avatar>
              <AvatarImage src={avatarImage} />
            </Avatar>
          </ButtonSlot>
          <ButtonLabel>Ariakit</ButtonLabel>
        </Button>
      </Example>

      <Example
        title="Thumbnail aspect"
        description="A thumbnail is 4:3 by default. The aspect prop sets another ratio, such as 16:9 for a video or 3:4 for a book cover, which is narrower than the slot size."
        code={`
          <Button $border>
            <ButtonSlot $kind="thumbnail">
              <img alt="" src={avatarImage} />
            </ButtonSlot>
            <ButtonLabel>Photo</ButtonLabel>
          </Button>
          <Button $border>
            <ButtonSlot $kind="thumbnail" $aspect="16/9">
              <img alt="" src={avatarImage} />
            </ButtonSlot>
            <ButtonLabel>Video</ButtonLabel>
          </Button>
          <Button $border>
            <ButtonSlot $kind="thumbnail" $aspect="3/4">
              <img alt="" src={avatarImage} />
            </ButtonSlot>
            <ButtonLabel>Book</ButtonLabel>
          </Button>
        `}
      >
        <Button $border>
          <ButtonSlot $kind="thumbnail">
            <img alt="" src={avatarImage} />
          </ButtonSlot>
          <ButtonLabel>Photo</ButtonLabel>
        </Button>
        <Button $border>
          <ButtonSlot $kind="thumbnail" $aspect="16/9">
            <img alt="" src={avatarImage} />
          </ButtonSlot>
          <ButtonLabel>Video</ButtonLabel>
        </Button>
        <Button $border>
          <ButtonSlot $kind="thumbnail" $aspect="3/4">
            <img alt="" src={avatarImage} />
          </ButtonSlot>
          <ButtonLabel>Book</ButtonLabel>
        </Button>
      </Example>

      <Example
        title="Count badge"
        description="A count in a pill after the label, painted in the brand color."
        code={`
          <Button>
            <ButtonLabel>Inbox</ButtonLabel>
            <ButtonSlot $kind="box">
              <Badge $kind="solid" $round>12</Badge>
            </ButtonSlot>
          </Button>
        `}
      >
        <Button>
          <ButtonLabel>Inbox</ButtonLabel>
          <ButtonSlot $kind="box">
            <Badge $kind="solid" $round>
              12
            </Badge>
          </ButtonSlot>
        </Button>
      </Example>

      <Example
        title="Compact count badge"
        description="One step of padding at the small size stays a whole pixel, so the pill keeps equal space above and below."
        code={`
          <Button $size="sm" $p={1} $border>
            <ButtonLabel>Inbox</ButtonLabel>
            <ButtonSlot $kind="box">
              <Badge $kind="solid">12</Badge>
            </ButtonSlot>
          </Button>
        `}
      >
        <Button $size="sm" $p={1} $border>
          <ButtonLabel>Inbox</ButtonLabel>
          <ButtonSlot $kind="box">
            <Badge $kind="solid">12</Badge>
          </ButtonSlot>
        </Button>
      </Example>

      <Example
        title="Label shown from a container size"
        description="The label shows from the xs size of its container up. In a narrower container, it is visually hidden but still names the button, and the count keeps the room after the icon. A false value always hides the label."
        code={`
          <div className="@container w-64">
            <Button $px="lg" $border>
              <ButtonSlot><IconInbox aria-hidden /></ButtonSlot>
              <ButtonLabel $show="xs">Inbox</ButtonLabel>
              <ButtonSlot $kind="text">12</ButtonSlot>
            </Button>
          </div>
          <Button $px="lg" $border>
            <ButtonSlot><IconArchive aria-hidden /></ButtonSlot>
            <ButtonLabel $show={false}>Archive</ButtonLabel>
          </Button>
        `}
      >
        <div className="flex flex-col items-start gap-3">
          <div
            role="group"
            aria-label="Narrow container"
            className="@container w-64"
          >
            <Button $px="lg" $border>
              <ButtonSlot>
                <IconInbox aria-hidden />
              </ButtonSlot>
              <ButtonLabel $show="xs">Inbox</ButtonLabel>
              <ButtonSlot $kind="text">12</ButtonSlot>
            </Button>
          </div>
          <div
            role="group"
            aria-label="Wide container"
            className="@container w-80"
          >
            <Button $px="lg" $border>
              <ButtonSlot>
                <IconInbox aria-hidden />
              </ButtonSlot>
              <ButtonLabel $show="xs">Inbox</ButtonLabel>
              <ButtonSlot $kind="text">12</ButtonSlot>
            </Button>
          </div>
          <Button $px="lg" $border>
            <ButtonSlot>
              <IconArchive aria-hidden />
            </ButtonSlot>
            <ButtonLabel $show={false}>Archive</ButtonLabel>
          </Button>
        </div>
      </Example>

      <Example
        title="Pill count with a hidden label"
        description="The label always hides but still names the button, so the count has the same room at both round ends."
        code={`
          <Button $lightnessPush $rounded="full">
            <ButtonSlot $kind="text">12</ButtonSlot>
            <ButtonLabel $show={false}>Unread messages</ButtonLabel>
          </Button>
        `}
      >
        <Button $lightnessPush $rounded="full">
          <ButtonSlot $kind="text">12</ButtonSlot>
          <ButtonLabel $show={false}>Unread messages</ButtonLabel>
        </Button>
      </Example>

      <Example
        title="Badge hue"
        description="A hue on a colored badge turns its ring along with its fill."
        code={`
          <Button>
            <ButtonLabel>Reviews</ButtonLabel>
            <ButtonSlot $kind="box">
              <Badge $kind="solid" $round $hue="green" $border>3</Badge>
            </ButtonSlot>
          </Button>
        `}
      >
        <Button>
          <ButtonLabel>Reviews</ButtonLabel>
          <ButtonSlot $kind="box">
            <Badge $kind="solid" $round $hue="green" $border>
              3
            </Badge>
          </ButtonSlot>
        </Button>
      </Example>

      <Example
        title="Keyboard shortcut"
        description="Plain keys in a text slot keep the side padding of the label."
        code={`
          <Button>
            <ButtonLabel>Save</ButtonLabel>
            <ButtonSlot $kind="text">
              <Kbd>⌘S</Kbd>
            </ButtonSlot>
          </Button>
        `}
      >
        <Button>
          <ButtonLabel>Save</ButtonLabel>
          <ButtonSlot $kind="text">
            <Kbd>⌘S</Kbd>
          </ButtonSlot>
        </Button>
      </Example>

      <Example
        title="Right to left shortcut"
        description="In right-to-left text, the shortcut ends the row on the left, and the key chord stays left to right."
        code={`
          <div dir="rtl">
            <Button>
              <ButtonLabel>حفظ</ButtonLabel>
              <ButtonSlot $kind="text">
                <Kbd>⌘S</Kbd>
              </ButtonSlot>
            </Button>
          </div>
        `}
      >
        <div dir="rtl" lang="ar" className="w-full">
          <Button>
            <ButtonLabel>حفظ</ButtonLabel>
            <ButtonSlot $kind="text">
              <Kbd>⌘S</Kbd>
            </ButtonSlot>
          </Button>
        </div>
      </Example>

      <Example
        title="Icon shortcut key"
        description="An icon in a key takes the size of the letters beside it."
        code={`
          <Button>
            <ButtonLabel>Search</ButtonLabel>
            <ButtonSlot $kind="text">
              <Kbd>
                <IconCommand aria-hidden />K
              </Kbd>
            </ButtonSlot>
          </Button>
        `}
      >
        <Button>
          <ButtonLabel>Search</ButtonLabel>
          <ButtonSlot $kind="text">
            <Kbd>
              <IconCommand aria-hidden />K
            </Kbd>
          </ButtonSlot>
        </Button>
      </Example>

      <Example
        title="Filled shortcut"
        description="A flat key fills a slot that is not square, so the slot size sets the chip. A line-tall slot sits as far from the side of the button as from its top."
        code={`
          <Button>
            <ButtonLabel>Search</ButtonLabel>
            <ButtonSlot $kind="box">
              <Kbd $kind="flat">⌘K</Kbd>
            </ButtonSlot>
          </Button>
        `}
      >
        <Button>
          <ButtonLabel>Search</ButtonLabel>
          <ButtonSlot $kind="box">
            <Kbd $kind="flat">⌘K</Kbd>
          </ButtonSlot>
        </Button>
      </Example>

      <Example
        title="Bordered shortcut"
        description="A transparent flat key with a border draws only the outline of the chip, with the same gaps as a filled one."
        code={`
          <Button>
            <ButtonLabel>Search</ButtonLabel>
            <ButtonSlot $kind="box">
              <Kbd $kind="flat" $layer="transparent" $border>
                ⌘K
              </Kbd>
            </ButtonSlot>
          </Button>
        `}
      >
        <Button>
          <ButtonLabel>Search</ButtonLabel>
          <ButtonSlot $kind="box">
            <Kbd $kind="flat" $layer="transparent" $border>
              ⌘K
            </Kbd>
          </ButtonSlot>
        </Button>
      </Example>

      <Example
        title="Floating badge"
        description="A badge that hangs off the top corner at the end of the button."
        code={`
          <Button $lightnessPush>
            <ButtonLabel>Updates</ButtonLabel>
            <ButtonSlot $kind="box" $floating>
              <Badge $kind="solid" $layer="success">New</Badge>
            </ButtonSlot>
          </Button>
        `}
      >
        <div className="pt-3">
          <Button $lightnessPush>
            <ButtonLabel>Updates</ButtonLabel>
            <ButtonSlot $kind="box" $floating>
              <Badge $kind="solid" $layer="success">
                New
              </Badge>
            </ButtonSlot>
          </Button>
        </div>
      </Example>

      <Example
        title="Right to left"
        description="In right-to-left text, the end is on the left, and the floating badge hangs off that corner."
        code={`
          <div dir="rtl">
            <Button $lightnessPush>
              <ButtonLabel>التحديثات</ButtonLabel>
              <ButtonSlot $kind="box" $floating>
                <Badge $kind="solid" $layer="success">جديد</Badge>
              </ButtonSlot>
            </Button>
          </div>
        `}
      >
        <div dir="rtl" lang="ar" className="w-full pt-3">
          <Button $lightnessPush>
            <ButtonLabel>التحديثات</ButtonLabel>
            <ButtonSlot $kind="box" $floating>
              <Badge $kind="solid" $layer="success">
                جديد
              </Badge>
            </ButtonSlot>
          </Button>
        </div>
      </Example>

      <Example
        title="Floating places"
        description="The badge is centered on the corner that its name gives, or on the middle of the top or bottom edge. The start and end follow the text direction."
        code={`
          <Button $lightnessPush>
            <ButtonLabel>Top start</ButtonLabel>
            <ButtonSlot $kind="box" $floating="top-start">
              <Badge $kind="solid" $round>1</Badge>
            </ButtonSlot>
          </Button>
          <Button $lightnessPush>
            <ButtonLabel>Bottom</ButtonLabel>
            <ButtonSlot $kind="box" $floating="bottom">
              <Badge $kind="solid" $round>4</Badge>
            </ButtonSlot>
          </Button>
        `}
      >
        <FloatingPlaces labels={floatingPlaceLabels} />
      </Example>

      <Example
        title="Floating places on round buttons"
        description="A round end shows beside the badge, so the badge moves in from the corner of the box. The marks on the two round icon buttons are smaller. The one on the corner moves in further, and the icon in each mark has the same space on every side."
        code={`
          <Button $rounded="full" $lightnessPush>
            <ButtonLabel>Top end</ButtonLabel>
            <ButtonSlot $kind="box" $floating>
              <Badge $kind="solid" $round>2</Badge>
            </ButtonSlot>
          </Button>
          <Button aria-label="Shared folder" $rounded="full" $lightnessPush>
            <ButtonSlot><IconFolderOpen aria-hidden /></ButtonSlot>
            <ButtonSlot $floating="bottom-end" $layer="success" aria-hidden>
              <IconCheck />
            </ButtonSlot>
          </Button>
        `}
      >
        <FloatingPlaces labels={floatingPlaceLabels} $rounded="full" />
        <div className="flex items-start gap-6 p-3">
          <Button aria-label="Shared folder" $rounded="full" $lightnessPush>
            <ButtonSlot>
              <IconFolderOpen aria-hidden />
            </ButtonSlot>
            <ButtonSlot $floating="bottom-end" $layer="success" aria-hidden>
              <IconCheck />
            </ButtonSlot>
          </Button>
          <Button
            aria-label="Shared inbox"
            $rounded="full"
            $lightnessPush
            className="text-sm"
          >
            <ButtonSlot>
              <IconInbox aria-hidden />
            </ButtonSlot>
            <ButtonSlot $floating="bottom" $layer="success" aria-hidden>
              <IconCheck />
            </ButtonSlot>
          </Button>
        </div>
      </Example>

      <Example
        title="Floating places right to left"
        description="In right-to-left text, the start corners are on the right, and the end corners are on the left. The middle stays in the middle."
        code={`
          <div dir="rtl">
            <Button $lightnessPush>
              <ButtonLabel>أعلى البداية</ButtonLabel>
              <ButtonSlot $kind="box" $floating="top-start">
                <Badge $kind="solid" $round>1</Badge>
              </ButtonSlot>
            </Button>
          </div>
        `}
      >
        <div dir="rtl" lang="ar" className="w-full">
          <FloatingPlaces
            labels={[
              "أعلى البداية",
              "أعلى النهاية",
              "أعلى",
              "أسفل",
              "أسفل البداية",
              "أسفل النهاية",
            ]}
          />
        </div>
      </Example>

      <Example
        title="Floating count on an icon"
        description="A floating box on the icon slot of a button takes the size of the icon, so the count stays smaller than the line. The icon slot is relative, so the count hangs on the corner of the icon."
        code={`
          <Button aria-label="Notifications, 3 unread">
            <ButtonSlot className="relative">
              <IconBell aria-hidden />
              <ButtonSlot $kind="box" $floating aria-hidden>
                <Badge $kind="solid" $layer="danger" $round>3</Badge>
              </ButtonSlot>
            </ButtonSlot>
          </Button>
          <Button aria-label="Inbox, 12 unread">
            <ButtonSlot className="relative">
              <IconInbox aria-hidden />
              <ButtonSlot $kind="box" $floating aria-hidden>
                <Badge $kind="solid" $round>12</Badge>
              </ButtonSlot>
            </ButtonSlot>
            <ButtonLabel>Inbox</ButtonLabel>
          </Button>
        `}
      >
        <div className="flex flex-wrap gap-3 pt-2">
          <Button aria-label="Notifications, 3 unread">
            <ButtonSlot className="relative">
              <IconBell aria-hidden />
              <ButtonSlot $kind="box" $floating aria-hidden>
                <Badge $kind="solid" $layer="danger" $round>
                  3
                </Badge>
              </ButtonSlot>
            </ButtonSlot>
          </Button>
          <Button aria-label="Inbox, 12 unread">
            <ButtonSlot className="relative">
              <IconInbox aria-hidden />
              <ButtonSlot $kind="box" $floating aria-hidden>
                <Badge $kind="solid" $round>
                  12
                </Badge>
              </ButtonSlot>
            </ButtonSlot>
            <ButtonLabel>Inbox</ButtonLabel>
          </Button>
        </div>
      </Example>

      <Example
        title="Floating edit mark"
        description="An icon tile that is a button, with a pencil mark on its bottom-end corner. The mark paints its own surface, so its icon sits inside it, and aria-label names the button."
        code={`
          <Button aria-label="Change the icon" $layer="brand" $hue="orange" $rounded="xl" $p={3.5}>
            <ButtonSlot className="text-4xl"><IconShoppingBag aria-hidden /></ButtonSlot>
            <ButtonSlot $floating="bottom-end" $size="xl" aria-hidden className="text-sm">
              <IconPencil />
            </ButtonSlot>
          </Button>
        `}
      >
        <div className="p-3">
          <Button
            aria-label="Change the icon"
            $layer="brand"
            $hue="orange"
            $rounded="xl"
            $p={3.5}
          >
            <ButtonSlot className="text-4xl">
              <IconShoppingBag aria-hidden />
            </ButtonSlot>
            <ButtonSlot
              $floating="bottom-end"
              $size="xl"
              aria-hidden
              className="text-sm"
            >
              <IconPencil />
            </ButtonSlot>
          </Button>
        </div>
      </Example>

      <Example
        title="Label and description"
        description="A label over a description, both truncated. The avatar spans the two rows, and the shortcut stays on the first."
        code={`
          <Button $lightnessOffset $rounded="xl" $p={3}>
            <ButtonSlot $kind="box" $size="lg" $rowSpan={2}><Avatar $layer="secondary">UI</Avatar></ButtonSlot>
            <ButtonContent>
              <ButtonLabel>Open Ariakit UI</ButtonLabel>
              <ButtonDescription>…</ButtonDescription>
            </ButtonContent>
            <ButtonSlot $kind="text">
              <Kbd>↵</Kbd>
            </ButtonSlot>
          </Button>
        `}
      >
        <Button
          $lightnessOffset
          $rounded="xl"
          $p={3}
          className="max-w-96 justify-start text-start"
        >
          <ButtonSlot $kind="box" $size="lg" $rowSpan={2}>
            <Avatar $layer="secondary">UI</Avatar>
          </ButtonSlot>
          <ButtonContent>
            <ButtonLabel>Open Ariakit UI</ButtonLabel>
            <ButtonDescription>
              A secondary line that truncates when the row runs out of room
            </ButtonDescription>
          </ButtonContent>
          <ButtonSlot $kind="text">
            <Kbd>↵</Kbd>
          </ButtonSlot>
        </Button>
      </Example>

      <Example
        title="Clamped description"
        description="The description wraps onto a set number of lines, and an ellipsis ends the rest."
        code={`
          <Button $lightnessOffset $rounded="xl" $p={3}>
            <ButtonSlot>
              <IconFolderOpen aria-hidden />
            </ButtonSlot>
            <ButtonContent>
              <ButtonLabel>Recent projects</ButtonLabel>
              <ButtonDescription $truncate={false} $lineClamp={2}>…</ButtonDescription>
            </ButtonContent>
          </Button>
        `}
      >
        <Button
          $lightnessOffset
          $rounded="xl"
          $p={3}
          className="max-w-96 justify-start text-start"
        >
          <ButtonSlot>
            <IconFolderOpen aria-hidden />
          </ButtonSlot>
          <ButtonContent>
            <ButtonLabel>Recent projects</ButtonLabel>
            <ButtonDescription $truncate={false} $lineClamp={2}>
              The projects you opened in the last month, with the most recent
              first. Pinned projects stay at the top of the list, and archived
              projects do not show here.
            </ButtonDescription>
          </ButtonContent>
        </Button>
      </Example>

      <Example
        title="Horizontal content"
        description="The description sits beside the label, and it wraps below only when the row is full."
        code={`
          <Button $lightnessOffset $rounded="xl" $p={3}>
            <ButtonContent $orientation="horizontal">
              <ButtonLabel>Storage</ButtonLabel>
              <ButtonDescription $truncate={false}>12 GB of 50 GB used</ButtonDescription>
            </ButtonContent>
          </Button>
        `}
      >
        <Button
          $lightnessOffset
          $rounded="xl"
          $p={3}
          className="justify-start text-start"
        >
          <ButtonContent $orientation="horizontal">
            <ButtonLabel>Storage</ButtonLabel>
            <ButtonDescription $truncate={false}>
              12 GB of 50 GB used
            </ButtonDescription>
          </ButtonContent>
        </Button>
      </Example>

      <Example
        title="Disabled"
        description="The badge fill fades into the button's surface while its text keeps adaptive contrast. The button stops responding to the pointer."
        code={`
          <Button disabled>
            <ButtonSlot>
              <IconTrash aria-hidden />
            </ButtonSlot>
            <ButtonLabel>Delete</ButtonLabel>
            <ButtonSlot $kind="box">
              <Badge $kind="solid" $round>3</Badge>
            </ButtonSlot>
          </Button>
        `}
      >
        <Button disabled>
          <ButtonSlot>
            <IconTrash aria-hidden />
          </ButtonSlot>
          <ButtonLabel>Delete</ButtonLabel>
          <ButtonSlot $kind="box">
            <Badge $kind="solid" $round>
              3
            </Badge>
          </ButtonSlot>
        </Button>
      </Example>

      <Example
        title="Disabled upload label"
        description="A file input's label takes the disabled look through the style recipe, while the input carries the disabled attribute."
        code={`
          <label {...button.jsx({ $disabled: true })}>
            <input type="file" disabled className="sr-only" />
            Upload attachment
          </label>
        `}
      >
        <label {...button.jsx({ $disabled: true })}>
          <input type="file" disabled className="sr-only" />
          Upload attachment
        </label>
      </Example>

      <Example
        title="Disabled avatars"
        description="Disabled controls with a tinted avatar, a full color avatar, a $contrast avatar with an explicit $mix, an image avatar, and image avatars with initials in a fallback. A mix goes back to the full color before the fade, so the tinted avatar fades to the same surface as the full color one. The fallback hides once the image loads, so the faded image shows the avatar surface, not the initials."
        code={`
          <Button disabled>
            <ButtonSlot $kind="box"><Avatar $layer="brand">J</Avatar></ButtonSlot>
            <ButtonLabel>Jane Doe</ButtonLabel>
          </Button>
          <Button disabled>
            <ButtonSlot $kind="box">
              <Avatar $layer="brand" $mix={false}>R</Avatar>
            </ButtonSlot>
            <ButtonLabel>Rosa Delgado</ButtonLabel>
          </Button>
          <Button disabled>
            <ButtonSlot $kind="box">
              <Avatar $layer="brand" $contrast $mix={15}>C</Avatar>
            </ButtonSlot>
            <ButtonLabel>Carmen Ruiz</ButtonLabel>
          </Button>
          <Button disabled>
            <ButtonSlot $kind="box">
              <Avatar>
                <AvatarImage src={avatarImage} />
              </Avatar>
            </ButtonSlot>
            <ButtonLabel>Ariakit</ButtonLabel>
          </Button>
          <Button disabled>
            <ButtonSlot $kind="box">
              <Avatar>
                <AvatarImage src={avatarImage} />
                <AvatarFallback>MR</AvatarFallback>
              </Avatar>
            </ButtonSlot>
            <ButtonLabel>Maya Rivera</ButtonLabel>
          </Button>
          <Button disabled>
            <ButtonSlot $kind="box">
              <Avatar $layer="brand">
                <AvatarImage src={avatarImage} />
                <AvatarFallback>NP</AvatarFallback>
              </Avatar>
            </ButtonSlot>
            <ButtonLabel>Noah Patel</ButtonLabel>
          </Button>
        `}
      >
        <Button disabled>
          <ButtonSlot $kind="box">
            <Avatar $layer="brand">J</Avatar>
          </ButtonSlot>
          <ButtonLabel>Jane Doe</ButtonLabel>
        </Button>
        <Button disabled>
          <ButtonSlot $kind="box">
            <Avatar $layer="brand" $mix={false}>
              R
            </Avatar>
          </ButtonSlot>
          <ButtonLabel>Rosa Delgado</ButtonLabel>
        </Button>
        <Button disabled>
          <ButtonSlot $kind="box">
            <Avatar $layer="brand" $contrast $mix={15}>
              C
            </Avatar>
          </ButtonSlot>
          <ButtonLabel>Carmen Ruiz</ButtonLabel>
        </Button>
        <Button disabled>
          <ButtonSlot $kind="box">
            <Avatar>
              <AvatarImage src={avatarImage} />
            </Avatar>
          </ButtonSlot>
          <ButtonLabel>Ariakit</ButtonLabel>
        </Button>
        <Button disabled>
          <ButtonSlot $kind="box">
            <Avatar>
              <AvatarImage src={avatarImage} />
              <AvatarFallback>MR</AvatarFallback>
            </Avatar>
          </ButtonSlot>
          <ButtonLabel>Maya Rivera</ButtonLabel>
        </Button>
        <Button disabled>
          <ButtonSlot $kind="box">
            <Avatar $layer="brand">
              <AvatarImage src={avatarImage} />
              <AvatarFallback>NP</AvatarFallback>
            </Avatar>
          </ButtonSlot>
          <ButtonLabel>Noah Patel</ButtonLabel>
        </Button>
      </Example>

      <Example
        title="Disabled fieldset"
        description="The fieldset disables the button and its slots. The button in the first legend stays enabled."
        code={`
          <fieldset disabled>
            <legend>
              <Button>
                Actions
                <ButtonSlot $kind="box">
                  <Badge $kind="solid">1</Badge>
                </ButtonSlot>
              </Button>
            </legend>
            <Button>
              <ButtonSlot $kind="box"><Avatar $layer="brand">J</Avatar></ButtonSlot>
              <ButtonLabel>Jane Doe</ButtonLabel>
              <ButtonSlot $kind="box">
                <Badge $kind="solid">3</Badge>
              </ButtonSlot>
            </Button>
          </fieldset>
        `}
      >
        <fieldset disabled>
          <legend>
            <Button>
              Actions
              <ButtonSlot $kind="box">
                <Badge $kind="solid">1</Badge>
              </ButtonSlot>
            </Button>
          </legend>
          <Button>
            <ButtonSlot $kind="box">
              <Avatar $layer="brand">J</Avatar>
            </ButtonSlot>
            <ButtonLabel>Jane Doe</ButtonLabel>
            <ButtonSlot $kind="box">
              <Badge $kind="solid">3</Badge>
            </ButtonSlot>
          </Button>
        </fieldset>
      </Example>

      <Example
        title="Nested badge and avatar"
        description="A badge and an avatar in box slots can sit inside the button content."
        code={`
          <Button>
            <ButtonContent $orientation="horizontal">
              <ButtonSlot $kind="box"><Avatar $layer="brand">J</Avatar></ButtonSlot>
              <ButtonLabel>Jane Doe</ButtonLabel>
              <ButtonSlot $kind="box">
                <Badge $kind="solid">3</Badge>
              </ButtonSlot>
            </ButtonContent>
          </Button>
        `}
      >
        <Button>
          <ButtonContent $orientation="horizontal">
            <ButtonSlot $kind="box">
              <Avatar $layer="brand">J</Avatar>
            </ButtonSlot>
            <ButtonLabel>Jane Doe</ButtonLabel>
            <ButtonSlot $kind="box">
              <Badge $kind="solid">3</Badge>
            </ButtonSlot>
          </ButtonContent>
        </Button>
      </Example>

      <Example
        title="Disabled fill"
        description="The neutral fill stays and keeps the shape of the button in both themes."
        code={`
          <Button $lightnessPush disabled>Archive</Button>
        `}
      >
        <Button $lightnessPush disabled>
          Archive
        </Button>
      </Example>

      <Example
        title="Disabled brand"
        description="The color fades into the surface around the button, and the text fades."
        code={`
          <Button $layer="brand" disabled>Publish</Button>
        `}
      >
        <Button $layer="brand" disabled>
          Publish
        </Button>
      </Example>

      <Example
        title="Disabled colors"
        description="Other colors fade the same way. A disabled fieldset fades a colored button without the disabled prop."
        code={`
          <Button $layer="danger" disabled>Delete</Button>
          <Button $layer="brand" disabled>Deploy</Button>
          <fieldset disabled>
            <Button $layer="brand">Save</Button>
          </fieldset>
        `}
      >
        <Button $layer="danger" disabled>
          Delete
        </Button>
        <Button $layer="brand" disabled>
          Deploy
        </Button>
        <fieldset disabled>
          <Button $layer="brand">Save</Button>
        </fieldset>
      </Example>

      <Example
        title="Disabled canvas"
        description="A canvas button keeps its neutral fill on a colored surface while disabled, so its boundary stays visible."
        code={`
          <Frame $layer="brand" $p={3}>
            <Button $layer="canvas" disabled>Invite</Button>
          </Frame>
        `}
      >
        <Frame $layer="brand" $p={3}>
          <Button $layer="canvas" disabled>
            Invite
          </Button>
        </Frame>
      </Example>

      <Example
        title="Focusable disabled"
        description="It stays in the tab order, and assistive technology announces it as disabled. It looks like the disabled fill."
        code={`
          <Button $lightnessPush disabled accessibleWhenDisabled>Export</Button>
        `}
      >
        <Button $lightnessPush disabled accessibleWhenDisabled>
          Export
        </Button>
      </Example>

      <Example
        title="Disabled inverted"
        description="The inverted surface fades into the surface around the button, like a disabled colored button, and the text fades. A disabled fieldset fades it without the disabled prop. On a mid-tone surface, the faded surface stays on the inverted side."
        code={`
          <Button $invert disabled>Continue</Button>
          <fieldset disabled>
            <Button $invert>Save</Button>
          </fieldset>
          <Frame $layer="brand" $p={3}>
            <Button $invert disabled>Vote</Button>
          </Frame>
          <Frame $layer="secondary" $p={3}>
            <Button $invert disabled>Vote</Button>
          </Frame>
        `}
      >
        <Button $invert disabled>
          Continue
        </Button>
        <fieldset disabled>
          <Button $invert>Save</Button>
        </fieldset>
        <Frame $layer="brand" $p={3}>
          <Button $invert disabled>
            Vote
          </Button>
        </Frame>
        <Frame $layer="secondary" $p={3}>
          <Button $invert disabled>
            Vote
          </Button>
        </Frame>
      </Example>

      <Example
        title="Thin focus ring"
        description="Tab to the button to see a focus ring thinner than the default."
        code={`
          <Button $lightnessPush $focus={1}>Rename</Button>
        `}
      >
        <Button $lightnessPush $focus={1}>
          Rename
        </Button>
      </Example>

      <Example
        title="Thick focus ring"
        description="Tab to the button to see a focus ring thicker than the default."
        code={`
          <Button $lightnessPush $focus={3}>Move</Button>
        `}
      >
        <Button $lightnessPush $focus={3}>
          Move
        </Button>
      </Example>

      <Example
        title="Offset focus ring"
        description="Tab to the button to see the focus ring farther from its edge."
        code={`
          <Button $lightnessPush $focusOffset={2}>Share</Button>
        `}
      >
        <Button $lightnessPush $focusOffset={2}>
          Share
        </Button>
      </Example>

      <Example
        title="Highlighted focus"
        description="Keyboard focus fills the button with the brand color instead of a ring. Tab into the group to see it. The last button is pressed."
        code={`
          <ButtonGroup $border $layout="vertical">
            <Button $focusHighlight>Open</Button>
            <Button $focusHighlight>Duplicate</Button>
            <Button $focusHighlight>Download</Button>
            <Button $focusHighlight $selectedLayer="brand" aria-pressed>
              Pin
            </Button>
          </ButtonGroup>
        `}
      >
        <ButtonGroup aria-label="File actions" $border $layout="vertical">
          <Button $focusHighlight>Open</Button>
          <Button $focusHighlight>Duplicate</Button>
          <Button $focusHighlight>Download</Button>
          <Button $focusHighlight $selectedLayer="brand" aria-pressed>
            Pin
          </Button>
        </ButtonGroup>
      </Example>

      <Example
        title="Bordered group"
        description="The group owns the surface and the edge, and the buttons rest on it."
        code={`
          <ButtonGroup $border>
            <Button>Cut</Button>
            <Button>Copy</Button>
            <Button>Paste</Button>
          </ButtonGroup>
        `}
      >
        <ButtonGroup aria-label="Clipboard" $border>
          <Button>Cut</Button>
          <Button>Copy</Button>
          <Button>Paste</Button>
        </ButtonGroup>
      </Example>

      <Example
        title="Plain group"
        description="Without a surface, an edge, or padding, the buttons keep a gap and their round corners."
        code={`
          <ButtonGroup $p="none">
            <Button>Cut</Button>
            <Button $hovered>Copy</Button>
            <Button>Paste</Button>
          </ButtonGroup>
        `}
      >
        <ButtonGroup aria-label="Plain clipboard" $p="none">
          <Button>Cut</Button>
          <Button $hovered>Copy</Button>
          <Button>Paste</Button>
        </ButtonGroup>
      </Example>

      <Example
        title="Joined buttons"
        description="With no padding or gap, bordered buttons share one edge and square the corners between them."
        code={`
          <ButtonGroup $p="none" $gap={0}>
            <Button $border $borderType="border">Day</Button>
            <Button $border $borderType="border">Week</Button>
            <Button $border $borderType="border">Month</Button>
          </ButtonGroup>
        `}
      >
        <ButtonGroup aria-label="Period" $p="none" $gap={0}>
          <Button $border $borderType="border">
            Day
          </Button>
          <Button $border $borderType="border">
            Week
          </Button>
          <Button $border $borderType="border">
            Month
          </Button>
        </ButtonGroup>
      </Example>

      <Example
        title="Stretched group"
        description="The group fills the row, and each button gets an equal share of it."
        code={`
          <ButtonGroup $border $layout="stretch">
            <Button>Decline</Button>
            <Button>Maybe</Button>
            <Button>Accept</Button>
          </ButtonGroup>
        `}
      >
        <ButtonGroup aria-label="RSVP" $border $layout="stretch">
          <Button>Decline</Button>
          <Button>Maybe</Button>
          <Button>Accept</Button>
        </ButtonGroup>
      </Example>

      <Example
        title="Spaced group"
        description="With a gap, the buttons keep all four corners and do not join."
        code={`
          <ButtonGroup $border $gap="md">
            <Button>PNG</Button>
            <Button>SVG</Button>
            <Button>PDF</Button>
          </ButtonGroup>
        `}
      >
        <ButtonGroup aria-label="Export format" $border $gap="md">
          <Button>PNG</Button>
          <Button>SVG</Button>
          <Button>PDF</Button>
        </ButtonGroup>
      </Example>

      <Example
        title="Small group"
        description="The group sets the font size for all its buttons, so they scale together."
        code={`
          <ButtonGroup $border $size="sm">
            <Button>50%</Button>
            <Button>100%</Button>
            <Button>200%</Button>
          </ButtonGroup>
        `}
      >
        <ButtonGroup aria-label="Zoom level" $border $size="sm">
          <Button>50%</Button>
          <Button>100%</Button>
          <Button>200%</Button>
        </ButtonGroup>
      </Example>

      <Example
        title="Wrapping group"
        description="Buttons that do not fit on the row move to the next one."
        code={`
          <ButtonGroup $layout="wrap" $gap="sm">
            <Button $lightnessOffset>Design</Button>
            <Button $lightnessOffset>Engineering</Button>
            <Button $lightnessOffset>Marketing</Button>
            <Button $lightnessOffset>Operations</Button>
            <Button $lightnessOffset>Support</Button>
          </ButtonGroup>
        `}
      >
        <ButtonGroup
          aria-label="Filters"
          $layout="wrap"
          $gap="sm"
          className="max-w-72"
        >
          <Button $lightnessOffset>Design</Button>
          <Button $lightnessOffset>Engineering</Button>
          <Button $lightnessOffset>Marketing</Button>
          <Button $lightnessOffset>Operations</Button>
          <Button $lightnessOffset>Support</Button>
        </ButtonGroup>
      </Example>

      <Example
        title="Pipe separators"
        description="Thin rules between the buttons. A rule hides next to a hovered, selected or focused button."
        code={`
          <ButtonGroup $border>
            <Button>Undo</Button>
            <ButtonSeparator />
            <Button>Redo</Button>
            <ButtonSeparator />
            <Button>Revert</Button>
          </ButtonGroup>
        `}
      >
        <ButtonGroup aria-label="History" $border>
          <Button>Undo</Button>
          <ButtonSeparator />
          <Button>Redo</Button>
          <ButtonSeparator />
          <Button>Revert</Button>
        </ButtonGroup>
      </Example>

      <Example
        title="Hovered button"
        description="$hovered shows the hover state of a button while the pointer is elsewhere, such as on the anchor of an open hovercard. The rules beside it hide, as beside a button under the pointer."
        code={`
          <ButtonGroup $border>
            <Button $hovered>Undo</Button>
            <ButtonSeparator />
            <Button>Redo</Button>
            <ButtonSeparator />
            <Button>Revert</Button>
          </ButtonGroup>
        `}
      >
        <ButtonGroup aria-label="Hovered history" $border>
          <Button $hovered>Undo</Button>
          <ButtonSeparator />
          <Button>Redo</Button>
          <ButtonSeparator />
          <Button>Revert</Button>
        </ButtonGroup>
      </Example>

      <Example
        title="Separators from the separator prop"
        description="Each button after the first renders a rule before it, hidden from assistive technologies. A rule hides next to a hovered, selected or focused button."
        code={`
          <ButtonGroup $border>
            {["Cut", "Copy", "Paste"].map((label, index) => (
              <Button key={label} separator={!!index}>
                {label}
              </Button>
            ))}
          </ButtonGroup>
        `}
      >
        <ButtonGroup aria-label="Clipboard" $border>
          {["Cut", "Copy", "Paste"].map((label, index) => (
            <Button key={label} separator={!!index}>
              {label}
            </Button>
          ))}
        </ButtonGroup>
      </Example>

      <Example
        title="Separators in a wide gap"
        description="The gap leaves room for a hover surface beside each mark, so the marks stay next to a hovered, selected or focused button."
        code={`
          <ButtonGroup $border $gap="lg">
            <Button>Undo</Button>
            <ButtonSeparator />
            <Button>Redo</Button>
            <ButtonSeparator $kind="slash" />
            <Button>Revert</Button>
          </ButtonGroup>
        `}
      >
        <ButtonGroup aria-label="Spaced history" $border $gap="lg">
          <Button>Undo</Button>
          <ButtonSeparator />
          <Button>Redo</Button>
          <ButtonSeparator $kind="slash" />
          <Button>Revert</Button>
        </ButtonGroup>
      </Example>

      <Example
        title="Chevron separators"
        description="Chevrons for a path. They stay next to a hovered button and turn around in right-to-left text."
        code={`
          <ButtonGroup $border>
            <Button>Home</Button>
            <ButtonSeparator $kind="chevron" />
            <Button>Projects</Button>
            <ButtonSeparator $kind="chevron" />
            <Button>Ariakit</Button>
          </ButtonGroup>
        `}
      >
        <ButtonGroup aria-label="Path" $border>
          <Button>Home</Button>
          <ButtonSeparator $kind="chevron" />
          <Button>Projects</Button>
          <ButtonSeparator $kind="chevron" />
          <Button>Ariakit</Button>
        </ButtonGroup>
      </Example>

      <Example
        title="Full-height separators"
        description="The rules run through the padding of the group to its edge."
        code={`
          <ButtonGroup $border>
            <Button>Zoom out</Button>
            <ButtonSeparator $size="full" />
            <Button>Fit</Button>
            <ButtonSeparator $size="full" />
            <Button>Zoom in</Button>
          </ButtonGroup>
        `}
      >
        <ButtonGroup aria-label="Zoom" $border>
          <Button>Zoom out</Button>
          <ButtonSeparator $size="full" />
          <Button>Fit</Button>
          <ButtonSeparator $size="full" />
          <Button>Zoom in</Button>
        </ButtonGroup>
      </Example>

      <Example
        title="Thick separators"
        description="Wider rules, which paint lighter so they do not get heavier."
        code={`
          <ButtonGroup $border>
            <Button>Share</Button>
            <ButtonSeparator $width={3} />
            <Button>Duplicate</Button>
            <ButtonSeparator $width={3} />
            <Button>Archive</Button>
          </ButtonGroup>
        `}
      >
        <ButtonGroup aria-label="Item actions" $border>
          <Button>Share</Button>
          <ButtonSeparator $width={3} />
          <Button>Duplicate</Button>
          <ButtonSeparator $width={3} />
          <Button>Archive</Button>
        </ButtonGroup>
      </Example>

      <Example
        title="Segmented control"
        description="A radio group whose checked button has a stronger fill. Select another button to move the selection."
        code={`
          <ak.RadioProvider>
            <ak.RadioGroup render={<ButtonGroup $border />}>
              <ak.Radio value="list" render={
                <Button $selectedOffset={1.5} />
              }>List</ak.Radio>
              <ak.Radio value="grid" render={
                <Button $selectedOffset={1.5} />
              }>Grid</ak.Radio>
              <ak.Radio value="board" render={
                <Button $selectedOffset={1.5} />
              }>Board</ak.Radio>
            </ak.RadioGroup>
          </ak.RadioProvider>
        `}
      >
        <ak.RadioProvider defaultValue="list">
          <ak.RadioGroup aria-label="View" render={<ButtonGroup $border />}>
            <ak.Radio value="list" render={<Button $selectedOffset={1.5} />}>
              List
            </ak.Radio>
            <ak.Radio value="grid" render={<Button $selectedOffset={1.5} />}>
              Grid
            </ak.Radio>
            <ak.Radio value="board" render={<Button $selectedOffset={1.5} />}>
              Board
            </ak.Radio>
          </ak.RadioGroup>
        </ak.RadioProvider>
      </Example>

      <Example
        title="Horizontal bar"
        description="A bar marks the checked item while the focused item keeps its full outline at the group edge."
        code={`
        <ak.RadioProvider defaultValue="small">
          <ak.RadioGroup render={<ButtonGroup $border $borderType="ring" $p={0} />}>
            <ak.Radio value="small" render={<Button bar />}>Small</ak.Radio>
            <ak.Radio value="large" render={<Button bar />}>Large</ak.Radio>
          </ak.RadioGroup>
        </ak.RadioProvider>
      `}
      >
        <ak.RadioProvider defaultValue="small">
          <ak.RadioGroup
            aria-label="Horizontal size"
            render={<ButtonGroup $border $borderType="ring" $p={0} />}
          >
            <ak.Radio value="small" render={<Button bar />}>
              Small
            </ak.Radio>
            <ak.Radio value="large" render={<Button bar />}>
              Large
            </ak.Radio>
          </ak.RadioGroup>
        </ak.RadioProvider>
      </Example>

      <Example
        title="Vertical bar"
        description="A vertical radio group. A bar along the end edge marks the checked row."
        code={`
          <ak.RadioProvider>
            <ak.RadioGroup render={<ButtonGroup $border $layout="vertical" />}>
              <ak.Radio value="system" render={<Button bar />}>System</ak.Radio>
              <ak.Radio value="light" render={<Button bar />}>Light</ak.Radio>
              <ak.Radio value="dark" render={<Button bar />}>Dark</ak.Radio>
            </ak.RadioGroup>
          </ak.RadioProvider>
        `}
      >
        <ak.RadioProvider defaultValue="system">
          <ak.RadioGroup
            aria-label="Theme"
            render={<ButtonGroup $border $layout="vertical" />}
          >
            <ak.Radio value="system" render={<Button bar />}>
              System
            </ak.Radio>
            <ak.Radio value="light" render={<Button bar />}>
              Light
            </ak.Radio>
            <ak.Radio value="dark" render={<Button bar />}>
              Dark
            </ak.Radio>
          </ak.RadioGroup>
        </ak.RadioProvider>
      </Example>

      <Example
        title="Current link"
        description="The current link keeps a selected surface. The slash next to the current link hides."
        code={`
          <ButtonGroup $border>
            <Button $selectedOffset={2} render={<a />}>Overview</Button>
            <ButtonSeparator $kind="slash" />
            <Button $selectedOffset={2} render={<a />}>Activity</Button>
            <ButtonSeparator $kind="slash" />
            <Button $selectedOffset={2} render={<a />}>Settings</Button>
          </ButtonGroup>
        `}
      >
        <ButtonGroup aria-label="Project" $border>
          <Button
            $selectedOffset={2}
            render={<a href="#overview" aria-current="page" />}
          >
            Overview
          </Button>
          <ButtonSeparator $kind="slash" />
          <Button $selectedOffset={2} render={<a href="#activity" />}>
            Activity
          </Button>
          <ButtonSeparator $kind="slash" />
          <Button $selectedOffset={2} render={<a href="#settings" />}>
            Settings
          </Button>
        </ButtonGroup>
      </Example>

      <Example
        title="Empty, false, and unknown current values"
        description="Idle links carry an empty or false aria-current, which does not count as current, and a clicked link carries a token ARIA does not list, which does. No link shows a selected surface until one is clicked, and then only the slashes next to that link hide."
        code={`
          <ButtonGroup $border>
            <Button $selectedOffset={2} render={<a aria-current="" />}>Overview</Button>
            <ButtonSeparator $kind="slash" />
            <Button $selectedOffset={2} render={<a aria-current={false} />}>Activity</Button>
            <ButtonSeparator $kind="slash" />
            <Button $selectedOffset={2} render={<a aria-current="" />}>Settings</Button>
          </ButtonGroup>
        `}
      >
        <LooseCurrentLinks />
      </Example>

      <Example
        title="On a brand layer"
        description="A filled button shades the brand surface, and a flat button takes its color."
        code={`
          <Frame $layer="brand" $rounded="xl" $p={4}>
            <Text>Your trial ends soon.</Text>
            <Button $lightnessPush>Upgrade</Button>
            <Button>Not now</Button>
          </Frame>
        `}
      >
        <Frame
          $layer="brand"
          $rounded="xl"
          $p={4}
          className="flex flex-wrap items-center gap-3"
        >
          <Text>Your trial ends soon.</Text>
          <Button $lightnessPush>Upgrade</Button>
          <Button>Not now</Button>
        </Frame>
      </Example>

      <Example
        title="Joined selection"
        description="The current Week button paints a blue surface and owns its shared edges in a row of joined buttons."
        code={`
          <div
            role="group"
            aria-label="Joined selection"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "horizontal",
              $gap: 0,
              $p: "none",
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button aria-current="true" {...button.jsx({ $border: 2, $borderType: "border", $layer: "blue" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        `}
      >
        <div className="w-80 max-w-full">
          <div
            role="group"
            aria-label="Joined selection"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "horizontal",
              $gap: 0,
              $p: "none",
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button
              aria-current="true"
              {...button.jsx({
                $border: 2,
                $borderType: "border",
                $layer: "blue",
              })}
            >
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        </div>
      </Example>

      <Example
        title="Independent"
        description="Buttons keep separate corners when joining is disabled, even with no gap."
        code={`
          <div
            role="group"
            aria-label="Independent"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "horizontal",
              $gap: 0,
              $p: "none",
              $joined: false,
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        `}
      >
        <div className="w-80 max-w-full">
          <div
            role="group"
            aria-label="Independent"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "horizontal",
              $gap: 0,
              $p: "none",
              $joined: false,
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        </div>
      </Example>

      <Example
        title="Joined vertical"
        description="A vertical group joins the borders and corners of adjacent buttons."
        code={`
          <div
            role="group"
            aria-label="Joined vertical"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "vertical",
              $gap: "auto",
              $p: "none",
              $joined: true,
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        `}
      >
        <div className="w-80 max-w-full">
          <div
            role="group"
            aria-label="Joined vertical"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "vertical",
              $gap: "auto",
              $p: "none",
              $joined: true,
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        </div>
      </Example>

      <Example
        title="Horizontal"
        description="A horizontal group joins adjacent buttons when the gap and padding resolve to zero."
        code={`
          <div
            role="group"
            aria-label="Horizontal"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "horizontal",
              $gap: "auto",
              $p: "none",
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        `}
      >
        <div className="w-80 max-w-full">
          <div
            role="group"
            aria-label="Horizontal"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "horizontal",
              $gap: "auto",
              $p: "none",
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        </div>
      </Example>

      <Example
        title="Stretched"
        description="The buttons stretch to fill the width of the group."
        code={`
          <div
            role="group"
            aria-label="Stretched"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "stretch",
              $gap: 0,
              $p: "none",
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        `}
      >
        <div className="w-80 max-w-full">
          <div
            role="group"
            aria-label="Stretched"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "stretch",
              $gap: 0,
              $p: "none",
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        </div>
      </Example>

      <Example
        title="Padded"
        description="Padding around the buttons keeps their corners separate."
        code={`
          <div
            role="group"
            aria-label="Padded"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "horizontal",
              $gap: 0,
              $p: 2,
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        `}
      >
        <div className="w-80 max-w-full">
          <div
            role="group"
            aria-label="Padded"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "horizontal",
              $gap: 0,
              $p: 2,
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        </div>
      </Example>

      <Example
        title="Spaced"
        description="A medium gap separates the buttons and keeps their corners."
        code={`
          <div
            role="group"
            aria-label="Spaced"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "horizontal",
              $gap: "md",
              $p: "none",
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        `}
      >
        <div className="w-80 max-w-full">
          <div
            role="group"
            aria-label="Spaced"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "horizontal",
              $gap: "md",
              $p: "none",
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        </div>
      </Example>

      <Example
        title="Vertical"
        description="A vertical group keeps separate button corners by default."
        code={`
          <div
            role="group"
            aria-label="Vertical"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "vertical",
              $gap: "auto",
              $p: "none",
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        `}
      >
        <div className="w-80 max-w-full">
          <div
            role="group"
            aria-label="Vertical"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "vertical",
              $gap: "auto",
              $p: "none",
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        </div>
      </Example>

      <Example
        title="Wrapped"
        description="Buttons wrap onto more rows when the group is narrow."
        code={`
          <div
            role="group"
            aria-label="Wrapped"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "wrap",
              $gap: "auto",
              $p: "none",
              className: "w-32",
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        `}
      >
        <div className="w-80 max-w-full">
          <div
            role="group"
            aria-label="Wrapped"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "wrap",
              $gap: "auto",
              $p: "none",
              className: "w-32",
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        </div>
      </Example>

      <Example
        title="Numeric zero"
        description="Numeric zero padding joins the buttons, like the none padding value."
        code={`
          <div
            role="group"
            aria-label="Numeric zero"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "horizontal",
              $gap: "auto",
              $p: 0,
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        `}
      >
        <div className="w-80 max-w-full">
          <div
            role="group"
            aria-label="Numeric zero"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "horizontal",
              $gap: "auto",
              $p: 0,
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        </div>
      </Example>

      <Example
        title="Pixel zero"
        description="Zero pixel padding joins the buttons, like the none padding value."
        code={`
          <div
            role="group"
            aria-label="Pixel zero"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "horizontal",
              $gap: "auto",
              $p: "0px",
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        `}
      >
        <div className="w-80 max-w-full">
          <div
            role="group"
            aria-label="Pixel zero"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "horizontal",
              $gap: "auto",
              $p: "0px",
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        </div>
      </Example>

      <Example
        title="Rem zero"
        description="Zero rem padding joins the buttons, like the none padding value."
        code={`
          <div
            role="group"
            aria-label="Rem zero"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "horizontal",
              $gap: "auto",
              $p: "0rem",
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        `}
      >
        <div className="w-80 max-w-full">
          <div
            role="group"
            aria-label="Rem zero"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "horizontal",
              $gap: "auto",
              $p: "0rem",
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        </div>
      </Example>

      <Example
        title="Calculated zero"
        description="Calculated zero padding joins the buttons, like the none padding value."
        code={`
          <div
            role="group"
            aria-label="Calculated zero"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "horizontal",
              $gap: "auto",
              $p: "calc(0px)",
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        `}
      >
        <div className="w-80 max-w-full">
          <div
            role="group"
            aria-label="Calculated zero"
            {...buttonGroup.jsx({
              $border: 2,
              $layout: "horizontal",
              $gap: "auto",
              $p: "calc(0px)",
            })}
          >
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Day
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Week
            </ak.Button>
            <ak.Button {...button.jsx({ $border: 2, $borderType: "border" })}>
              Month
            </ak.Button>
          </div>
        </div>
      </Example>
      <Example
        title="Control surfaces"
        description="The shared control recipe supplies the surface and spacing for a custom button. Transparent controls and explicit border choices keep their own appearance."
        code={`
          <ak.Button {...control.jsx({ $layer: "brand" })}>Sync now</ak.Button>
          <ak.Button {...control.jsx({ $layer: "transparent" })}>Skip sync</ak.Button>
          <ak.Button {...control.jsx({ $layer: false })}>Cancel sync</ak.Button>
          <ak.Button {...control.jsx({ $layer: "brand", $border: false })}>Sync without border</ak.Button>
        `}
      >
        <ak.Button {...control.jsx({ $layer: "brand" })}>Sync now</ak.Button>
        <ak.Button {...control.jsx({ $layer: "transparent" })}>
          Skip sync
        </ak.Button>
        <ak.Button {...control.jsx({ $layer: false })}>Cancel sync</ak.Button>
        <ak.Button {...control.jsx({ $layer: "brand", $border: false })}>
          Sync without border
        </ak.Button>
      </Example>
      <Example
        title="Dimmed button"
        description="$ink dims the label and the slots together, because the ink inherits into the slots. A badge only dims down to its own readable floor. The button returns to full strength under the pointer through its $hoverInk default, unless that default is cleared."
        code={`
          <Button $ink={60}>
            <ButtonSlot><IconShare aria-hidden /></ButtonSlot>
            <ButtonLabel>Share</ButtonLabel>
            <ButtonSlot $kind="box">
              <Badge $kind="solid">9</Badge>
            </ButtonSlot>
          </Button>
          <Button $ink={60} $hoverInk={false}>
            <ButtonSlot><IconShare aria-hidden /></ButtonSlot>
            <ButtonLabel>Stay dim</ButtonLabel>
          </Button>
        `}
      >
        <Button $ink={60}>
          <ButtonSlot>
            <IconShare aria-hidden />
          </ButtonSlot>
          <ButtonLabel>Share</ButtonLabel>
          <ButtonSlot $kind="box">
            <Badge $kind="solid">9</Badge>
          </ButtonSlot>
        </Button>
        <Button $ink={60} $hoverInk={false}>
          <ButtonSlot>
            <IconShare aria-hidden />
          </ButtonSlot>
          <ButtonLabel>Stay dim</ButtonLabel>
        </Button>
      </Example>

      {/* https://github.com/ariakit/ariakit/issues/8182 */}
      <Example
        title="Disabled painted slots"
        description="In a disabled button, colored surfaces and images fade like the surface of the button, and neutral fills stay."
        code={`
          <Button disabled $lightnessOffset>
            <ButtonLabel>Plan</ButtonLabel>
            <Badge $layer="brand">
              <BadgeSlot $kind="box"><Avatar>A</Avatar></BadgeSlot>
              <BadgeSlot><IconSparkles aria-hidden /></BadgeSlot>
              <BadgeLabel>New</BadgeLabel>
            </Badge>
          </Button>
          <Button disabled $lightnessOffset>
            <ButtonSlot $size="xl" $layer="brand" $mix={20}>
              <IconShare aria-hidden />
            </ButtonSlot>
            <ButtonLabel>Share</ButtonLabel>
          </Button>
          <Button disabled $lightnessOffset>
            <ButtonSlot $kind="thumbnail"><img alt="" src={picture} /></ButtonSlot>
            <ButtonSlot $kind="box"><Avatar><AvatarImage src={picture} /></Avatar></ButtonSlot>
            <ButtonLabel>Photo</ButtonLabel>
          </Button>
        `}
      >
        <Button disabled $lightnessOffset>
          <ButtonLabel>Plan</ButtonLabel>
          <Badge $layer="brand">
            <BadgeSlot $kind="box">
              <Avatar>A</Avatar>
            </BadgeSlot>
            <BadgeSlot>
              <IconSparkles aria-hidden />
            </BadgeSlot>
            <BadgeLabel>New</BadgeLabel>
          </Badge>
        </Button>
        <Button disabled $lightnessOffset>
          <ButtonSlot $size="xl" $layer="brand" $mix={20}>
            <IconShare aria-hidden />
          </ButtonSlot>
          <ButtonLabel>Share</ButtonLabel>
        </Button>
        <Button disabled $lightnessOffset>
          <ButtonSlot $kind="thumbnail">
            <img alt="" src={avatarImage} />
          </ButtonSlot>
          <ButtonSlot $kind="box">
            <Avatar>
              <AvatarImage src={avatarImage} />
            </Avatar>
          </ButtonSlot>
          <ButtonLabel>Photo</ButtonLabel>
        </Button>
      </Example>

      <Example
        title="Badges in box slots"
        description="A badge fills a box slot, so it grows with the button and sits as far from the side as from the top, before or after the label."
        code={`
          <Button $size="md">
            <ButtonLabel>Inbox</ButtonLabel>
            <ButtonSlot $kind="box">
              <Badge $kind="solid" $round>3</Badge>
            </ButtonSlot>
          </Button>
          <Button $size="md">
            <ButtonSlot $kind="box">
              <Badge $layer="success">Save 20%</Badge>
            </ButtonSlot>
            <ButtonLabel>Upgrade</ButtonLabel>
          </Button>
        `}
      >
        <div className="flex flex-col items-start gap-2">
          {(["xs", "sm", "md", "lg", "xl"] as const).map((size) => (
            <div key={size} className="flex flex-wrap items-center gap-2">
              <Button $size={size}>
                <ButtonLabel>Inbox</ButtonLabel>
                <ButtonSlot $kind="box">
                  <Badge $kind="solid" $round>
                    3
                  </Badge>
                </ButtonSlot>
              </Button>
              <Button $size={size}>
                <ButtonSlot $kind="box">
                  <Badge $layer="success">Save 20%</Badge>
                </ButtonSlot>
                <ButtonLabel>Upgrade</ButtonLabel>
              </Button>
            </div>
          ))}
        </div>
      </Example>

      <Example
        title="Disabled badges in box slots"
        description="A solid and a tint badge fade with the disabled button."
        code={`
          <Button disabled>
            <ButtonLabel>Inbox</ButtonLabel>
            <ButtonSlot $kind="box">
              <Badge $kind="solid" $round>3</Badge>
            </ButtonSlot>
          </Button>
          <Button disabled>
            <ButtonLabel>Upgrade</ButtonLabel>
            <ButtonSlot $kind="box">
              <Badge $layer="success">Save 20%</Badge>
            </ButtonSlot>
          </Button>
        `}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Button disabled>
            <ButtonLabel>Inbox</ButtonLabel>
            <ButtonSlot $kind="box">
              <Badge $kind="solid" $round>
                3
              </Badge>
            </ButtonSlot>
          </Button>
          <Button disabled>
            <ButtonLabel>Upgrade</ButtonLabel>
            <ButtonSlot $kind="box">
              <Badge $layer="success">Save 20%</Badge>
            </ButtonSlot>
          </Button>
        </div>
      </Example>

      <Example
        title="Leading badge beside a plain button"
        description="The text of both buttons sits on one line, and the buttons have the same height."
        code={`
          <Button>
            <ButtonSlot $kind="box">
              <Badge $kind="solid">New</Badge>
            </ButtonSlot>
            <ButtonLabel>Inbox</ButtonLabel>
          </Button>
          <Button>Archive</Button>
        `}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Button>
            <ButtonSlot $kind="box">
              <Badge $kind="solid">New</Badge>
            </ButtonSlot>
            <ButtonLabel>Inbox</ButtonLabel>
          </Button>
          <Button>Archive</Button>
        </div>
      </Example>

      <Example
        title="Custom cursor"
        description="A plain cursor utility replaces the pointer."
        code={`
          <Button className="cursor-default">Keep the arrow</Button>
        `}
      >
        <Button className="cursor-default">Keep the arrow</Button>
      </Example>

      <Example
        title="Pressed toggles"
        description="Toggle buttons with aria-pressed and a pressed surface from $selectedInvert or $selectedLayer. A description inside follows the pressed surface, a badge keeps its fill, a disabled toggle fades the surface, and a filled toggle inverts its fill."
        code={`
          <Button aria-pressed $selectedInvert>
            <ButtonContent>
              <ButtonLabel>Inbox</ButtonLabel>
              <ButtonDescription>Unread first</ButtonDescription>
            </ButtonContent>
            <ButtonSlot $kind="box">
              <Badge $kind="solid" $round>3</Badge>
            </ButtonSlot>
          </Button>
          <Button aria-pressed $selectedLayer="brand">Brand</Button>
          <Button aria-pressed disabled $selectedInvert>Disabled</Button>
          <Button aria-pressed $lightnessPush $selectedInvert>Filled</Button>
        `}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Button aria-pressed $selectedInvert>
            <ButtonContent>
              <ButtonLabel>Inbox</ButtonLabel>
              <ButtonDescription>Unread first</ButtonDescription>
            </ButtonContent>
            <ButtonSlot $kind="box">
              <Badge $kind="solid" $round>
                3
              </Badge>
            </ButtonSlot>
          </Button>
          <Button aria-pressed $selectedLayer="brand">
            Brand
          </Button>
          <Button aria-pressed disabled $selectedInvert>
            Disabled
          </Button>
          <Button aria-pressed $lightnessPush $selectedInvert>
            Filled
          </Button>
        </div>
      </Example>

      <Example
        title="Larger padding"
        description="Beyond the default padding, the gaps in the row grow by half as much as the padding, so the icon and the count stay with the label. In the last button, only the padding above and below is larger, and the lines keep their small gap."
        code={`
          <Button $border $p={4}>
            <ButtonSlot><IconFileText aria-hidden /></ButtonSlot>
            <ButtonLabel>Drafts</ButtonLabel>
            <ButtonSlot $kind="text">12</ButtonSlot>
          </Button>
        `}
      >
        <div className="grid justify-items-start gap-2">
          {[2, 4, 6].map((padding) => (
            <Button key={padding} $border $p={padding}>
              <ButtonSlot>
                <IconFileText aria-hidden />
              </ButtonSlot>
              <ButtonLabel>Drafts</ButtonLabel>
              <ButtonSlot $kind="text">12</ButtonSlot>
            </Button>
          ))}
          <Button $border $p={4} $px="0.25rem" $gapY="auto">
            <ButtonContent>
              <ButtonLabel>Drafts</ButtonLabel>
              <ButtonDescription>Not sent yet</ButtonDescription>
            </ButtonContent>
            <ButtonSlot $kind="text">12</ButtonSlot>
          </Button>
        </div>
      </Example>

      <Example
        title="Stacked labels"
        description="The longer text sets the width of each label. Around the shorter text, the spaces grow in proportion until the gap is as wide as the icon. From there, the text moves toward the middle."
        code={`
          <Button $border>
            <ButtonSlot><IconFileText aria-hidden /></ButtonSlot>
            <ButtonLabel $stack>
              <span data-show={!copied}>Copy address</span>
              <span data-show={copied}>Copied</span>
            </ButtonLabel>
          </Button>
        `}
      >
        <StackedLabels />
      </Example>

      {/*
        This box stays last. It's taller than the other boxes in its row and has
        a fractional height, so earlier in the grid it would move the boxes in
        later rows off whole pixels and change their page captures.
       */}
      <Example
        title="Relative size with a description"
        description="A smaller number takes two pixels of line height off for each pixel of font size, and the description inside keeps the line-height ratio of the button."
        code={`
          <div className="text-lg">
            <Button $lightnessOffset $rounded="xl" $p={3} $size={0.875}>
              <ButtonContent>
                <ButtonLabel>Publish</ButtonLabel>
                <ButtonDescription $truncate={false}>
                  Share the draft with your team and ask for a review before it goes live.
                </ButtonDescription>
              </ButtonContent>
            </Button>
          </div>
        `}
      >
        <div className="text-lg">
          <Button
            $lightnessOffset
            $rounded="xl"
            $p={3}
            $size={0.875}
            className="max-w-72 justify-start text-start"
          >
            <ButtonContent>
              <ButtonLabel>Publish</ButtonLabel>
              <ButtonDescription $truncate={false}>
                Share the draft with your team and ask for a review before it
                goes live.
              </ButtonDescription>
            </ButtonContent>
          </Button>
        </div>
      </Example>
    </ExampleGrid>
  );
}
