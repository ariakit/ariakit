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
import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSeparator,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Glider } from "@ariakit/ui/components/glider.ariakit.react";
import { Nav, NavLink } from "@ariakit/ui/components/nav.ariakit.react";
import {
  RadioCard,
  RadioCardLabel,
  RadioCardSlot,
  RadioGroup,
} from "@ariakit/ui/components/radio.ariakit.react";
import type {
  RadioCardProps,
  RadioGroupProps,
} from "@ariakit/ui/components/radio.ariakit.react";
import {
  Tab,
  TabLabel,
  TabList,
  TabPanel,
  TabProvider,
  TabSlot,
} from "@ariakit/ui/components/tabs.ariakit.react";
import { Tooltip } from "@ariakit/ui/components/tooltip.ariakit.react";
import { IconColumns3, IconLayoutGrid, IconList } from "@tabler/icons-react";
import { Fragment, useState } from "react";
import {
  Example,
  ExampleGrid,
} from "#app/components/ariakit-ui-example.react.tsx";

const views = [
  { label: "List", Icon: IconList },
  { label: "Grid", Icon: IconLayoutGrid },
  { label: "Board", Icon: IconColumns3 },
];

interface SegmentsProps extends Omit<RadioGroupProps, "label"> {
  name: string;
  item?: Omit<RadioCardProps, "value">;
  content?: "text" | "icons" | "both";
  separators?: boolean;
  disabledLabel?: string;
  glider?: boolean;
}

function Segments({
  name,
  item,
  content = "text",
  separators,
  disabledLabel,
  glider,
  ...props
}: SegmentsProps) {
  return (
    <RadioGroup
      aria-label={name}
      defaultValue="List"
      $kind="segmented"
      {...props}
    >
      {views.map(({ label, Icon }, index) => {
        const segment = (
          <RadioCard
            value={label}
            aria-label={content === "icons" ? label : undefined}
            disabled={label === disabledLabel}
            $kind="segmented"
            {...item}
          >
            {content !== "text" && (
              <RadioCardSlot>
                <Icon aria-hidden />
              </RadioCardSlot>
            )}
            {content !== "icons" && <RadioCardLabel>{label}</RadioCardLabel>}
          </RadioCard>
        );
        return (
          <Fragment key={label}>
            {separators && index > 0 && <ButtonSeparator aria-hidden />}
            {content === "icons" ? (
              <Tooltip text={label}>{segment}</Tooltip>
            ) : (
              segment
            )}
          </Fragment>
        );
      })}
      {glider && <Glider />}
    </RadioGroup>
  );
}

const periods = ["Day", "Week", "Month", "Quarter", "Year"];

const outlined = {
  $layer: "transparent",
  $border: true,
  $edgeWeight: "normal",
} satisfies RadioGroupProps;

const joinedGroup = {
  $layer: "transparent",
  $gap: 0,
} satisfies RadioGroupProps;

const joinedCell = {
  $layer: "brand",
  $mix: 20,
  $edgeWeight: "normal",
  $borderType: "border",
} satisfies Omit<RadioCardProps, "value">;

// The root of a row paints its surface and holds its buttons, so it hides with
// the element that scrolls.
function HiddenRows() {
  const [hidden, setHidden] = useState(false);
  return (
    <div className="grid justify-items-start gap-3">
      <Button aria-pressed={hidden} onClick={() => setHidden(!hidden)}>
        Hide the rows
      </Button>
      <Segments name="Hidden view" hidden={hidden} />
      <TabProvider defaultSelectedId="hidden-day">
        <TabList
          aria-label="Hidden period"
          $kind="segmented"
          tabs={{ "hidden-day": "Day", "hidden-week": "Week" }}
          hidden={hidden}
        />
      </TabProvider>
      <TabProvider defaultSelectedId="hidden-code">
        <TabList
          aria-label="Hidden sections"
          tabs={{ "hidden-code": "Code", "hidden-preview": "Preview" }}
          hidden={hidden}
        />
      </TabProvider>
      <ButtonGroup aria-label="Hidden pages" $kind="segmented" hidden={hidden}>
        <Button
          $kind="segmented"
          render={<a href="#hidden-first" aria-current="page" />}
        >
          <ButtonLabel text="First" />
        </Button>
        <Button $kind="segmented" render={<a href="#hidden-second" />}>
          <ButtonLabel text="Second" />
        </Button>
      </ButtonGroup>
      <Nav
        aria-label="Hidden range"
        $kind="segmented"
        $layout="horizontal"
        hidden={hidden}
      >
        <NavLink
          $kind="segmented"
          href="#hidden-day"
          aria-current="page"
          text="Day"
        />
        <NavLink $kind="segmented" href="#hidden-week" text="Week" />
      </Nav>
    </div>
  );
}

export default function SegmentedControlExamples() {
  return (
    <ExampleGrid>
      <Example
        title="Default"
        description="The group has the height of a button, and its segments have the corners of one. The selected segment lightens the surface of the group and casts a small shadow."
        code={`
          <RadioGroup aria-label="Default" $kind="segmented">
            <RadioCard value="list" $kind="segmented">
              <RadioCardLabel>List</RadioCardLabel>
            </RadioCard>
          </RadioGroup>
        `}
      >
        <Segments name="Default" />
      </Example>

      <Example
        title="No surface"
        description="The segments look like a row of buttons, and the selected one is filled."
        code={`<RadioGroup $kind="segmented" $layer="transparent" />`}
      >
        <div className="grid gap-4">
          <Segments name="No surface" $layer="transparent" />
          <Segments name="Automatic gap" $layer="transparent" $gap="auto" />
        </div>
      </Example>

      <Example
        title="Colors without a surface"
        description="The focus ring keeps a gap to a selected segment with a color."
        code={`
          <RadioGroup $kind="segmented" $layer="transparent">
            <RadioCard value="list" $kind="segmented" $layer="brand">
              <RadioCardLabel>List</RadioCardLabel>
            </RadioCard>
          </RadioGroup>
        `}
      >
        <div className="grid gap-4">
          <Segments
            name="Brand without a surface"
            $layer="transparent"
            item={{ $layer: "brand" }}
          />
          <Segments
            name="Inverted without a surface"
            $layer="transparent"
            item={{ $invert: true }}
          />
          <Segments
            name="Gliding without a surface"
            $layer="transparent"
            item={{ $invert: true }}
            glider
          />
        </div>
      </Example>

      <Example
        title="Shared frame"
        description="A frame around the group and the buttons beside it gives them the same corners."
        code={`
          <Frame $rounded="lg" $innerRounded $p={1} $border>
            <RadioGroup $kind="segmented" />
            <Button $lightnessPush>Export</Button>
          </Frame>
        `}
      >
        <Frame
          $rounded="lg"
          $innerRounded
          // Otherwise, the frame would follow the corners of the example card.
          $forceRounded
          $p={1}
          $border
          className="flex items-center gap-1"
        >
          <Segments name="Shared frame" />
          <Button $lightnessPush>Export</Button>
        </Frame>
      </Example>

      <Example
        title="Separators"
        description="Lines hide on both sides of the selected, hovered, or focused segment."
        code={`<ButtonSeparator aria-hidden />`}
      >
        <Segments name="Separators" separators defaultValue="Grid" />
      </Example>

      <Example
        title="Outlined"
        description="The group has an edge instead of a surface."
        code={`<RadioGroup $kind="segmented" $layer="transparent" $border $edgeWeight="normal" />`}
      >
        <Segments name="Outlined" {...outlined} />
      </Example>

      <Example
        title="Brand"
        description="A round group with a brand thumb."
        code={`<RadioCard value="list" $kind="segmented" $layer="brand" />`}
      >
        <Segments name="Brand" $rounded="full" item={{ $layer: "brand" }} />
      </Example>

      <Example
        title="Inverted"
        description="Only the selected segment inverts."
        code={`<RadioCard value="list" $kind="segmented" $invert />`}
      >
        <Segments name="Inverted" item={{ $invert: true }} />
      </Example>

      <Example
        title="Joined cells"
        description="Cells share lines and keep them while disabled."
        code={`<RadioGroup $kind="segmented" $layer="transparent" $gap={0} />`}
      >
        <Segments
          name="Joined cells"
          {...joinedGroup}
          item={joinedCell}
          disabledLabel="Board"
        />
      </Example>

      <Example
        title="Icons with labels"
        description="Slots keep their alignment in a segment."
        code={`<RadioCardSlot><IconList aria-hidden /></RadioCardSlot>`}
      >
        <Segments name="Icons with labels" content="both" />
      </Example>

      <Example
        title="Icon only"
        description="A tooltip anchors to the input that fills the segment."
        code={`<Tooltip text="List"><RadioCard aria-label="List" value="list" $kind="segmented" /></Tooltip>`}
      >
        <Segments name="Icon only" content="icons" />
      </Example>

      <Example
        title="Stretched"
        description="Segments share the width. A disabled segment has no edge."
        code={`<RadioGroup $kind="segmented" $layout="stretch" />`}
        stretch
      >
        <Segments name="Stretched" $layout="stretch" disabledLabel="Board" />
      </Example>

      <Example
        title="Stretched with explicit padding"
        description="A named side padding replaces the default of a stretched group."
        code={`
          <RadioGroup $kind="segmented" $layout="stretch">
            <RadioCard $kind="segmented" $px="sm" />
          </RadioGroup>
        `}
        stretch
      >
        <Segments
          name="Explicit padding"
          content="both"
          $layout="stretch"
          item={{ $px: "sm" }}
        />
      </Example>

      <Example
        title="Stretched with a badge"
        description="A badge in a slot keeps its side padding, which doesn't follow the default of a stretched group."
        code={`
          <RadioGroup $kind="segmented" $layout="stretch">
            <RadioCard $kind="segmented">
              <RadioCardLabel>Yearly</RadioCardLabel>
              <RadioCardSlot $kind="box">
                <Badge $rounded="md" />
              </RadioCardSlot>
            </RadioCard>
          </RadioGroup>
        `}
        stretch
      >
        <RadioGroup
          aria-label="Badge in a slot"
          defaultValue="Yearly"
          $kind="segmented"
          $layout="stretch"
        >
          <RadioCard value="Monthly" $kind="segmented">
            <RadioCardLabel>Monthly</RadioCardLabel>
          </RadioCard>
          <RadioCard value="Yearly" $kind="segmented">
            <RadioCardLabel>Yearly</RadioCardLabel>
            <RadioCardSlot $kind="box">
              <Badge $layer="success" $rounded="md">
                -20%
              </Badge>
            </RadioCardSlot>
          </RadioCard>
        </RadioGroup>
      </Example>

      <Example
        title="Disabled selection"
        description="A checked and disabled segment keeps its thumb."
        code={`<RadioCard value="list" disabled $kind="segmented" />`}
      >
        <Segments name="Disabled selection" disabledLabel="List" />
      </Example>

      <Example
        title="Disabled checked cell"
        description="A checked and disabled cell keeps the disabled ink, also on the second edge pixel that marks it in high contrast."
        code={`<RadioCard value="list" disabled $kind="segmented" $edgeWeight="normal" />`}
      >
        <Segments
          name="Disabled checked cell"
          {...joinedGroup}
          item={joinedCell}
          disabledLabel="List"
        />
      </Example>

      <Example
        title="Visible label"
        description="The label goes above the surface of the group."
        code={`<RadioGroup label="View" $kind="segmented" />`}
      >
        <RadioGroup label="View" defaultValue="List" $kind="segmented">
          {views.map(({ label }) => (
            <RadioCard key={label} value={label} $kind="segmented">
              <RadioCardLabel>{label}</RadioCardLabel>
            </RadioCard>
          ))}
        </RadioGroup>
      </Example>

      <Example
        title="Dark surface"
        description="The group follows the surface around it."
        code={`<Frame $layer="#14161b"><RadioGroup $kind="segmented" /></Frame>`}
      >
        <Frame $layer="#14161b" $rounded="xl" $p={4}>
          <Segments name="Dark surface" />
        </Frame>
      </Example>

      <Example
        title="Narrow"
        description="A group wider than its container scrolls to the segment that takes keyboard focus. With a fine pointer, buttons beside the segments scroll it."
        code={`<div className="w-32"><RadioGroup $kind="segmented" /></div>`}
      >
        <div className="w-32">
          <Segments name="Narrow" />
        </div>
      </Example>

      <Example
        title="Narrow without a surface"
        description="A group without a surface scrolls too, and its focus ring stays inside the segments."
        code={`<div className="w-32"><RadioGroup $kind="segmented" $layer="transparent" /></div>`}
      >
        <div className="w-32">
          <Segments name="Narrow without a surface" $layer="transparent" />
        </div>
      </Example>

      <Example
        title="Narrow tabs"
        description="A segmented tab list scrolls like a tab strip, with Previous tabs and Next tabs buttons outside the tab list."
        code={`<div className="w-64"><TabList $kind="segmented" tabs={tabs} /></div>`}
      >
        <div className="w-64">
          <TabProvider defaultSelectedId="narrow-day">
            <TabList
              aria-label="Narrow period"
              $kind="segmented"
              tabs={Object.fromEntries(
                periods.map((period) => [
                  `narrow-${period.toLowerCase()}`,
                  period,
                ]),
              )}
            />
          </TabProvider>
        </div>
      </Example>

      <Example
        title="Narrow buttons"
        description="A segmented button group scrolls the same way, with its buttons outside the element with the group role."
        code={`<div className="w-36"><ButtonGroup $kind="segmented" /></div>`}
      >
        <div className="w-36">
          <ButtonGroup aria-label="Narrow pages" $kind="segmented" $size="sm">
            {periods.map((period, index) => (
              <Button
                key={period}
                $kind="segmented"
                render={
                  <a
                    href={`#narrow-${period.toLowerCase()}`}
                    aria-current={index ? undefined : "page"}
                  />
                }
              >
                <ButtonLabel text={period} />
              </Button>
            ))}
          </ButtonGroup>
        </div>
      </Example>

      <Example
        title="Medium segments"
        description="A weight class on the segments replaces the normal weight of idle segments. A weight above the button weight goes on the labels instead."
        code={`<RadioCard value="list" $kind="segmented" className="font-medium" />`}
      >
        <Segments name="Medium" item={{ className: "font-medium" }} />
      </Example>

      <Example
        title="Tabs"
        description="Tabs take the kind of the list from the tabs prop or their own."
        code={`<TabList tabs={tabs} $kind="segmented" />`}
        stretch
      >
        <TabProvider defaultSelectedId="overview">
          <TabList aria-label="Project" $kind="segmented">
            <Tab id="overview" $kind="segmented">
              Overview
            </Tab>
            <Tab id="activity" $kind="segmented">
              Activity
            </Tab>
          </TabList>
          <TabPanel tabId="overview">Project details</TabPanel>
          <TabPanel tabId="activity">Recent changes</TabPanel>
        </TabProvider>
      </Example>

      <Example
        title="Stretched tabs"
        description="A segmented tab list fills the row."
        code={`<TabList $kind="segmented" $layout="stretch" />`}
        stretch
      >
        <TabProvider defaultSelectedId="code">
          <TabList
            aria-label="Source"
            tabs={{ code: "Code", preview: "Preview" }}
            $kind="segmented"
            $layout="stretch"
          />
        </TabProvider>
      </Example>

      <Example
        title="Stretched tabs with icons"
        description="A row with an icon and a label moves toward the icon, like the segments of a stretched group."
        code={`
          <TabList $kind="segmented" $layout="stretch">
            <Tab $kind="segmented">
              <TabSlot><Icon /></TabSlot>
              <TabLabel>Label</TabLabel>
            </Tab>
          </TabList>
        `}
        stretch
      >
        <TabProvider defaultSelectedId="list-view">
          <TabList aria-label="View" $kind="segmented" $layout="stretch">
            {views.map(({ label, Icon }) => (
              <Tab
                key={label}
                id={`${label.toLowerCase()}-view`}
                $kind="segmented"
              >
                <TabSlot>
                  <Icon aria-hidden />
                </TabSlot>
                <TabLabel>{label}</TabLabel>
              </Tab>
            ))}
          </TabList>
        </TabProvider>
      </Example>

      <Example
        title="Outlined tabs"
        description="A segmented tab list has an edge instead of a surface."
        code={`<TabList $kind="segmented" $layer="transparent" $border $edgeWeight="normal" />`}
      >
        <TabProvider defaultSelectedId="day">
          <TabList
            aria-label="Period"
            tabs={{ day: "Day", week: "Week" }}
            $kind="segmented"
            $layer="transparent"
            $border
            $edgeWeight="normal"
          />
        </TabProvider>
      </Example>

      <Example
        title="Tabs without a surface"
        description="Tabs that look like a row of buttons, with the selected one filled."
        code={`<TabList $kind="segmented" $layer="transparent" />`}
      >
        <TabProvider defaultSelectedId="plain-day">
          <TabList
            aria-label="Plain period"
            tabs={{ "plain-day": "Day", "plain-week": "Week" }}
            $kind="segmented"
            $layer="transparent"
          />
        </TabProvider>
      </Example>

      <Example
        title="Navigation"
        description="Links in a landmark, with the current one as the thumb."
        code={`<Nav $kind="segmented" $layout="horizontal"><NavLink $kind="segmented" text="Day" /></Nav>`}
      >
        <Nav aria-label="Range" $kind="segmented" $layout="horizontal">
          <NavLink
            $kind="segmented"
            href="#day"
            aria-current="page"
            text="Day"
          />
          <NavLink $kind="segmented" href="#week" text="Week" />
        </Nav>
      </Example>

      <Example
        title="Bordered navigation"
        description="A segmented navigation stays inside a border, so the shadow of its current segment doesn't paint over the border."
        code={`<Nav $kind="segmented" $layout="horizontal" $border $borderType="border"><NavLink $kind="segmented" text="Day" /></Nav>`}
      >
        <Nav
          aria-label="Bordered range"
          $kind="segmented"
          $layout="horizontal"
          $layer="transparent"
          $border
          $borderType="border"
        >
          <NavLink
            $kind="segmented"
            href="#bordered-day"
            aria-current="page"
            text="Day"
          />
          <NavLink $kind="segmented" href="#bordered-week" text="Week" />
        </Nav>
      </Example>

      <Example
        title="Navigation without a surface"
        description="Links in a row, with the current one filled like a button."
        code={`<Nav $kind="segmented" $layout="horizontal" $layer="transparent" />`}
      >
        <Nav
          aria-label="Plain range"
          $kind="segmented"
          $layout="horizontal"
          $layer="transparent"
        >
          <NavLink
            $kind="segmented"
            href="#plain-day"
            aria-current="page"
            text="Day"
          />
          <NavLink $kind="segmented" href="#plain-week" text="Week" />
        </Nav>
      </Example>

      <Example
        title="Narrow navigation"
        description="A segmented navigation scrolls with its buttons outside the landmark, and the root keeps its surface whole under the fades."
        code={`<div className="w-40"><Nav $kind="segmented" $layout="horizontal" /></div>`}
      >
        <div className="w-40">
          <Nav aria-label="Narrow range" $kind="segmented" $layout="horizontal">
            {periods.map((period, index) => (
              <NavLink
                key={period}
                $kind="segmented"
                href={`#range-${period.toLowerCase()}`}
                aria-current={index ? undefined : "page"}
                text={period}
              />
            ))}
          </Nav>
        </div>
      </Example>

      <Example
        title="Numeric size"
        description="A numeric $size scales the text of the group, and the segments keep the line height of that text."
        code={`<RadioGroup $kind="segmented" $size={0.875} />`}
      >
        <Segments name="Numeric size" $size={0.875} />
      </Example>

      <Example
        title="Hidden"
        description="The hidden prop hides the whole row, with its surface and its buttons. A tab strip hides the same way."
        code={`<RadioGroup $kind="segmented" hidden />`}
      >
        <HiddenRows />
      </Example>

      <Example
        title="Buttons"
        description="Plain buttons take the kind too, such as links without a landmark."
        code={`<ButtonGroup $kind="segmented"><Button $kind="segmented" render={<a />}><ButtonLabel text="First" /></Button></ButtonGroup>`}
      >
        <ButtonGroup aria-label="Pages" $kind="segmented">
          <Button
            $kind="segmented"
            render={<a href="#first" aria-current="page" />}
          >
            <ButtonLabel text="First" />
          </Button>
          <Button $kind="segmented" render={<a href="#second" />}>
            <ButtonLabel text="Second" />
          </Button>
        </ButtonGroup>
      </Example>
    </ExampleGrid>
  );
}
