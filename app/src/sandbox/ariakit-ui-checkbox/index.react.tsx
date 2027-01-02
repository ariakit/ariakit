/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  Avatar,
  AvatarImage,
} from "@ariakit/ui/components/avatar.ariakit.react";
import {
  Badge,
  BadgeLabel,
  BadgeSlot,
} from "@ariakit/ui/components/badge.ariakit.react";
import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import {
  Checkbox,
  CheckboxCard,
  CheckboxCardCheck,
  CheckboxCardContent,
  CheckboxCardDescription,
  CheckboxCardGrid,
  CheckboxCardLabel,
  CheckboxCardLabelRow,
  CheckboxCardSlot,
  CheckboxDescription,
  CheckboxField,
  CheckboxGroup,
  CheckboxLabel,
  CheckboxList,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import type { CheckboxCardCheckProps } from "@ariakit/ui/components/checkbox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import { checkboxCardCheck } from "@ariakit/ui/styles/checkbox";
import * as icons from "@tabler/icons-react";
import { IconChartBar, IconSparkles, IconTrash } from "@tabler/icons-react";
import { cv } from "clava";
import type { AriaRole } from "react";
import { useId, useState } from "react";
import {
  Example,
  ExampleGrid,
} from "#app/components/ariakit-ui-example.react.tsx";

// A card check of a design system that floats on every card and keeps the empty
// box, so each unchecked card shows where to click, as in a photo picker.
const cornerCheck = cv({
  extend: [checkboxCardCheck],
  defaultVariants: { $floating: true, $off: "box" },
});

interface Feature {
  value: string;
  label: string;
  description: string;
  icon: icons.TablerIcon;
}

const features: Feature[] = [
  {
    value: "analytics",
    label: "Analytics",
    description: "Usage and retention",
    icon: icons.IconChartBar,
  },
  {
    value: "alerts",
    label: "Alerts",
    description: "Email and push",
    icon: icons.IconBell,
  },
  {
    value: "exports",
    label: "Exports",
    description: "CSV and JSON",
    icon: icons.IconDownload,
  },
  {
    value: "api",
    label: "API access",
    description: "Keys and webhooks",
    icon: icons.IconCode,
  },
];

const notifications = [
  { value: "email", label: "Email", description: "A daily summary" },
  { value: "push", label: "Push", description: "Mentions and replies" },
  { value: "sms", label: "SMS", description: "Security alerts only" },
];

const taskRows = [
  { label: "Open task", $strike: true },
  { label: "Done task", $strike: true, defaultChecked: true },
  {
    label: "Done with details",
    description: "All twelve of them",
    $strike: true,
    defaultChecked: true,
  },
  { label: "Checked, no line", defaultChecked: true },
  { label: "Disabled task", $strike: true, disabled: true },
  {
    label: "Disabled done task",
    $strike: true,
    defaultChecked: true,
    disabled: true,
  },
];

// A drawn portrait instead of a network image, so the screenshots do not depend
// on a remote service.
const avatarSource = `data:image/svg+xml,${encodeURIComponent(
  [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">',
    '<rect width="48" height="48" fill="#f3c5a8"/>',
    '<path d="M8 48c1-10 8-15 16-15s15 5 16 15z" fill="#3b6f8f"/>',
    '<circle cx="24" cy="21" r="9" fill="#8a5a44"/>',
    '<path d="M14 21c0-8 5-12 10-12s11 4 11 12c-3-4-7-6-11-6s-7 2-10 6z" fill="#2d2420"/>',
    "</svg>",
  ].join(""),
)}`;

function toggleValue(values: string[], value: string, checked: boolean) {
  if (checked) return [...values, value];
  return values.filter((item) => item !== value);
}

/**
 * The tri-state pattern: the parent reflects its children and references them
 * with aria-controls, and the children sit in a labeled group.
 */
function SelectAll() {
  const id = useId();
  const [selected, setSelected] = useState(["alerts"]);
  const all = selected.length === features.length;
  const some = selected.length > 0 && !all;
  const getChildId = (feature: Feature) => `${id}-${feature.value}`;
  return (
    <div className="grid gap-2">
      <CheckboxField
        checked={all ? true : some ? "mixed" : false}
        aria-controls={features.map(getChildId).join(" ")}
        onChange={() => {
          setSelected(all ? [] : features.map((feature) => feature.value));
        }}
      >
        <CheckboxLabel>All features</CheckboxLabel>
      </CheckboxField>
      {/* The children start where the text of All features starts: after the
          box and the gap of a field without padding. */}
      <div
        role="group"
        aria-label="Features"
        className="grid gap-2 ps-[1.4375em]"
      >
        {features.map((feature) => (
          <CheckboxField
            key={feature.value}
            id={getChildId(feature)}
            checked={selected.includes(feature.value)}
            onChange={(event) => {
              const { checked } = event.target;
              setSelected((values) =>
                toggleValue(values, feature.value, checked),
              );
            }}
          >
            <CheckboxLabel>{feature.label}</CheckboxLabel>
          </CheckboxField>
        ))}
      </div>
    </div>
  );
}

/**
 * App ids on the description and on a hint outside the field, such as a note
 * about a setting, that the checkbox reads after its own description.
 */
function FieldWithAppIds() {
  const descriptionId = useId();
  const hintId = useId();
  return (
    <div className="grid gap-1">
      <CheckboxField aria-describedby={hintId}>
        <CheckboxLabel>Usage reports</CheckboxLabel>
        <CheckboxDescription id={descriptionId}>
          Anonymous crash and usage data
        </CheckboxDescription>
      </CheckboxField>
      <Text id={hintId} render={<p />} $size="sm" $ink={70}>
        You can change this later in settings
      </Text>
    </div>
  );
}

function CountedCardGrid() {
  const [selected, setSelected] = useState(["analytics"]);
  return (
    <div className="grid w-full gap-3">
      <CheckboxGroup aria-label="Features">
        <CheckboxCardGrid $minItemSize="11rem">
          {features.map((feature) => (
            <CheckboxCard
              key={feature.value}
              value={feature.value}
              checked={selected.includes(feature.value)}
              onChange={(event) => {
                const { checked } = event.target;
                setSelected((values) =>
                  toggleValue(values, feature.value, checked),
                );
              }}
            >
              <CheckboxCardSlot>
                <feature.icon aria-hidden />
              </CheckboxCardSlot>
              <CheckboxCardLabel>{feature.label}</CheckboxCardLabel>
              <CheckboxCardCheck />
            </CheckboxCard>
          ))}
        </CheckboxCardGrid>
      </CheckboxGroup>
      <Text render={<p />} $size="sm" $ink={70}>
        {selected.length} of {features.length} selected
      </Text>
    </div>
  );
}

interface OptionalRoleProps {
  role?: AriaRole;
}

interface OptionalSwitchCardProps extends OptionalRoleProps {
  mark?: CheckboxCardCheckProps["$mark"];
}

// Passes its optional role on as is, so the input gets a role prop that is
// present but undefined.
function OptionalRoleSwitchField({ role }: OptionalRoleProps) {
  return (
    <CheckboxField role={role} $mark="switch">
      <CheckboxLabel>Optional role</CheckboxLabel>
    </CheckboxField>
  );
}

// Also passes its optional mark on to the check, which then keeps the mark of
// the card.
function OptionalPropsSwitchCard({ role, mark }: OptionalSwitchCardProps) {
  return (
    <CheckboxCard role={role} $mark="switch">
      <CheckboxCardLabel>Optional props</CheckboxCardLabel>
      <CheckboxCardCheck $mark={mark} />
    </CheckboxCard>
  );
}

interface SwitchRowProps {
  label: string;
  size?: "xl";
}

/**
 * A switch outside a checkbox field, at the end of a row whose label takes the
 * free space with its own margin.
 */
function SwitchRow({ label, size }: SwitchRowProps) {
  const id = useId();
  return (
    <div className="flex w-60 max-w-full items-center">
      <label htmlFor={id} className="me-auto">
        {label}
      </label>
      <Checkbox id={id} $mark="switch" $size={size} defaultChecked />
    </div>
  );
}

export default function CheckboxExamples() {
  return (
    <ExampleGrid>
      <Example
        title="Default"
        description="The bare input draws its own box without a row, for table cells and custom labels."
        code={`
          <Checkbox defaultChecked />
        `}
      >
        <Checkbox aria-label="Select row" defaultChecked />
      </Example>

      <Example
        title="Checkbox field"
        description="A label row that pairs the box with its label. The whole row toggles the box, and hovering it lights the box."
        code={`
          <CheckboxField>
            <CheckboxLabel>Remember me</CheckboxLabel>
          </CheckboxField>
        `}
      >
        <CheckboxField>
          <CheckboxLabel>Remember me</CheckboxLabel>
        </CheckboxField>
      </Example>

      <Example
        title="Field with description"
        description="The box lines up with the first line, and the description sits under the label."
        code={`
          <CheckboxField defaultChecked>
            <CheckboxLabel>Product updates</CheckboxLabel>
            <CheckboxDescription>…</CheckboxDescription>
          </CheckboxField>
        `}
      >
        <CheckboxField defaultChecked>
          <CheckboxLabel>Product updates</CheckboxLabel>
          <CheckboxDescription>
            New features and changes to the API
          </CheckboxDescription>
        </CheckboxField>
      </Example>

      <Example
        title="Field with app ids"
        description="The description keeps its own id, and the app points the field at a hint below it. The checkbox reads its description first, then the hint."
        code={`
          <CheckboxField aria-describedby={hintId}>
            <CheckboxLabel>Usage reports</CheckboxLabel>
            <CheckboxDescription id={descriptionId}>…</CheckboxDescription>
          </CheckboxField>
          <Text id={hintId}>…</Text>
        `}
      >
        <FieldWithAppIds />
      </Example>

      <Example
        title="Disabled field"
        description="The row text dims, and the empty box keeps a faint edge so it does not disappear."
        code={`
          <CheckboxField disabled>
            <CheckboxLabel>Beta program</CheckboxLabel>
            <CheckboxDescription>…</CheckboxDescription>
          </CheckboxField>
        `}
      >
        <CheckboxField disabled>
          <CheckboxLabel>Beta program</CheckboxLabel>
          <CheckboxDescription>Not available on this plan</CheckboxDescription>
        </CheckboxField>
      </Example>

      <Example
        title="Disabled checked field"
        description="A disabled box keeps its mark on a neutral fill instead of brand."
        code={`
          <CheckboxField disabled defaultChecked>
            <CheckboxLabel>Security alerts</CheckboxLabel>
            <CheckboxDescription>…</CheckboxDescription>
          </CheckboxField>
        `}
      >
        <CheckboxField disabled defaultChecked>
          <CheckboxLabel>Security alerts</CheckboxLabel>
          <CheckboxDescription>Required for every account</CheckboxDescription>
        </CheckboxField>
      </Example>

      <Example
        title="Large field"
        description="One size step scales the box, the gap and the text together."
        code={`
          <CheckboxField $size="lg" defaultChecked>
            <CheckboxLabel>Weekly digest</CheckboxLabel>
            <CheckboxDescription>…</CheckboxDescription>
          </CheckboxField>
        `}
      >
        <CheckboxField $size="lg" defaultChecked>
          <CheckboxLabel>Weekly digest</CheckboxLabel>
          <CheckboxDescription>
            A summary of the week, every Monday
          </CheckboxDescription>
        </CheckboxField>
      </Example>

      <Example
        title="Bordered field"
        description="A border or a background makes the row visible, so the field keeps its padding around the box and the label. Without them, the box sits at the field edge."
        code={`
          <CheckboxField $border defaultChecked>
            <CheckboxLabel>Accept the terms</CheckboxLabel>
          </CheckboxField>
          <CheckboxField $border $mark="switch" defaultChecked>
            <CheckboxLabel>Wi-Fi</CheckboxLabel>
          </CheckboxField>
        `}
      >
        <div className="flex flex-wrap items-start gap-3">
          <CheckboxField $border defaultChecked>
            <CheckboxLabel>Accept the terms</CheckboxLabel>
          </CheckboxField>
          <CheckboxField $border $mark="switch" defaultChecked>
            <CheckboxLabel>Wi-Fi</CheckboxLabel>
          </CheckboxField>
        </div>
      </Example>

      <Example
        title="Select all"
        description="A parent box shows whether all, some or none of its children are checked, and toggles all of them."
        code={`
          <div className="grid gap-2">
            <CheckboxField checked="mixed">
              <CheckboxLabel>All features</CheckboxLabel>
            </CheckboxField>
            <CheckboxField checked={false}>
              <CheckboxLabel>Analytics</CheckboxLabel>
            </CheckboxField>
            <CheckboxField checked>
              <CheckboxLabel>Alerts</CheckboxLabel>
            </CheckboxField>
          </div>
        `}
      >
        <SelectAll />
      </Example>

      <Example
        title="Labeled group"
        description="A fieldset whose legend names the group and sits above the rows with the group gap. A description sits close under the legend and describes the group. The list spaces the rows with a smaller gap."
        code={`
          <CheckboxGroup
            label="Email me about"
            description="We send at most one email a day."
          >
            <CheckboxList>
              <CheckboxField name="email" value="comments" defaultChecked>
                <CheckboxLabel>Comments</CheckboxLabel>
              </CheckboxField>
              <CheckboxField name="email" value="mentions">
                <CheckboxLabel>Mentions</CheckboxLabel>
              </CheckboxField>
              <CheckboxField name="email" value="digest">
                <CheckboxLabel>Weekly digest</CheckboxLabel>
              </CheckboxField>
            </CheckboxList>
          </CheckboxGroup>
        `}
      >
        <CheckboxGroup
          label="Email me about"
          description="We send at most one email a day."
        >
          <CheckboxList>
            <CheckboxField name="email" value="comments" defaultChecked>
              <CheckboxLabel>Comments</CheckboxLabel>
            </CheckboxField>
            <CheckboxField name="email" value="mentions">
              <CheckboxLabel>Mentions</CheckboxLabel>
            </CheckboxField>
            <CheckboxField name="email" value="digest">
              <CheckboxLabel>Weekly digest</CheckboxLabel>
            </CheckboxField>
          </CheckboxList>
        </CheckboxGroup>
      </Example>

      <Example
        title="Disabled group"
        description="A disabled fieldset disables every row without a disabled prop on the rows. The legend dims with them, and the checked box keeps its mark on a neutral fill."
        code={`
          <CheckboxGroup label="Beta features" disabled>
            <CheckboxList>
              <CheckboxField name="beta" value="summaries" defaultChecked>
                <CheckboxLabel>AI summaries</CheckboxLabel>
              </CheckboxField>
              <CheckboxField name="beta" value="themes">
                <CheckboxLabel>Custom themes</CheckboxLabel>
              </CheckboxField>
            </CheckboxList>
          </CheckboxGroup>
        `}
      >
        <CheckboxGroup label="Beta features" disabled>
          <CheckboxList>
            <CheckboxField name="beta" value="summaries" defaultChecked>
              <CheckboxLabel>AI summaries</CheckboxLabel>
            </CheckboxField>
            <CheckboxField name="beta" value="themes">
              <CheckboxLabel>Custom themes</CheckboxLabel>
            </CheckboxField>
          </CheckboxList>
        </CheckboxGroup>
      </Example>

      <Example
        title="Checkbox card"
        description="A card-shaped label around a hidden input. Keyboard focus draws the ring around the whole card."
        code={`
          <CheckboxCard value="analytics">
            <CheckboxCardCheck />
            <CheckboxCardLabel>Analytics</CheckboxCardLabel>
          </CheckboxCard>
        `}
      >
        <CheckboxCard value="analytics">
          <CheckboxCardCheck />
          <CheckboxCardLabel>Analytics</CheckboxCardLabel>
        </CheckboxCard>
      </Example>

      <Example
        title="Disabled checked card"
        description="A disabled card keeps a faint edge and does not tint, even when checked."
        code={`
          <CheckboxCard value="exports" disabled defaultChecked>
            <CheckboxCardCheck />
            <CheckboxCardLabel>Exports</CheckboxCardLabel>
          </CheckboxCard>
        `}
      >
        <CheckboxCard value="exports" disabled defaultChecked>
          <CheckboxCardCheck />
          <CheckboxCardLabel>Exports</CheckboxCardLabel>
        </CheckboxCard>
      </Example>

      <Example
        title="Disabled inverted card"
        description="An inverted card and a bordered inverted row fade into the surface around them while disabled. A disabled fieldset fades them without the disabled prop."
        code={`
          <CheckboxCard value="exports" $invert disabled defaultChecked>
            <CheckboxCardCheck />
            <CheckboxCardLabel>Exports</CheckboxCardLabel>
          </CheckboxCard>
          <CheckboxField $invert $border disabled>
            <CheckboxLabel>Beta program</CheckboxLabel>
          </CheckboxField>
          <fieldset disabled className="flex flex-wrap items-start gap-3">
            <CheckboxCard value="backups" $invert defaultChecked>
              <CheckboxCardCheck />
              <CheckboxCardLabel>Backups</CheckboxCardLabel>
            </CheckboxCard>
            <CheckboxField $invert $border>
              <CheckboxLabel>Early access</CheckboxLabel>
            </CheckboxField>
          </fieldset>
        `}
      >
        <CheckboxCard value="exports" $invert disabled defaultChecked>
          <CheckboxCardCheck />
          <CheckboxCardLabel>Exports</CheckboxCardLabel>
        </CheckboxCard>
        <CheckboxField $invert $border disabled>
          <CheckboxLabel>Beta program</CheckboxLabel>
        </CheckboxField>
        <fieldset disabled className="flex flex-wrap items-start gap-3">
          <CheckboxCard value="backups" $invert defaultChecked>
            <CheckboxCardCheck />
            <CheckboxCardLabel>Backups</CheckboxCardLabel>
          </CheckboxCard>
          <CheckboxField $invert $border>
            <CheckboxLabel>Early access</CheckboxLabel>
          </CheckboxField>
        </fieldset>
      </Example>

      <Example
        title="Disabled colors"
        description="A colored row fades into the surface around it while its input is disabled, so it does not look enabled. A disabled fieldset fades it without the disabled prop."
        code={`
          <CheckboxField $layer="brand" disabled defaultChecked>
            <CheckboxLabel>Weekly digest</CheckboxLabel>
          </CheckboxField>
          <fieldset disabled>
            <CheckboxField $layer="danger">
              <CheckboxLabel>Delete history</CheckboxLabel>
            </CheckboxField>
          </fieldset>
        `}
      >
        <CheckboxField $layer="brand" disabled defaultChecked>
          <CheckboxLabel>Weekly digest</CheckboxLabel>
        </CheckboxField>
        <fieldset disabled>
          <CheckboxField $layer="danger">
            <CheckboxLabel>Delete history</CheckboxLabel>
          </CheckboxField>
        </fieldset>
      </Example>

      <Example
        title="Mixed card"
        description="A card in the mixed state tints like a checked card, and its check draws a dash."
        code={`
          <CheckboxCard value="all" checked="mixed">
            <CheckboxCardCheck />
            <CheckboxCardLabel>All features</CheckboxCardLabel>
          </CheckboxCard>
        `}
      >
        <CheckboxCard value="all" checked="mixed" onChange={() => {}}>
          <CheckboxCardCheck />
          <CheckboxCardLabel>All features</CheckboxCardLabel>
        </CheckboxCard>
      </Example>

      <Example
        title="Cards without a mark"
        description="Without a mark, checked and mixed cards draw a second edge pixel inside their border, so their state does not rest on color alone."
        code={`
          <CheckboxCard value="analytics" defaultChecked>
            <CheckboxCardLabel>Analytics</CheckboxCardLabel>
          </CheckboxCard>
          <CheckboxCard value="all" checked="mixed">
            <CheckboxCardLabel>All features</CheckboxCardLabel>
          </CheckboxCard>
          <CheckboxCard value="alerts">
            <CheckboxCardLabel>Alerts</CheckboxCardLabel>
          </CheckboxCard>
        `}
      >
        <div className="grid gap-3">
          <CheckboxCard value="analytics" defaultChecked>
            <CheckboxCardLabel>Analytics</CheckboxCardLabel>
          </CheckboxCard>
          <CheckboxCard value="all" checked="mixed" onChange={() => {}}>
            <CheckboxCardLabel>All features</CheckboxCardLabel>
          </CheckboxCard>
          <CheckboxCard value="alerts">
            <CheckboxCardLabel>Alerts</CheckboxCardLabel>
          </CheckboxCard>
        </div>
      </Example>

      <Example
        title="Card with description"
        description="Descriptions truncate by default. This one wraps, and the check stays on the first line."
        code={`
          <CheckboxCard value="analytics" defaultChecked>
            <CheckboxCardCheck />
            <CheckboxCardContent>
              <CheckboxCardLabel>Analytics</CheckboxCardLabel>
              <CheckboxCardDescription $truncate={false}>…</CheckboxCardDescription>
            </CheckboxCardContent>
          </CheckboxCard>
        `}
      >
        <CheckboxCard value="analytics" defaultChecked className="max-w-80">
          <CheckboxCardCheck />
          <CheckboxCardContent>
            <CheckboxCardLabel>Analytics</CheckboxCardLabel>
            <CheckboxCardDescription $truncate={false}>
              Usage, retention and funnel reports, refreshed every hour
            </CheckboxCardDescription>
          </CheckboxCardContent>
        </CheckboxCard>
      </Example>

      <Example
        title="Long card labels"
        description="A long label truncates and keeps the check on its row. With $truncate set to false, it wraps beside the check. A basis class on the label puts it on its own row, and the check wraps below it."
        code={`
          <div className="grid max-w-56 gap-3">
            <CheckboxCard value="retention" defaultChecked>
              <CheckboxCardSlot><IconChartBar aria-hidden /></CheckboxCardSlot>
              <CheckboxCardLabel>Retention and funnel reports</CheckboxCardLabel>
              <CheckboxCardCheck />
            </CheckboxCard>
            <CheckboxCard value="usage" defaultChecked>
              <CheckboxCardSlot><IconChartBar aria-hidden /></CheckboxCardSlot>
              <CheckboxCardLabel $truncate={false}>
                Usage and adoption reports
              </CheckboxCardLabel>
              <CheckboxCardCheck />
            </CheckboxCard>
            <CheckboxCard value="exports" defaultChecked>
              <CheckboxCardSlot><IconChartBar aria-hidden /></CheckboxCardSlot>
              <CheckboxCardLabel className="basis-full">
                Scheduled exports
              </CheckboxCardLabel>
              <CheckboxCardCheck />
            </CheckboxCard>
          </div>
        `}
      >
        <div className="grid max-w-56 gap-3">
          <CheckboxCard value="retention" defaultChecked>
            <CheckboxCardSlot>
              <IconChartBar aria-hidden />
            </CheckboxCardSlot>
            <CheckboxCardLabel>Retention and funnel reports</CheckboxCardLabel>
            <CheckboxCardCheck />
          </CheckboxCard>
          <CheckboxCard value="usage" defaultChecked>
            <CheckboxCardSlot>
              <IconChartBar aria-hidden />
            </CheckboxCardSlot>
            <CheckboxCardLabel $truncate={false}>
              Usage and adoption reports
            </CheckboxCardLabel>
            <CheckboxCardCheck />
          </CheckboxCard>
          <CheckboxCard value="exports" defaultChecked>
            <CheckboxCardSlot>
              <IconChartBar aria-hidden />
            </CheckboxCardSlot>
            <CheckboxCardLabel className="basis-full">
              Scheduled exports
            </CheckboxCardLabel>
            <CheckboxCardCheck />
          </CheckboxCard>
        </div>
      </Example>

      <Example
        title="Card with avatar"
        description="An avatar in a box slot shows a person's image, and the check moves to the end of the row."
        code={`
          <CheckboxCard value="maya" defaultChecked>
            <CheckboxCardSlot $kind="box">
              <Avatar>
                <AvatarImage src={avatarSource} />
              </Avatar>
            </CheckboxCardSlot>
            <CheckboxCardContent>
              <CheckboxCardLabel>Maya Chen</CheckboxCardLabel>
              <CheckboxCardDescription>Designer</CheckboxCardDescription>
            </CheckboxCardContent>
            <CheckboxCardCheck />
          </CheckboxCard>
        `}
      >
        <CheckboxCard value="maya" defaultChecked>
          <CheckboxCardSlot $kind="box">
            <Avatar>
              <AvatarImage src={avatarSource} />
            </Avatar>
          </CheckboxCardSlot>
          <CheckboxCardContent>
            <CheckboxCardLabel>Maya Chen</CheckboxCardLabel>
            <CheckboxCardDescription>Designer</CheckboxCardDescription>
          </CheckboxCardContent>
          <CheckboxCardCheck />
        </CheckboxCard>
      </Example>

      <Example
        title="Stacked tiles"
        description="Each card is a tile: the icon and the check share the top row, and the label and description fill the row below."
        wide
        code={`
          <CheckboxGroup aria-label="Features">
            <CheckboxCardGrid $minItemSize="14rem">
              <CheckboxCard value="analytics" $orientation="vertical" $p={4}>
                <CheckboxCardSlot $size="2xl" $layer="brand" $mix={20} $rounded="lg">
                  <IconChartBar aria-hidden />
                </CheckboxCardSlot>
                <CheckboxCardContent>
                  <CheckboxCardLabel>Analytics</CheckboxCardLabel>
                  <CheckboxCardDescription>Usage and retention</CheckboxCardDescription>
                </CheckboxCardContent>
                <CheckboxCardCheck />
              </CheckboxCard>
              <CheckboxCard value="alerts" defaultChecked $orientation="vertical" $p={4}>
                <CheckboxCardSlot $size="2xl" $layer="brand" $mix={20} $rounded="lg">
                  <IconBell aria-hidden />
                </CheckboxCardSlot>
                <CheckboxCardContent>
                  <CheckboxCardLabel>Alerts</CheckboxCardLabel>
                  <CheckboxCardDescription>Email and push</CheckboxCardDescription>
                </CheckboxCardContent>
                <CheckboxCardCheck />
              </CheckboxCard>
              <CheckboxCard value="exports" $orientation="vertical" $p={4}>
                <CheckboxCardSlot $size="2xl" $layer="brand" $mix={20} $rounded="lg">
                  <IconDownload aria-hidden />
                </CheckboxCardSlot>
                <CheckboxCardContent>
                  <CheckboxCardLabel>Exports</CheckboxCardLabel>
                  <CheckboxCardDescription>CSV and JSON</CheckboxCardDescription>
                </CheckboxCardContent>
                <CheckboxCardCheck />
              </CheckboxCard>
              <CheckboxCard value="api" $orientation="vertical" $p={4}>
                <CheckboxCardSlot $size="2xl" $layer="brand" $mix={20} $rounded="lg">
                  <IconCode aria-hidden />
                </CheckboxCardSlot>
                <CheckboxCardContent>
                  <CheckboxCardLabel>API access</CheckboxCardLabel>
                  <CheckboxCardDescription>Keys and webhooks</CheckboxCardDescription>
                </CheckboxCardContent>
                <CheckboxCardCheck />
              </CheckboxCard>
            </CheckboxCardGrid>
          </CheckboxGroup>
        `}
      >
        <CheckboxGroup aria-label="Features" className="w-full">
          <CheckboxCardGrid $minItemSize="14rem">
            {features.map((feature) => (
              <CheckboxCard
                key={feature.value}
                value={feature.value}
                defaultChecked={feature.value === "alerts"}
                $orientation="vertical"
                $p={4}
              >
                <CheckboxCardSlot
                  $size="2xl"
                  $layer="brand"
                  $mix={20}
                  $rounded="lg"
                >
                  <feature.icon aria-hidden />
                </CheckboxCardSlot>
                <CheckboxCardContent>
                  <CheckboxCardLabel>{feature.label}</CheckboxCardLabel>
                  <CheckboxCardDescription>
                    {feature.description}
                  </CheckboxCardDescription>
                </CheckboxCardContent>
                <CheckboxCardCheck />
              </CheckboxCard>
            ))}
          </CheckboxCardGrid>
        </CheckboxGroup>
      </Example>

      <Example
        title="Tiles with label rows"
        description="The badge shares a row with the label, so the description takes the full width below them. In the narrow tile, the badge wraps below the label."
        wide
        code={`
          <CheckboxCard value="reports" $orientation="vertical" $p={4}>
            <CheckboxCardSlot $size="2xl" $layer="brand" $mix={20} $rounded="lg">
              <IconFileAnalytics aria-hidden />
            </CheckboxCardSlot>
            <CheckboxCardContent>
              <CheckboxCardLabelRow>
                <CheckboxCardLabel>Reports</CheckboxCardLabel>
                <CheckboxCardSlot $kind="box">
                  <Badge $kind="solid">Beta</Badge>
                </CheckboxCardSlot>
              </CheckboxCardLabelRow>
              <CheckboxCardDescription $truncate={false}>…</CheckboxCardDescription>
            </CheckboxCardContent>
            <CheckboxCardCheck />
          </CheckboxCard>
        `}
      >
        <div className="flex w-full flex-wrap items-start gap-3">
          <CheckboxCard
            value="reports"
            defaultChecked
            $orientation="vertical"
            $p={4}
            className="w-80"
          >
            <CheckboxCardSlot
              $size="2xl"
              $layer="brand"
              $mix={20}
              $rounded="lg"
            >
              <icons.IconFileAnalytics aria-hidden />
            </CheckboxCardSlot>
            <CheckboxCardContent>
              <CheckboxCardLabelRow>
                <CheckboxCardLabel>Reports</CheckboxCardLabel>
                <CheckboxCardSlot $kind="box">
                  <Badge $kind="solid">Beta</Badge>
                </CheckboxCardSlot>
              </CheckboxCardLabelRow>
              <CheckboxCardDescription $truncate={false}>
                A summary of usage and retention in your inbox every Monday
              </CheckboxCardDescription>
            </CheckboxCardContent>
            <CheckboxCardCheck />
          </CheckboxCard>
          <CheckboxCard
            value="audit"
            $orientation="vertical"
            $p={4}
            className="w-48"
          >
            <CheckboxCardSlot
              $size="2xl"
              $layer="brand"
              $mix={20}
              $rounded="lg"
            >
              <icons.IconShieldCheck aria-hidden />
            </CheckboxCardSlot>
            <CheckboxCardContent>
              <CheckboxCardLabelRow>
                <CheckboxCardLabel>Audit log</CheckboxCardLabel>
                <CheckboxCardSlot $kind="box">
                  <Badge $kind="solid">Enterprise</Badge>
                </CheckboxCardSlot>
              </CheckboxCardLabelRow>
              <CheckboxCardDescription $truncate={false}>
                Every change, with who made it
              </CheckboxCardDescription>
            </CheckboxCardContent>
            <CheckboxCardCheck />
          </CheckboxCard>
        </div>
      </Example>

      <Example
        title="Card grid"
        description="Cards packed into equal rows. The fieldset around the grid names the cards, and the count under it follows the checked cards."
        code={`
          <CheckboxGroup aria-label="Features">
            <CheckboxCardGrid $minItemSize="11rem">
              <CheckboxCard value="analytics" checked>
                <CheckboxCardSlot>
                  <IconChartBar aria-hidden />
                </CheckboxCardSlot>
                <CheckboxCardLabel>Analytics</CheckboxCardLabel>
                <CheckboxCardCheck />
              </CheckboxCard>
              <CheckboxCard value="alerts" checked={false}>
                <CheckboxCardSlot>
                  <IconBell aria-hidden />
                </CheckboxCardSlot>
                <CheckboxCardLabel>Alerts</CheckboxCardLabel>
                <CheckboxCardCheck />
              </CheckboxCard>
            </CheckboxCardGrid>
          </CheckboxGroup>
        `}
      >
        <CountedCardGrid />
      </Example>

      <Example
        title="Floating check"
        description="The check becomes a stamp in the card's top-end corner, takes its colors from the surface around the card, and shows only while the card is checked."
        code={`
          <CheckboxGroup aria-label="Features">
            <CheckboxCardGrid>
              <CheckboxCard value="analytics" defaultChecked>
                <CheckboxCardSlot>
                  <IconChartBar aria-hidden />
                </CheckboxCardSlot>
                <CheckboxCardLabel>Analytics</CheckboxCardLabel>
                <CheckboxCardCheck $floating />
              </CheckboxCard>
              <CheckboxCard value="alerts">
                <CheckboxCardSlot>
                  <IconBell aria-hidden />
                </CheckboxCardSlot>
                <CheckboxCardLabel>Alerts</CheckboxCardLabel>
                <CheckboxCardCheck $floating />
              </CheckboxCard>
              <CheckboxCard value="exports">
                <CheckboxCardSlot>
                  <IconDownload aria-hidden />
                </CheckboxCardSlot>
                <CheckboxCardLabel>Exports</CheckboxCardLabel>
                <CheckboxCardCheck $floating />
              </CheckboxCard>
              <CheckboxCard value="api" defaultChecked>
                <CheckboxCardSlot>
                  <IconCode aria-hidden />
                </CheckboxCardSlot>
                <CheckboxCardLabel>API access</CheckboxCardLabel>
                <CheckboxCardCheck $floating />
              </CheckboxCard>
            </CheckboxCardGrid>
          </CheckboxGroup>
        `}
      >
        <CheckboxGroup aria-label="Features" className="w-full">
          <CheckboxCardGrid>
            {features.map((feature, index) => (
              <CheckboxCard
                key={feature.value}
                value={feature.value}
                defaultChecked={index === 0 || index === features.length - 1}
              >
                <CheckboxCardSlot>
                  <feature.icon aria-hidden />
                </CheckboxCardSlot>
                <CheckboxCardLabel>{feature.label}</CheckboxCardLabel>
                <CheckboxCardCheck $floating />
              </CheckboxCard>
            ))}
          </CheckboxCardGrid>
        </CheckboxGroup>
      </Example>

      <Example
        title="Floating checks with empty boxes"
        description="A style recipe that extends the card check sets $floating, and $off to box, by default, so an unchecked card also shows the empty box on its corner."
        code={`
          const cornerCheck = cv({
            extend: [checkboxCardCheck],
            defaultVariants: { $floating: true, $off: "box" },
          });

          <CheckboxGroup aria-label="Features">
            <CheckboxCardGrid>
              <CheckboxCard value="analytics" defaultChecked>
                <CheckboxCardSlot>
                  <IconChartBar aria-hidden />
                </CheckboxCardSlot>
                <CheckboxCardLabel>Analytics</CheckboxCardLabel>
                <span aria-hidden {...cornerCheck.jsx()} />
              </CheckboxCard>
              <CheckboxCard value="alerts">
                <CheckboxCardSlot>
                  <IconBell aria-hidden />
                </CheckboxCardSlot>
                <CheckboxCardLabel>Alerts</CheckboxCardLabel>
                <span aria-hidden {...cornerCheck.jsx()} />
              </CheckboxCard>
            </CheckboxCardGrid>
          </CheckboxGroup>
        `}
      >
        <CheckboxGroup aria-label="Features" className="w-full">
          <CheckboxCardGrid>
            {features.map((feature, index) => (
              <CheckboxCard
                key={feature.value}
                value={feature.value}
                defaultChecked={index === 0}
              >
                <CheckboxCardSlot>
                  <feature.icon aria-hidden />
                </CheckboxCardSlot>
                <CheckboxCardLabel>{feature.label}</CheckboxCardLabel>
                <span aria-hidden {...cornerCheck.jsx()} />
              </CheckboxCard>
            ))}
          </CheckboxCardGrid>
        </CheckboxGroup>
      </Example>

      <Example
        title="Small corners"
        description="A check is round by default and can set another radius."
        code={`
          <CheckboxCard value="weekly" defaultChecked>
            <CheckboxCardCheck $rounded="sm" />
            <CheckboxCardLabel>Weekly report</CheckboxCardLabel>
          </CheckboxCard>
        `}
      >
        <CheckboxCard value="weekly" defaultChecked>
          <CheckboxCardCheck $rounded="sm" />
          <CheckboxCardLabel>Weekly report</CheckboxCardLabel>
        </CheckboxCard>
      </Example>

      <Example
        title="Custom mark"
        description="A child replaces the drawn mark and, like it, shows only while the card is checked."
        code={`
          <CheckboxCard value="starred" defaultChecked>
            <CheckboxCardCheck>
              <IconStar aria-hidden />
            </CheckboxCardCheck>
            <CheckboxCardLabel>Starred</CheckboxCardLabel>
          </CheckboxCard>
        `}
      >
        <CheckboxCard value="starred" defaultChecked>
          <CheckboxCardCheck>
            <icons.IconStar aria-hidden />
          </CheckboxCardCheck>
          <CheckboxCardLabel>Starred</CheckboxCardLabel>
        </CheckboxCard>
      </Example>

      <Example
        title="Switch mark"
        description="The mark sets the switch role. The thumb moves to the end side when on and stops at the center when mixed, which needs the checkbox role, because a switch has no mixed state."
        code={`
          <CheckboxField $mark="switch" defaultChecked>
            <CheckboxLabel>Wi-Fi</CheckboxLabel>
          </CheckboxField>
        `}
      >
        <div className="grid gap-3">
          <CheckboxField $mark="switch">
            <CheckboxLabel>Off</CheckboxLabel>
          </CheckboxField>
          <CheckboxField $mark="switch" defaultChecked>
            <CheckboxLabel>On</CheckboxLabel>
          </CheckboxField>
          <CheckboxField
            role="checkbox"
            $mark="switch"
            checked="mixed"
            readOnly
          >
            <CheckboxLabel>Mixed</CheckboxLabel>
          </CheckboxField>
          <CheckboxField $mark="switch" disabled>
            <CheckboxLabel>Disabled off</CheckboxLabel>
          </CheckboxField>
          <CheckboxField $mark="switch" disabled defaultChecked>
            <CheckboxLabel>Disabled on</CheckboxLabel>
          </CheckboxField>
          <OptionalRoleSwitchField />
          <div dir="rtl" lang="ar" className="grid gap-3">
            <CheckboxField $mark="switch">
              <CheckboxLabel>إيقاف</CheckboxLabel>
            </CheckboxField>
            <CheckboxField $mark="switch" defaultChecked>
              <CheckboxLabel>تشغيل</CheckboxLabel>
            </CheckboxField>
          </div>
        </div>
      </Example>

      <Example
        title="Switch mark sizes"
        description="The track and the thumb scale with the mark's size, and the mark aligns with the first line."
        code={`
          <label>
            <Checkbox $mark="switch" $size="md" />
            Medium
          </label>
        `}
      >
        <div className="grid gap-3">
          {(["md", "lg", "xl"] as const).map((size) => (
            <label key={size} className="flex items-center gap-2">
              <Checkbox $mark="switch" $size={size} />
              {size}
            </label>
          ))}
        </div>
      </Example>

      <Example
        title="Switch on its own"
        description="A switch outside a field keeps the margins of the elements next to it at any size, so a label can push it to the end of a row."
        code={`
          <div className="flex items-center">
            <label htmlFor="bluetooth" className="me-auto">Bluetooth</label>
            <Checkbox id="bluetooth" $mark="switch" $size="xl" defaultChecked />
          </div>
        `}
      >
        <div className="grid gap-3">
          <SwitchRow label="Wi-Fi" />
          <SwitchRow label="Bluetooth" size="xl" />
        </div>
      </Example>

      <Example
        title="Switch cards"
        description="A switch at the end of a card follows the card's state, on neutral and brand surfaces."
        code={`
          <CheckboxCard $mark="switch" defaultChecked>
            <CheckboxCardLabel>Email</CheckboxCardLabel>
            <CheckboxCardCheck />
          </CheckboxCard>
        `}
      >
        <div className="grid gap-2">
          <CheckboxCard $mark="switch" defaultChecked>
            <CheckboxCardLabel>On</CheckboxCardLabel>
            <CheckboxCardCheck />
          </CheckboxCard>
          <CheckboxCard $mark="switch">
            <CheckboxCardLabel>Off</CheckboxCardLabel>
            <CheckboxCardCheck />
          </CheckboxCard>
          <CheckboxCard $mark="switch" disabled defaultChecked>
            <CheckboxCardLabel>Disabled on</CheckboxCardLabel>
            <CheckboxCardCheck />
          </CheckboxCard>
          <OptionalPropsSwitchCard />
          <CheckboxCard role="checkbox" $mark="switch">
            <CheckboxCardLabel>Checkbox role</CheckboxCardLabel>
            <CheckboxCardCheck />
          </CheckboxCard>
          <Frame $layer="brand" $p={3} $rounded="xl" className="grid gap-3">
            <CheckboxField $mark="switch">
              <CheckboxLabel>Off on brand</CheckboxLabel>
            </CheckboxField>
            <CheckboxField $mark="switch" defaultChecked>
              <CheckboxLabel>On on brand</CheckboxLabel>
            </CheckboxField>
          </Frame>
        </div>
      </Example>

      <Example
        title="Filter chips"
        description="Small pill cards in a wrapping row, used as a set of filters. Each chip keeps its check, so its state does not rest on color alone."
        code={`
          <CheckboxCard value="design" defaultChecked $rounded="full" $size="sm">
            <CheckboxCardCheck />
            <CheckboxCardLabel>Design</CheckboxCardLabel>
          </CheckboxCard>
          <CheckboxCard value="docs" $rounded="full" $size="sm">
            <CheckboxCardCheck />
            <CheckboxCardLabel>Docs</CheckboxCardLabel>
          </CheckboxCard>
          <CheckboxCard value="engineering" defaultChecked $rounded="full" $size="sm">
            <CheckboxCardCheck />
            <CheckboxCardLabel>Engineering</CheckboxCardLabel>
          </CheckboxCard>
          <CheckboxCard value="marketing" $rounded="full" $size="sm">
            <CheckboxCardCheck />
            <CheckboxCardLabel>Marketing</CheckboxCardLabel>
          </CheckboxCard>
        `}
      >
        <div role="group" aria-label="Tags" className="flex flex-wrap gap-2">
          {["Design", "Docs", "Engineering", "Marketing"].map((tag, index) => (
            <CheckboxCard
              key={tag}
              value={tag.toLowerCase()}
              defaultChecked={index % 2 === 0}
              $rounded="full"
              $size="sm"
            >
              <CheckboxCardCheck />
              <CheckboxCardLabel>{tag}</CheckboxCardLabel>
            </CheckboxCard>
          ))}
        </div>
      </Example>

      <Example
        title="Square checks in filter chips"
        description="A square check meets the round end of a pill chip with its corners, so it moves away from the curve by 1/8 of its size, like a square icon."
        code={`
          <CheckboxCard value="design" defaultChecked $rounded="full" $size="sm">
            <CheckboxCardCheck $rounded="sm" $roundEndInset="sm" />
            <CheckboxCardLabel>Design</CheckboxCardLabel>
          </CheckboxCard>
          <CheckboxCard value="docs" $rounded="full" $size="sm">
            <CheckboxCardCheck $rounded="sm" $roundEndInset="sm" />
            <CheckboxCardLabel>Docs</CheckboxCardLabel>
          </CheckboxCard>
        `}
      >
        <div
          role="group"
          aria-label="Square check tags"
          className="flex flex-wrap gap-2"
        >
          {["Design", "Docs"].map((tag, index) => (
            <CheckboxCard
              key={tag}
              value={tag.toLowerCase()}
              defaultChecked={index === 0}
              $rounded="full"
              $size="sm"
            >
              <CheckboxCardCheck $rounded="sm" $roundEndInset="sm" />
              <CheckboxCardLabel>{tag}</CheckboxCardLabel>
            </CheckboxCard>
          ))}
        </div>
      </Example>

      <Example
        title="Centered filter chips"
        description="Each check shows only while its chip is checked and keeps its space, so a chip keeps its width. The label of an unchecked chip sits in the middle and slides back when the check grows. Marketing and Sales have their checks at the end, one before a floating badge. Support has a gap with a length and wider sides, and the second row is right to left."
        code={`
          <CheckboxCard value="design" defaultChecked $rounded="full" $size="sm">
            <CheckboxCardCheck $off="centered" />
            <CheckboxCardLabel>Design</CheckboxCardLabel>
          </CheckboxCard>
          <CheckboxCard value="marketing" $rounded="full" $size="sm">
            <CheckboxCardLabel>Marketing</CheckboxCardLabel>
            <CheckboxCardCheck $off="centered" />
          </CheckboxCard>
          <CheckboxCard value="sales" $rounded="full" $size="sm">
            <CheckboxCardLabel>Sales</CheckboxCardLabel>
            <CheckboxCardCheck $off="centered" />
            <CheckboxCardSlot $kind="box" $floating>
              <Badge $kind="solid">New</Badge>
            </CheckboxCardSlot>
          </CheckboxCard>
        `}
      >
        <div className="grid gap-3">
          <div
            role="group"
            aria-label="Centered tags"
            className="flex flex-wrap items-start gap-2"
          >
            {["Design", "Docs", "Engineering"].map((tag, index) => (
              <CheckboxCard
                key={tag}
                value={tag.toLowerCase()}
                defaultChecked={index === 0}
                $rounded="full"
                $size="sm"
              >
                <CheckboxCardCheck $off="centered" />
                <CheckboxCardLabel>{tag}</CheckboxCardLabel>
              </CheckboxCard>
            ))}
            <CheckboxCard value="marketing" $rounded="full" $size="sm">
              <CheckboxCardLabel>Marketing</CheckboxCardLabel>
              <CheckboxCardCheck $off="centered" />
            </CheckboxCard>
            <CheckboxCard value="sales" $rounded="full" $size="sm">
              <CheckboxCardLabel>Sales</CheckboxCardLabel>
              <CheckboxCardCheck $off="centered" />
              {/* A floating badge after the check isn't an item of the row, so
                  the check is still at the end. */}
              <CheckboxCardSlot $kind="box" $floating>
                <Badge $kind="solid">New</Badge>
              </CheckboxCardSlot>
            </CheckboxCard>
            <CheckboxCard
              value="support"
              $rounded="full"
              $size="sm"
              $p={4}
              $px="lg"
              $gap={2}
            >
              <CheckboxCardCheck $off="centered" $mx="2xl" />
              <CheckboxCardLabel>Support</CheckboxCardLabel>
            </CheckboxCard>
          </div>
          <div
            dir="rtl"
            lang="ar"
            role="group"
            aria-label="وسوم"
            className="flex flex-wrap gap-2"
          >
            {["تصميم", "مستندات"].map((tag, index) => (
              <CheckboxCard
                key={tag}
                value={tag}
                defaultChecked={index === 0}
                $rounded="full"
                $size="sm"
              >
                <CheckboxCardCheck $off="centered" />
                <CheckboxCardLabel>{tag}</CheckboxCardLabel>
              </CheckboxCard>
            ))}
          </div>
        </div>
      </Example>

      <Example
        title="Hidden checks in a stack"
        description="Full-width cards show their checks only while checked. Each check keeps its space, so the titles of checked and unchecked cards line up."
        code={`
          <CheckboxGroup label="Notifications">
            <CheckboxList>
              <CheckboxCard value="email" defaultChecked>
                <CheckboxCardCheck $off="hidden" />
                <CheckboxCardContent>
                  <CheckboxCardLabel>Email</CheckboxCardLabel>
                  <CheckboxCardDescription>A daily summary</CheckboxCardDescription>
                </CheckboxCardContent>
              </CheckboxCard>
            </CheckboxList>
          </CheckboxGroup>
        `}
      >
        <CheckboxGroup label="Notifications" className="w-full">
          <CheckboxList>
            {notifications.map((notification, index) => (
              <CheckboxCard
                key={notification.value}
                value={notification.value}
                defaultChecked={index === 0}
              >
                <CheckboxCardCheck $off="hidden" />
                <CheckboxCardContent>
                  <CheckboxCardLabel>{notification.label}</CheckboxCardLabel>
                  <CheckboxCardDescription>
                    {notification.description}
                  </CheckboxCardDescription>
                </CheckboxCardContent>
              </CheckboxCard>
            ))}
          </CheckboxList>
        </CheckboxGroup>
      </Example>

      <Example
        title="Card rows"
        description="Rows have no edge and no surface at rest. A done row gets a line through its label and fades, and its check keeps its color."
        code={`
          <CheckboxGroup aria-label="Tasks">
            <CheckboxList $gap={0}>
              <CheckboxCard value="chairs" defaultChecked $kind="row" $strike>
                <CheckboxCardSlot aria-hidden>
                  <IconArmchair />
                </CheckboxCardSlot>
                <CheckboxCardLabel>Set out the chairs</CheckboxCardLabel>
                <CheckboxCardCheck />
              </CheckboxCard>
            </CheckboxList>
          </CheckboxGroup>
        `}
      >
        <CheckboxGroup aria-label="Tasks" className="w-full">
          <CheckboxList $gap={0}>
            {taskRows.map(({ label, description, ...props }) => (
              <CheckboxCard key={label} value={label} $kind="row" {...props}>
                <CheckboxCardSlot aria-hidden>
                  <icons.IconArmchair />
                </CheckboxCardSlot>
                <CheckboxCardContent>
                  <CheckboxCardLabel>{label}</CheckboxCardLabel>
                  {description && (
                    <CheckboxCardDescription>
                      {description}
                    </CheckboxCardDescription>
                  )}
                </CheckboxCardContent>
                <CheckboxCardSlot $kind="text" $ink={70}>
                  9:30
                </CheckboxCardSlot>
                <CheckboxCardCheck />
              </CheckboxCard>
            ))}
          </CheckboxList>
        </CheckboxGroup>
      </Example>

      <Example
        title="Fields on a brand layer"
        description="A checked box keeps its brand fill, and an unchecked box sinks into the surface. A neutral edge outlines both."
        code={`
          <Frame $layer="brand" $rounded="xl" $p={4} className="grid gap-2">
            <CheckboxField defaultChecked>
              <CheckboxLabel>Email me</CheckboxLabel>
            </CheckboxField>
            <CheckboxField>
              <CheckboxLabel>Push notifications</CheckboxLabel>
              <CheckboxDescription>On every device</CheckboxDescription>
            </CheckboxField>
          </Frame>
        `}
      >
        <Frame
          $layer="brand"
          $rounded="xl"
          $p={4}
          className="grid w-full gap-2"
        >
          <CheckboxField defaultChecked>
            <CheckboxLabel>Email me</CheckboxLabel>
          </CheckboxField>
          <CheckboxField>
            <CheckboxLabel>Push notifications</CheckboxLabel>
            <CheckboxDescription>On every device</CheckboxDescription>
          </CheckboxField>
        </Frame>
      </Example>

      <Example
        title="Fields on a tinted layer"
        description="An empty box lightens to white on a light tinted surface, like an input, while a checked box keeps its brand fill."
        code={`
          <Frame $hue="blue" $chroma="balanced" $rounded="xl" $p={4} className="grid gap-2">
            <CheckboxField defaultChecked>
              <CheckboxLabel>Email me</CheckboxLabel>
            </CheckboxField>
            <CheckboxField>
              <CheckboxLabel>Push notifications</CheckboxLabel>
            </CheckboxField>
            <CheckboxField disabled>
              <CheckboxLabel>Text messages</CheckboxLabel>
            </CheckboxField>
          </Frame>
        `}
      >
        <Frame
          $hue="blue"
          $chroma="balanced"
          $rounded="xl"
          $p={4}
          className="grid w-full gap-2"
        >
          <CheckboxField defaultChecked>
            <CheckboxLabel>Email me</CheckboxLabel>
          </CheckboxField>
          <CheckboxField>
            <CheckboxLabel>Push notifications</CheckboxLabel>
          </CheckboxField>
          <CheckboxField disabled>
            <CheckboxLabel>Text messages</CheckboxLabel>
          </CheckboxField>
        </Frame>
      </Example>

      <Example
        title="Bordered fields on a brand layer"
        description="The edge takes its color from the surface, like the edge of a card, and the row stays transparent."
        code={`
          <Frame $layer="brand" $rounded="xl" $p={4} className="grid gap-2">
            <CheckboxField $border defaultChecked>
              <CheckboxLabel>Email me</CheckboxLabel>
            </CheckboxField>
            <CheckboxField $border>
              <CheckboxLabel>Push notifications</CheckboxLabel>
              <CheckboxDescription>On every device</CheckboxDescription>
            </CheckboxField>
          </Frame>
        `}
      >
        <Frame
          $layer="brand"
          $rounded="xl"
          $p={4}
          className="grid w-full gap-2"
        >
          <CheckboxField $border defaultChecked>
            <CheckboxLabel>Email me</CheckboxLabel>
          </CheckboxField>
          <CheckboxField $border>
            <CheckboxLabel>Push notifications</CheckboxLabel>
            <CheckboxDescription>On every device</CheckboxDescription>
          </CheckboxField>
        </Frame>
      </Example>

      <Example
        title="Cards on a brand layer"
        description="On a brand surface, a checked card's tint can blend in, so the check marks show which card is checked."
        code={`
          <Frame $layer="brand" $rounded="xl" $p={4}>
            <CheckboxGroup aria-label="Add-ons">
              <CheckboxCardGrid>
                <CheckboxCard value="exports" defaultChecked>
                  <CheckboxCardCheck />
                  <CheckboxCardContent>
                    <CheckboxCardLabel>Exports</CheckboxCardLabel>
                    <CheckboxCardDescription>CSV and JSON</CheckboxCardDescription>
                  </CheckboxCardContent>
                </CheckboxCard>
                <CheckboxCard value="api">
                  <CheckboxCardCheck />
                  <CheckboxCardContent>
                    <CheckboxCardLabel>API access</CheckboxCardLabel>
                    <CheckboxCardDescription>Keys and webhooks</CheckboxCardDescription>
                  </CheckboxCardContent>
                </CheckboxCard>
              </CheckboxCardGrid>
            </CheckboxGroup>
          </Frame>
        `}
      >
        <Frame $layer="brand" $rounded="xl" $p={4} className="w-full">
          <CheckboxGroup aria-label="Add-ons">
            <CheckboxCardGrid>
              <CheckboxCard value="exports" defaultChecked>
                <CheckboxCardCheck />
                <CheckboxCardContent>
                  <CheckboxCardLabel>Exports</CheckboxCardLabel>
                  <CheckboxCardDescription>
                    CSV and JSON
                  </CheckboxCardDescription>
                </CheckboxCardContent>
              </CheckboxCard>
              <CheckboxCard value="api">
                <CheckboxCardCheck />
                <CheckboxCardContent>
                  <CheckboxCardLabel>API access</CheckboxCardLabel>
                  <CheckboxCardDescription>
                    Keys and webhooks
                  </CheckboxCardDescription>
                </CheckboxCardContent>
              </CheckboxCard>
            </CheckboxCardGrid>
          </CheckboxGroup>
        </Frame>
      </Example>

      {/*
        Regression fixtures: a right-to-left Checkbox tile card with mirrored
        geometry, and a badge inside a tile that keeps its own slot spacing.
      */}
      <Example
        title="Right to left tile"
        description="A tile card in a right-to-left page. The slot starts at the right edge and the check ends at the left edge."
        code={`
          <div dir="rtl">
            <CheckboxGroup aria-label="الميزات">
              <CheckboxCardGrid $minItemSize="12rem">
                <CheckboxCard value="analytics" $orientation="vertical" $p={4}>
                  <CheckboxCardSlot $size="2xl" $layer="brand" $mix={20} $rounded="lg">
                    <IconChartBar aria-hidden />
                  </CheckboxCardSlot>
                  <CheckboxCardContent>
                    <CheckboxCardLabel>التحليلات</CheckboxCardLabel>
                    <CheckboxCardDescription>الاستخدام والاحتفاظ</CheckboxCardDescription>
                  </CheckboxCardContent>
                  <CheckboxCardCheck />
                </CheckboxCard>
              </CheckboxCardGrid>
            </CheckboxGroup>
          </div>
        `}
      >
        <div dir="rtl" lang="ar" className="w-full">
          <CheckboxGroup aria-label="الميزات">
            <CheckboxCardGrid $minItemSize="12rem">
              <CheckboxCard value="analytics" $orientation="vertical" $p={4}>
                <CheckboxCardSlot
                  $size="2xl"
                  $layer="brand"
                  $mix={20}
                  $rounded="lg"
                >
                  <IconChartBar aria-hidden />
                </CheckboxCardSlot>
                <CheckboxCardContent>
                  <CheckboxCardLabel>التحليلات</CheckboxCardLabel>
                  <CheckboxCardDescription>
                    الاستخدام والاحتفاظ
                  </CheckboxCardDescription>
                </CheckboxCardContent>
                <CheckboxCardCheck />
              </CheckboxCard>
            </CheckboxCardGrid>
          </CheckboxGroup>
        </div>
      </Example>

      <Example
        title="Tile with a badge"
        description="A badge in a tile's content or in its top row keeps its own slot spacing. The same badge follows the tiles for comparison."
        stretch
        code={`
          <CheckboxGroup aria-label="Plans">
            <CheckboxCardGrid $minItemSize="12rem">
              <CheckboxCard value="pro" $orientation="vertical" $p={4}>
                <CheckboxCardSlot $size="2xl" $layer="brand" $mix={20} $rounded="lg">
                  <IconChartBar aria-hidden />
                </CheckboxCardSlot>
                <CheckboxCardContent>
                  <CheckboxCardLabel>Pro</CheckboxCardLabel>
                  <Badge $layer="brand">
                    <BadgeSlot>
                      <IconSparkles aria-hidden />
                    </BadgeSlot>
                    <BadgeLabel>Recommended</BadgeLabel>
                  </Badge>
                </CheckboxCardContent>
                <CheckboxCardCheck />
              </CheckboxCard>
              <CheckboxCard value="team" $orientation="vertical" $p={4}>
                <CheckboxCardSlot $size="2xl" $layer="brand" $mix={20} $rounded="lg">
                  <IconChartBar aria-hidden />
                </CheckboxCardSlot>
                <Badge $layer="brand">
                  <BadgeSlot>
                    <IconSparkles aria-hidden />
                  </BadgeSlot>
                  <BadgeLabel>Popular</BadgeLabel>
                </Badge>
                <CheckboxCardContent>
                  <CheckboxCardLabel>Team</CheckboxCardLabel>
                </CheckboxCardContent>
                <CheckboxCardCheck />
              </CheckboxCard>
            </CheckboxCardGrid>
          </CheckboxGroup>
          <Badge $layer="brand">
            <BadgeSlot>
              <IconSparkles aria-hidden />
            </BadgeSlot>
            <BadgeLabel>Recommended</BadgeLabel>
          </Badge>
        `}
      >
        <CheckboxGroup aria-label="Plans">
          <CheckboxCardGrid $minItemSize="12rem">
            <CheckboxCard value="pro" $orientation="vertical" $p={4}>
              <CheckboxCardSlot
                $size="2xl"
                $layer="brand"
                $mix={20}
                $rounded="lg"
              >
                <IconChartBar aria-hidden />
              </CheckboxCardSlot>
              <CheckboxCardContent>
                <CheckboxCardLabel>Pro</CheckboxCardLabel>
                <Badge $layer="brand">
                  <BadgeSlot>
                    <IconSparkles aria-hidden />
                  </BadgeSlot>
                  <BadgeLabel>Recommended</BadgeLabel>
                </Badge>
              </CheckboxCardContent>
              <CheckboxCardCheck />
            </CheckboxCard>
            <CheckboxCard value="team" $orientation="vertical" $p={4}>
              <CheckboxCardSlot
                $size="2xl"
                $layer="brand"
                $mix={20}
                $rounded="lg"
              >
                <IconChartBar aria-hidden />
              </CheckboxCardSlot>
              <Badge $layer="brand">
                <BadgeSlot>
                  <IconSparkles aria-hidden />
                </BadgeSlot>
                <BadgeLabel>Popular</BadgeLabel>
              </Badge>
              <CheckboxCardContent>
                <CheckboxCardLabel>Team</CheckboxCardLabel>
              </CheckboxCardContent>
              <CheckboxCardCheck />
            </CheckboxCard>
          </CheckboxCardGrid>
        </CheckboxGroup>
        {/* A row, so the badge keeps its own width outside the tile. */}
        <div className="flex">
          <Badge $layer="brand">
            <BadgeSlot>
              <IconSparkles aria-hidden />
            </BadgeSlot>
            <BadgeLabel>Recommended</BadgeLabel>
          </Badge>
        </div>
      </Example>
      <Example
        title="Card grid with a role"
        description="The grid adds no role of its own and passes a role from the app on as is, so a group role and a label name the cards without a fieldset."
        code={`
          <CheckboxCardGrid role="group" aria-label="Caller role">
            <CheckboxCard value="analytics">
              <CheckboxCardLabel>Analytics</CheckboxCardLabel>
              <CheckboxCardCheck />
            </CheckboxCard>
            <CheckboxCard value="alerts">
              <CheckboxCardLabel>Alerts</CheckboxCardLabel>
              <CheckboxCardCheck />
            </CheckboxCard>
          </CheckboxCardGrid>
        `}
      >
        <CheckboxCardGrid
          role="group"
          aria-label="Caller role"
          className="w-full"
        >
          {features.slice(0, 2).map((feature) => (
            <CheckboxCard key={feature.value} value={feature.value}>
              <CheckboxCardLabel>{feature.label}</CheckboxCardLabel>
              <CheckboxCardCheck />
            </CheckboxCard>
          ))}
        </CheckboxCardGrid>
      </Example>
      <Example
        title="Card badge"
        description="A badge slot shows a count beside the card label."
        code={`
          <CheckboxCard value="messages">
            <CheckboxCardCheck />
            <CheckboxCardLabel>Messages</CheckboxCardLabel>
            <CheckboxCardSlot $kind="box">
              <Badge $kind="solid">3</Badge>
            </CheckboxCardSlot>
          </CheckboxCard>
        `}
      >
        <CheckboxCard value="messages">
          <CheckboxCardCheck />
          <CheckboxCardLabel>Messages</CheckboxCardLabel>
          <CheckboxCardSlot $kind="box">
            <Badge $kind="solid">3</Badge>
          </CheckboxCardSlot>
        </CheckboxCard>
      </Example>
      <Example
        title="Disabled card badges"
        description="Native and ARIA disabled cards use the same badge and text contrast."
        code={`
          <CheckboxCard value="email" disabled>
            <CheckboxCardLabel>Email</CheckboxCardLabel>
            <CheckboxCardSlot $kind="box">
              <Badge $kind="solid">3</Badge>
            </CheckboxCardSlot>
          </CheckboxCard>
          <CheckboxCard value="messages" aria-disabled>
            <CheckboxCardLabel>Messages</CheckboxCardLabel>
            <CheckboxCardSlot $kind="box">
              <Badge $kind="solid">3</Badge>
            </CheckboxCardSlot>
          </CheckboxCard>
        `}
      >
        <CheckboxCard value="email" disabled>
          <CheckboxCardLabel>Email</CheckboxCardLabel>
          <CheckboxCardSlot $kind="box">
            <Badge $kind="solid">3</Badge>
          </CheckboxCardSlot>
        </CheckboxCard>
        <CheckboxCard value="messages" aria-disabled>
          <CheckboxCardLabel>Messages</CheckboxCardLabel>
          <CheckboxCardSlot $kind="box">
            <Badge $kind="solid">3</Badge>
          </CheckboxCardSlot>
        </CheckboxCard>
      </Example>
      <Example
        title="Disabled field labels"
        description="Native and ARIA disabled fields use the same label and description contrast."
        code={`
          <CheckboxField value="email" disabled>
            <CheckboxLabel>Email</CheckboxLabel>
            <CheckboxDescription>Receive email updates.</CheckboxDescription>
          </CheckboxField>
          <CheckboxField value="messages" aria-disabled>
            <CheckboxLabel>Messages</CheckboxLabel>
            <CheckboxDescription>Receive message updates.</CheckboxDescription>
          </CheckboxField>
        `}
      >
        <CheckboxField value="email" disabled>
          <CheckboxLabel>Email</CheckboxLabel>
          <CheckboxDescription>Receive email updates.</CheckboxDescription>
        </CheckboxField>
        <CheckboxField value="messages" aria-disabled>
          <CheckboxLabel>Messages</CheckboxLabel>
          <CheckboxDescription>Receive message updates.</CheckboxDescription>
        </CheckboxField>
      </Example>
      {/* https://github.com/ariakit/ariakit/issues/7869 */}
      <Example
        title="Disabled choices in colored text"
        description="A field or card that only its input disables keeps the dimmed text and icon inside an adaptive text color."
        code={`
          <div className="grid gap-2">
            <Text $text="danger" className="grid gap-2">
              <CheckboxField value="archive">
                <CheckboxLabel>Archive project</CheckboxLabel>
                <CheckboxDescription>…</CheckboxDescription>
              </CheckboxField>
              <CheckboxField value="transfer" aria-disabled>
                <CheckboxLabel>Transfer project</CheckboxLabel>
                <CheckboxDescription>…</CheckboxDescription>
              </CheckboxField>
              <fieldset disabled className="grid">
                <CheckboxField value="delete">
                  <CheckboxLabel>Delete project</CheckboxLabel>
                  <CheckboxDescription>…</CheckboxDescription>
                </CheckboxField>
              </fieldset>
              <CheckboxCard value="backups" aria-disabled>
                <CheckboxCardSlot><IconTrash aria-hidden /></CheckboxCardSlot>
                <CheckboxCardContent>
                  <CheckboxCardLabel>Delete backups</CheckboxCardLabel>
                  <CheckboxCardDescription>…</CheckboxCardDescription>
                </CheckboxCardContent>
              </CheckboxCard>
            </Text>
            <CheckboxField value="members" $text="danger" aria-disabled>
              <CheckboxLabel>Remove members</CheckboxLabel>
              <CheckboxDescription>…</CheckboxDescription>
            </CheckboxField>
          </div>
        `}
      >
        <div className="grid w-full gap-2">
          <Text $text="danger" className="grid gap-2">
            {/* The enabled field shows the color that the others must drop. */}
            <CheckboxField value="archive">
              <CheckboxLabel>Archive project</CheckboxLabel>
              <CheckboxDescription>Hide it from the team</CheckboxDescription>
            </CheckboxField>
            <CheckboxField value="transfer" aria-disabled>
              <CheckboxLabel>Transfer project</CheckboxLabel>
              <CheckboxDescription>
                Only owners can transfer
              </CheckboxDescription>
            </CheckboxField>
            <fieldset disabled className="grid">
              <CheckboxField value="delete">
                <CheckboxLabel>Delete project</CheckboxLabel>
                <CheckboxDescription>
                  Only owners can delete
                </CheckboxDescription>
              </CheckboxField>
            </fieldset>
            <CheckboxCard value="backups" aria-disabled>
              <CheckboxCardSlot>
                <IconTrash aria-hidden />
              </CheckboxCardSlot>
              <CheckboxCardContent>
                <CheckboxCardLabel>Delete backups</CheckboxCardLabel>
                <CheckboxCardDescription>
                  Only owners can delete
                </CheckboxCardDescription>
              </CheckboxCardContent>
            </CheckboxCard>
          </Text>
          {/* The field sets the color on itself. */}
          <CheckboxField value="members" $text="danger" aria-disabled>
            <CheckboxLabel>Remove members</CheckboxLabel>
            <CheckboxDescription>Only owners can remove</CheckboxDescription>
          </CheckboxField>
        </div>
      </Example>

      <Example
        title="Tint and solid badges in box slots"
        description="A badge fills a box slot at the end of the card, with the same space at the end and at the top."
        code={`
          <CheckboxCard value="pro">
            <CheckboxCardLabel>Pro</CheckboxCardLabel>
            <CheckboxCardSlot $kind="box">
              <Badge $layer="success">Save 20%</Badge>
            </CheckboxCardSlot>
          </CheckboxCard>
          <CheckboxCard value="team">
            <CheckboxCardLabel>Team</CheckboxCardLabel>
            <CheckboxCardSlot $kind="box">
              <Badge $kind="solid" $round>3</Badge>
            </CheckboxCardSlot>
          </CheckboxCard>
        `}
      >
        <CheckboxCard value="pro">
          <CheckboxCardLabel>Pro</CheckboxCardLabel>
          <CheckboxCardSlot $kind="box">
            <Badge $layer="success">Save 20%</Badge>
          </CheckboxCardSlot>
        </CheckboxCard>
        <CheckboxCard value="team">
          <CheckboxCardLabel>Team</CheckboxCardLabel>
          <CheckboxCardSlot $kind="box">
            <Badge $kind="solid" $round>
              3
            </Badge>
          </CheckboxCardSlot>
        </CheckboxCard>
      </Example>

      <Example
        title="Custom cursor"
        description="A plain cursor utility replaces the pointer on a box or a row."
        code={`
          <Checkbox className="cursor-default" aria-label="Arrow box" />
          <CheckboxField className="cursor-default">
            <CheckboxLabel>Arrow row</CheckboxLabel>
          </CheckboxField>
        `}
      >
        <div className="flex flex-col gap-2">
          <Checkbox className="cursor-default" aria-label="Arrow box" />
          <CheckboxField className="cursor-default">
            <CheckboxLabel>Arrow row</CheckboxLabel>
          </CheckboxField>
        </div>
      </Example>

      <Example
        title="Joined segmented cards"
        description="Segmented cards for more than one choice share their lines. A cell whose input has keyboard focus keeps its ring above a checked or hovered neighbor."
        code={`
          <ButtonGroup
            aria-label="Text style"
            $kind="segmented"
            $layer="transparent"
            $gap={0}
          >
            <CheckboxCard value="bold" defaultChecked $kind="segmented" $layer="brand" $mix={20} $edgeWeight="normal" $borderType="border">
              <CheckboxCardLabel>Bold</CheckboxCardLabel>
            </CheckboxCard>
            <CheckboxCard value="italic" $kind="segmented" $layer="brand" $mix={20} $edgeWeight="normal" $borderType="border">
              <CheckboxCardLabel>Italic</CheckboxCardLabel>
            </CheckboxCard>
            <CheckboxCard value="underline" $kind="segmented" $layer="brand" $mix={20} $edgeWeight="normal" $borderType="border">
              <CheckboxCardLabel>Underline</CheckboxCardLabel>
            </CheckboxCard>
          </ButtonGroup>
        `}
      >
        <ButtonGroup
          aria-label="Text style"
          $kind="segmented"
          $layer="transparent"
          $gap={0}
        >
          {["Bold", "Italic", "Underline"].map((style, index) => (
            <CheckboxCard
              key={style}
              value={style.toLowerCase()}
              defaultChecked={index === 0}
              $kind="segmented"
              $layer="brand"
              $mix={20}
              $edgeWeight="normal"
              $borderType="border"
            >
              <CheckboxCardLabel>{style}</CheckboxCardLabel>
            </CheckboxCard>
          ))}
        </ButtonGroup>
      </Example>
    </ExampleGrid>
  );
}
