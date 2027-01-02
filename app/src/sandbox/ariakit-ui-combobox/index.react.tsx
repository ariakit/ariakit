/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Avatar } from "@ariakit/ui/components/avatar.ariakit.react";
import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  ComboboxDescription,
  ComboboxEmpty,
  ComboboxError,
  ComboboxField,
  ComboboxGroup,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemContent,
  ComboboxItemDescription,
  ComboboxItemLabel,
  ComboboxItemSlot,
  ComboboxLabel,
  ComboboxList,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxSelect,
  ComboboxSelectLabel,
  ComboboxSelectedValue,
} from "@ariakit/ui/components/combobox.ariakit.react";
import {
  Input,
  InputField,
  InputGroup,
  InputLabel,
  InputSlot,
} from "@ariakit/ui/components/input.ariakit.react";
import { Kbd } from "@ariakit/ui/components/kbd.ariakit.react";
import * as icons from "@tabler/icons-react";
import {
  Example,
  ExampleGrid,
  ExampleStage,
} from "#app/components/ariakit-ui-example.react.tsx";
import {
  SelectErrorThatClearsExample,
  StatusSelectExample,
  CountryComboboxExample,
  FieldBoundariesExample,
  SearchableSelectExample,
  ScrollableSearchExample,
  SelectPlaceholdersExample,
  openListProps,
} from "./combobox-examples.react.tsx";
import {
  ConditionalContent,
  CustomSelectionIcons,
  GroupsWithSizer,
  ItemHighlight,
  OptionalProps,
  SelectContent,
} from "./combobox-fixtures-scenarios.react.tsx";

const startTimes = Array.from(
  { length: 24 },
  (_, hour) => `${String(hour).padStart(2, "0")}:00`,
);

function selectedCountLabel(value: string | readonly string[]) {
  if (typeof value === "string") return value;
  return `${value.length} ${value.length === 1 ? "label" : "labels"}`;
}

export default function ComboboxExamples() {
  return (
    <ExampleGrid>
      <Example
        title="Default"
        description="Type to filter the countries. The first match completes inline, and a message shows when nothing matches."
        code={`
          <Combobox label="Destination">
            <ComboboxList>{options}</ComboboxList>
            {empty && <ComboboxEmpty aria-hidden />}
          </Combobox>
          <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
            {empty ? "No results found" : ""}
          </div>
        `}
      >
        <CountryComboboxExample />
      </Example>

      <Example
        title="Open suggestions"
        description="The list below its input, as wide as the input. The active item is highlighted while the input has focus, and a disabled item is dimmed."
        code={`
          <ComboboxProvider open>
            <ComboboxLabel>Snack</ComboboxLabel>
            <ComboboxInput />
            <ComboboxPopover>
              <ComboboxItem value="Almonds" />
              <ComboboxItem value="Cashews" />
              <ComboboxItem value="Pistachios" />
              <ComboboxItem value="Walnuts" disabled />
            </ComboboxPopover>
          </ComboboxProvider>
        `}
      >
        <ExampleStage anchor="start" height={62}>
          <ComboboxProvider open defaultActiveId="snack-cashews">
            <div className="flex w-full flex-col items-start gap-2">
              <ComboboxLabel>Snack</ComboboxLabel>
              <ComboboxInput placeholder="Search snacks" />
            </div>
            <ComboboxPopover {...openListProps}>
              <ComboboxItem value="Almonds" />
              <ComboboxItem id="snack-cashews" value="Cashews" />
              <ComboboxItem value="Pistachios" />
              <ComboboxItem value="Walnuts" disabled />
            </ComboboxPopover>
          </ComboboxProvider>
        </ExampleStage>
      </Example>

      <Example
        title="Disabled active option"
        description="A disabled option that stays focusable keeps the highlight while it is the active item and the input has focus."
        code={`
          <ComboboxProvider open>
            <ComboboxLabel>Nut butter</ComboboxLabel>
            <ComboboxInput />
            <ComboboxPopover>
              <ComboboxItem value="Almond" />
              <ComboboxItem value="Peanut" disabled accessibleWhenDisabled />
              <ComboboxItem value="Hazelnut" disabled />
            </ComboboxPopover>
          </ComboboxProvider>
        `}
      >
        <ExampleStage anchor="start" height={50}>
          <ComboboxProvider open defaultActiveId="nut-butter-peanut">
            <div className="flex w-full flex-col items-start gap-2">
              <ComboboxLabel>Nut butter</ComboboxLabel>
              <ComboboxInput placeholder="Search nut butters" />
            </div>
            <ComboboxPopover {...openListProps}>
              <ComboboxItem value="Almond" />
              <ComboboxItem
                id="nut-butter-peanut"
                value="Peanut"
                disabled
                accessibleWhenDisabled
              />
              <ComboboxItem value="Hazelnut" disabled />
            </ComboboxPopover>
          </ComboboxProvider>
        </ExampleStage>
      </Example>

      <Example
        title="Groups"
        description="Suggestions in labeled groups. A group label is small, muted text above its items."
        code={`
          <ComboboxProvider open>
            <ComboboxLabel>Find records</ComboboxLabel>
            <ComboboxInput />
            <ComboboxPopover>
              <ComboboxGroup>
                <ComboboxItem value="Emma Johnson" />
                <ComboboxItem value="Liam Carter" />
              </ComboboxGroup>
              <ComboboxGroup>
                <ComboboxItem value="annual_report.pdf" />
                <ComboboxItem value="team_photo.jpg" />
              </ComboboxGroup>
            </ComboboxPopover>
          </ComboboxProvider>
        `}
      >
        <ExampleStage anchor="start" height={82}>
          <ComboboxProvider open>
            <div className="flex w-full flex-col items-start gap-2">
              <ComboboxLabel>Find records</ComboboxLabel>
              <ComboboxInput placeholder="Search records" />
            </div>
            <ComboboxPopover {...openListProps}>
              <ComboboxGroup label="Members">
                <ComboboxItem value="Emma Johnson" />
                <ComboboxItem value="Liam Carter" />
              </ComboboxGroup>
              <ComboboxGroup label="Files">
                <ComboboxItem value="annual_report.pdf" />
                <ComboboxItem value="team_photo.jpg" />
              </ComboboxGroup>
            </ComboboxPopover>
          </ComboboxProvider>
        </ExampleStage>
      </Example>

      <Example
        title="Custom items"
        description="Rows with an avatar, a name and an email. The list is as wide as the input, so a long email is truncated."
        code={`
          <ComboboxProvider open>
            <ComboboxLabel>Member</ComboboxLabel>
            <ComboboxInput />
            <ComboboxPopover>
              <ComboboxItem value="Ava Thompson">
                <ComboboxItemSlot $kind="box" $rowSpan={2}><Avatar $layer="brand" $contrast>AT</Avatar></ComboboxItemSlot>
                <ComboboxItemContent>
                  <ComboboxItemLabel>Ava Thompson</ComboboxItemLabel>
                  <ComboboxItemDescription>ava@example.com</ComboboxItemDescription>
                </ComboboxItemContent>
              </ComboboxItem>
              <ComboboxItem value="Noah Patel">
                <ComboboxItemSlot $kind="box" $rowSpan={2}><Avatar>NP</Avatar></ComboboxItemSlot>
                <ComboboxItemContent>
                  <ComboboxItemLabel>Noah Patel</ComboboxItemLabel>
                  <ComboboxItemDescription>…</ComboboxItemDescription>
                </ComboboxItemContent>
              </ComboboxItem>
            </ComboboxPopover>
          </ComboboxProvider>
        `}
      >
        <ExampleStage anchor="start" height={56}>
          <ComboboxProvider open>
            <div className="flex w-full flex-col items-start gap-2">
              <ComboboxLabel>Member</ComboboxLabel>
              <ComboboxInput placeholder="Search members" className="w-64" />
            </div>
            <ComboboxPopover {...openListProps} sameWidth>
              <ComboboxItem value="Ava Thompson">
                <ComboboxItemSlot $kind="box" $rowSpan={2}>
                  <Avatar $layer="brand" $contrast>
                    AT
                  </Avatar>
                </ComboboxItemSlot>
                <ComboboxItemContent>
                  <ComboboxItemLabel>Ava Thompson</ComboboxItemLabel>
                  <ComboboxItemDescription>
                    ava@example.com
                  </ComboboxItemDescription>
                </ComboboxItemContent>
              </ComboboxItem>
              <ComboboxItem value="Noah Patel">
                <ComboboxItemSlot $kind="box" $rowSpan={2}>
                  <Avatar>NP</Avatar>
                </ComboboxItemSlot>
                <ComboboxItemContent>
                  <ComboboxItemLabel>Noah Patel</ComboboxItemLabel>
                  <ComboboxItemDescription>
                    noah.patel.engineering@example.com
                  </ComboboxItemDescription>
                </ComboboxItemContent>
              </ComboboxItem>
            </ComboboxPopover>
          </ComboboxProvider>
        </ExampleStage>
      </Example>

      <Example
        title="Command items"
        description="Rows with a leading icon and a trailing shortcut or badge. The shortcut is hidden from the option name, and aria-keyshortcuts announces it."
        code={`
          <ComboboxProvider open>
            <ComboboxLabel>Command</ComboboxLabel>
            <ComboboxInput />
            <ComboboxPopover>
              <ComboboxItem value="New file">
                <ComboboxItemSlot>
                  <IconFilePlus aria-hidden />
                </ComboboxItemSlot>
                <ComboboxItemContent>
                  <ComboboxItemLabel>New file</ComboboxItemLabel>
                </ComboboxItemContent>
                <ComboboxItemSlot $kind="text">
                  <Kbd>⌘N</Kbd>
                </ComboboxItemSlot>
              </ComboboxItem>
              <ComboboxItem value="Share">
                <ComboboxItemSlot>
                  <IconShare aria-hidden />
                </ComboboxItemSlot>
                <ComboboxItemContent>
                  <ComboboxItemLabel>Share</ComboboxItemLabel>
                </ComboboxItemContent>
                <ComboboxItemSlot $kind="box">
                  <Badge $kind="solid">New</Badge>
                </ComboboxItemSlot>
              </ComboboxItem>
            </ComboboxPopover>
          </ComboboxProvider>
        `}
      >
        <ExampleStage anchor="start" height={44}>
          <ComboboxProvider open>
            <div className="flex w-full flex-col items-start gap-2">
              <ComboboxLabel>Command</ComboboxLabel>
              <ComboboxInput placeholder="Type a command" />
            </div>
            <ComboboxPopover {...openListProps}>
              <ComboboxItem value="New file" aria-keyshortcuts="Meta+N">
                <ComboboxItemSlot>
                  <icons.IconFilePlus aria-hidden />
                </ComboboxItemSlot>
                <ComboboxItemContent>
                  <ComboboxItemLabel>New file</ComboboxItemLabel>
                </ComboboxItemContent>
                <ComboboxItemSlot $kind="text" aria-hidden>
                  <Kbd>⌘N</Kbd>
                </ComboboxItemSlot>
              </ComboboxItem>
              <ComboboxItem value="Share">
                <ComboboxItemSlot>
                  <icons.IconShare aria-hidden />
                </ComboboxItemSlot>
                <ComboboxItemContent>
                  <ComboboxItemLabel>Share</ComboboxItemLabel>
                </ComboboxItemContent>
                <ComboboxItemSlot $kind="box">
                  <Badge $kind="solid">New</Badge>
                </ComboboxItemSlot>
              </ComboboxItem>
            </ComboboxPopover>
          </ComboboxProvider>
        </ExampleStage>
      </Example>

      <Example
        title="Empty state"
        description="The message sits outside the option list. The Default example announces filtering changes through a status region that stays mounted outside the popup."
        code={`
          <ComboboxProvider open>
            <ComboboxLabel>Ingredient</ComboboxLabel>
            <ComboboxInput />
            <ComboboxPopover>
              <ComboboxList />
              <ComboboxEmpty />
            </ComboboxPopover>
          </ComboboxProvider>
        `}
      >
        <ExampleStage anchor="start" height={36}>
          <ComboboxProvider open defaultInputValue="Saffron">
            <div className="flex w-full flex-col items-start gap-2">
              <ComboboxLabel>Ingredient</ComboboxLabel>
              <ComboboxInput />
            </div>
            <ComboboxPopover {...openListProps}>
              <ComboboxList />
              <ComboboxEmpty />
            </ComboboxPopover>
          </ComboboxProvider>
        </ExampleStage>
      </Example>

      <Example
        title="Default select"
        description="A select that shows the chosen value. It looks like the default button, so it has no surface at rest."
        code={`
          <ComboboxProvider defaultSelectedValue="Apple">
            <ComboboxSelectLabel>Favorite fruit</ComboboxSelectLabel>
            <ComboboxSelect />
            <ComboboxPopover>
              <ComboboxItem value="Apple" checkmark="before" />
              <ComboboxItem value="Banana" checkmark="before" />
              <ComboboxItem value="Cherry" checkmark="before" />
            </ComboboxPopover>
          </ComboboxProvider>
        `}
      >
        <div className="flex flex-col items-start gap-2">
          <ComboboxProvider defaultSelectedValue="Apple">
            <ComboboxSelectLabel>Favorite fruit</ComboboxSelectLabel>
            <ComboboxSelect />
            <ComboboxPopover unmountOnHide>
              <ComboboxItem value="Apple" checkmark="before" />
              <ComboboxItem value="Banana" checkmark="before" />
              <ComboboxItem value="Cherry" checkmark="before" />
            </ComboboxPopover>
          </ComboboxProvider>
        </div>
      </Example>

      <Example
        title="Open select"
        description="The list below its button. A check marks the selected item, and a disabled item is dimmed."
        code={`
          <ComboboxProvider open>
            <ComboboxField>
              <ComboboxSelectLabel>Dessert</ComboboxSelectLabel>
              <ComboboxSelect />
            </ComboboxField>
            <ComboboxPopover>
              <ComboboxItem checkmark="before" value="Brownie" />
              <ComboboxItem checkmark="before" value="Cheesecake" />
              <ComboboxItem checkmark="before" value="Tiramisu" />
              <ComboboxItem checkmark="before" value="Sold-out macaron" disabled />
            </ComboboxPopover>
          </ComboboxProvider>
        `}
      >
        <ExampleStage anchor="start" height={62}>
          <ComboboxProvider open defaultSelectedValue="Cheesecake">
            <ComboboxField className="w-full items-start">
              <ComboboxSelectLabel>Dessert</ComboboxSelectLabel>
              <ComboboxSelect />
            </ComboboxField>
            <ComboboxPopover {...openListProps}>
              <ComboboxItem checkmark="before" value="Brownie" />
              <ComboboxItem checkmark="before" value="Cheesecake" />
              <ComboboxItem checkmark="before" value="Tiramisu" />
              <ComboboxItem
                checkmark="before"
                value="Sold-out macaron"
                disabled
              />
            </ComboboxPopover>
          </ComboboxProvider>
        </ExampleStage>
      </Example>

      <Example
        title="In a form"
        description="A select below a text input, with the same look and height. Its list is at least as wide as its button."
        code={`
          <InputField>
            <InputLabel htmlFor="name">Full name</InputLabel>
            <Input id="name" />
          </InputField>
          <ComboboxProvider open>
            <ComboboxField>
              <ComboboxSelectLabel>Country</ComboboxSelectLabel>
              <ComboboxSelect />
            </ComboboxField>
            <ComboboxPopover>
              <ComboboxItem checkmark="before" value="Ireland" />
              <ComboboxItem checkmark="before" value="Portugal" />
              <ComboboxItem checkmark="before" value="United Kingdom" />
            </ComboboxPopover>
          </ComboboxProvider>
        `}
      >
        <ExampleStage anchor="start" height={76}>
          <div className="grid w-full content-start gap-4">
            <InputField>
              <InputLabel htmlFor="select-form-name">Full name</InputLabel>
              <Input id="select-form-name" defaultValue="Marta Oliveira" />
            </InputField>
            <ComboboxProvider open defaultSelectedValue="United Kingdom">
              <ComboboxField>
                <ComboboxSelectLabel>Country</ComboboxSelectLabel>
                <ComboboxSelect className="w-full" />
              </ComboboxField>
              <ComboboxPopover {...openListProps}>
                <ComboboxItem checkmark="before" value="Ireland" />
                <ComboboxItem checkmark="before" value="Portugal" />
                <ComboboxItem checkmark="before" value="United Kingdom" />
              </ComboboxPopover>
            </ComboboxProvider>
          </div>
        </ExampleStage>
      </Example>

      <Example
        title="Rich items"
        description="Items with a label and a description. In the disabled item, the description dims with the label."
        code={`
          <ComboboxProvider open>
            <ComboboxField>
              <ComboboxSelectLabel>Plan</ComboboxSelectLabel>
              <ComboboxSelect />
            </ComboboxField>
            <ComboboxPopover>
              <ComboboxItem checkmark="before" value="Starter">
                <ComboboxItemContent>
                  <ComboboxItemLabel>Starter</ComboboxItemLabel>
                  <ComboboxItemDescription>…</ComboboxItemDescription>
                </ComboboxItemContent>
              </ComboboxItem>
              <ComboboxItem checkmark="before" value="Team">
                <ComboboxItemContent>
                  <ComboboxItemLabel>Team</ComboboxItemLabel>
                  <ComboboxItemDescription>…</ComboboxItemDescription>
                </ComboboxItemContent>
              </ComboboxItem>
              <ComboboxItem checkmark="before" value="Enterprise" disabled>
                <ComboboxItemContent>
                  <ComboboxItemLabel>Enterprise</ComboboxItemLabel>
                  <ComboboxItemDescription>…</ComboboxItemDescription>
                </ComboboxItemContent>
              </ComboboxItem>
            </ComboboxPopover>
          </ComboboxProvider>
        `}
      >
        <ExampleStage anchor="start" height={70}>
          <ComboboxProvider open defaultSelectedValue="Team">
            <ComboboxField className="w-full items-start">
              <ComboboxSelectLabel>Plan</ComboboxSelectLabel>
              <ComboboxSelect />
            </ComboboxField>
            <ComboboxPopover {...openListProps}>
              <ComboboxItem checkmark="before" value="Starter">
                <ComboboxItemContent>
                  <ComboboxItemLabel>Starter</ComboboxItemLabel>
                  <ComboboxItemDescription>
                    One project and community support
                  </ComboboxItemDescription>
                </ComboboxItemContent>
              </ComboboxItem>
              <ComboboxItem checkmark="before" value="Team">
                <ComboboxItemContent>
                  <ComboboxItemLabel>Team</ComboboxItemLabel>
                  <ComboboxItemDescription>
                    Unlimited projects and email support
                  </ComboboxItemDescription>
                </ComboboxItemContent>
              </ComboboxItem>
              <ComboboxItem checkmark="before" value="Enterprise" disabled>
                <ComboboxItemContent>
                  <ComboboxItemLabel>Enterprise</ComboboxItemLabel>
                  <ComboboxItemDescription>
                    Contact sales to turn it on
                  </ComboboxItemDescription>
                </ComboboxItemContent>
              </ComboboxItem>
            </ComboboxPopover>
          </ComboboxProvider>
        </ExampleStage>
      </Example>

      <Example
        title="Icons"
        description="An icon on the button and on each item, with the check after the label."
        code={`
          <ComboboxProvider open>
            <ComboboxField>
              <ComboboxSelectLabel>Framework</ComboboxSelectLabel>
              <ComboboxSelect icon={<IconAtom aria-hidden />} />
            </ComboboxField>
            <ComboboxPopover>
              <ComboboxItem value="React" icon={<IconAtom aria-hidden />} checkmark="after" />
              <ComboboxItem value="Solid" icon={<IconHexagon aria-hidden />} checkmark="after" />
              <ComboboxItem value="Vue" icon={<IconTriangle aria-hidden />} checkmark="after" />
              <ComboboxItem value="Svelte" icon={<IconFlame aria-hidden />} checkmark="after" disabled />
            </ComboboxPopover>
          </ComboboxProvider>
        `}
      >
        <ExampleStage anchor="start" height={62}>
          <ComboboxProvider open defaultSelectedValue="React">
            <ComboboxField className="w-full items-start">
              <ComboboxSelectLabel>Framework</ComboboxSelectLabel>
              <ComboboxSelect icon={<icons.IconAtom aria-hidden />} />
            </ComboboxField>
            <ComboboxPopover {...openListProps}>
              <ComboboxItem
                value="React"
                icon={<icons.IconAtom aria-hidden />}
                checkmark="after"
              />
              <ComboboxItem
                value="Solid"
                icon={<icons.IconHexagon aria-hidden />}
                checkmark="after"
              />
              <ComboboxItem
                value="Vue"
                icon={<icons.IconTriangle aria-hidden />}
                checkmark="after"
              />
              <ComboboxItem
                value="Svelte"
                icon={<icons.IconFlame aria-hidden />}
                checkmark="after"
                disabled
              />
            </ComboboxPopover>
          </ComboboxProvider>
        </ExampleStage>
      </Example>

      <Example
        title="Filled select"
        description="A select with the fill of a neutral button."
        code={`
          <ComboboxSelect $lightnessPush />
        `}
      >
        <div className="flex flex-col items-start gap-2">
          <ComboboxProvider defaultSelectedValue="Medium">
            <ComboboxSelectLabel>Size</ComboboxSelectLabel>
            <ComboboxSelect $lightnessPush />
            <ComboboxPopover>
              <ComboboxItem value="Small" checkmark="before" />
              <ComboboxItem value="Medium" checkmark="before" />
              <ComboboxItem value="Large" checkmark="before" />
            </ComboboxPopover>
          </ComboboxProvider>
        </div>
      </Example>

      <Example
        title="Select in a toolbar"
        description="A select between two buttons. All three have the same look and height."
        code={`
          <ButtonGroup>
            <Button>Refresh</Button>
            <ComboboxSelect aria-label="View" />
            <Button>Export</Button>
          </ButtonGroup>
        `}
      >
        <ComboboxProvider defaultSelectedValue="Board">
          <ButtonGroup aria-label="Project tools">
            <Button>Refresh</Button>
            <ComboboxSelect aria-label="View" />
            <Button>Export</Button>
          </ButtonGroup>
          <ComboboxPopover>
            <ComboboxItem value="Board" checkmark="before" />
            <ComboboxItem value="List" checkmark="before" />
            <ComboboxItem value="Timeline" checkmark="before" />
          </ComboboxPopover>
        </ComboboxProvider>
      </Example>

      <Example
        title="Chevron first"
        description="The chevron starts the row, and the icon moves after the value."
        code={`
          <ComboboxSelect chevron="before" icon={<IconStack2 aria-hidden />} />
        `}
      >
        <div className="flex flex-col items-start gap-2">
          <ComboboxProvider defaultSelectedValue="Status">
            <ComboboxSelectLabel>Group by</ComboboxSelectLabel>
            <ComboboxSelect
              chevron="before"
              icon={<icons.IconStack2 aria-hidden />}
            />
            <ComboboxPopover>
              <ComboboxItem value="Status" checkmark="before" />
              <ComboboxItem value="Owner" checkmark="before" />
              <ComboboxItem value="Priority" checkmark="before" />
            </ComboboxPopover>
          </ComboboxProvider>
        </div>
      </Example>

      <Example
        title="Without chevron"
        description="A select with no chevron. A leading icon still shows that the control opens a list."
        code={`
          <ComboboxSelect chevron={false} icon={<IconArrowsSort aria-hidden />} />
        `}
      >
        <div className="flex flex-col items-start gap-2">
          <ComboboxProvider defaultSelectedValue="Newest">
            <ComboboxSelectLabel>Sort by</ComboboxSelectLabel>
            <ComboboxSelect
              chevron={false}
              icon={<icons.IconArrowsSort aria-hidden />}
            />
            <ComboboxPopover>
              <ComboboxItem value="Newest" checkmark="before" />
              <ComboboxItem value="Oldest" checkmark="before" />
              <ComboboxItem value="Name" checkmark="before" />
            </ComboboxPopover>
          </ComboboxProvider>
        </div>
      </Example>

      <Example
        title="Placeholder"
        description="An empty value shows a prompt with placeholder ink until the user picks an item. Set the provider's defaultSelectedValue to an empty string to prevent the first item from being selected automatically."
        code={`
          <ComboboxProvider defaultSelectedValue="">
            <ComboboxField>
              <ComboboxSelectLabel>Shipping region</ComboboxSelectLabel>
              <ComboboxSelect placeholder="Choose a region" />
            </ComboboxField>
            <ComboboxPopover unmountOnHide>
              <ComboboxItem value="Europe" checkmark="before" />
              <ComboboxItem value="North America" checkmark="before" />
              <ComboboxItem value="Asia" checkmark="before" />
            </ComboboxPopover>
          </ComboboxProvider>
        `}
      >
        <div className="flex flex-col items-start gap-2">
          <ComboboxProvider defaultSelectedValue="">
            <ComboboxField className="items-start">
              <ComboboxSelectLabel>Shipping region</ComboboxSelectLabel>
              <ComboboxSelect placeholder="Choose a region" />
            </ComboboxField>
            <ComboboxPopover unmountOnHide>
              <ComboboxItem value="Europe" checkmark="before" />
              <ComboboxItem value="North America" checkmark="before" />
              <ComboboxItem value="Asia" checkmark="before" />
            </ComboboxPopover>
          </ComboboxProvider>
          <SelectPlaceholdersExample />
        </div>
      </Example>

      <Example
        title="Status select"
        description="The color of the select follows the selected status."
        code={`
          <ComboboxProvider>
            <ComboboxSelectLabel>Review status</ComboboxSelectLabel>
            <ComboboxSelect $layer="brand" />
            <ComboboxPopover>
              <ComboboxItem checkmark="before" value="Draft" />
              <ComboboxItem checkmark="before" value="In review" />
              <ComboboxItem checkmark="before" value="Published" />
              <ComboboxItem checkmark="before" value="Archived" />
            </ComboboxPopover>
          </ComboboxProvider>
        `}
      >
        <StatusSelectExample />
      </Example>

      <Example
        title="Disabled select"
        description="The value and the chevron are dimmed, and hover and press do nothing."
        code={`
          <ComboboxSelect disabled />
        `}
      >
        <div className="flex flex-col items-start gap-2">
          <ComboboxProvider defaultSelectedValue="Yearly">
            <ComboboxSelectLabel>Billing cycle</ComboboxSelectLabel>
            <ComboboxSelect disabled />
            <ComboboxPopover>
              <ComboboxItem value="Monthly" checkmark="before" />
              <ComboboxItem value="Yearly" checkmark="before" />
            </ComboboxPopover>
          </ComboboxProvider>
        </div>
      </Example>

      <Example
        title="Select fields"
        description="An invalid select in a field shows the danger edge above its error. A select with a colored edge shows the color at full strength. A disabled select dims the label and the hint of its field."
        code={`
          <ComboboxField>
            <ComboboxSelectLabel>Delivery country</ComboboxSelectLabel>
            <ComboboxSelect aria-invalid aria-describedby="country-error" />
            <ComboboxError id="country-error">Choose a country.</ComboboxError>
          </ComboboxField>
          <ComboboxField>
            <ComboboxSelectLabel>Account status</ComboboxSelectLabel>
            <ComboboxSelect $edge="success" aria-describedby="status-hint" />
            <ComboboxDescription id="status-hint" $text="success">…</ComboboxDescription>
          </ComboboxField>
          <ComboboxField>
            <ComboboxSelectLabel>Renewal period</ComboboxSelectLabel>
            <ComboboxSelect disabled aria-describedby="cycle-hint" />
            <ComboboxDescription id="cycle-hint">…</ComboboxDescription>
          </ComboboxField>
        `}
      >
        <div className="grid w-full gap-4">
          <ComboboxProvider defaultSelectedValue="">
            <ComboboxField>
              <ComboboxSelectLabel>Delivery country</ComboboxSelectLabel>
              <ComboboxSelect
                placeholder="Choose a country"
                aria-invalid
                aria-describedby="select-field-country-error"
                className="w-full"
              />
              <ComboboxError id="select-field-country-error">
                Choose a country.
              </ComboboxError>
            </ComboboxField>
            <ComboboxPopover>
              <ComboboxItem value="Ireland" checkmark="before" />
              <ComboboxItem value="Portugal" checkmark="before" />
            </ComboboxPopover>
          </ComboboxProvider>
          <ComboboxProvider defaultSelectedValue="Active">
            <ComboboxField>
              <ComboboxSelectLabel>Account status</ComboboxSelectLabel>
              <ComboboxSelect
                $edge="success"
                aria-describedby="select-field-status-hint"
                className="w-full"
              />
              <ComboboxDescription
                id="select-field-status-hint"
                $text="success"
              >
                The account is active.
              </ComboboxDescription>
            </ComboboxField>
            <ComboboxPopover>
              <ComboboxItem value="Active" checkmark="before" />
              <ComboboxItem value="Paused" checkmark="before" />
            </ComboboxPopover>
          </ComboboxProvider>
          <ComboboxProvider defaultSelectedValue="Yearly">
            <ComboboxField>
              <ComboboxSelectLabel>Renewal period</ComboboxSelectLabel>
              <ComboboxSelect
                disabled
                aria-describedby="select-field-cycle-hint"
                className="w-full"
              />
              <ComboboxDescription id="select-field-cycle-hint">
                Your plan sets the renewal period.
              </ComboboxDescription>
            </ComboboxField>
            <ComboboxPopover>
              <ComboboxItem value="Monthly" checkmark="before" />
              <ComboboxItem value="Yearly" checkmark="before" />
            </ComboboxPopover>
          </ComboboxProvider>
        </div>
      </Example>

      <Example
        title="Select error with another icon"
        description="A lock icon replaces the alert icon of a select error. The icon has a label, but the error hides its icon from screen readers, so the select reads only the error text."
        code={`
          <ComboboxError icon={<IconLock aria-label="Locked" />}>…</ComboboxError>
        `}
      >
        <ComboboxProvider defaultSelectedValue="Free">
          <ComboboxField className="w-full">
            <ComboboxSelectLabel>Billing plan</ComboboxSelectLabel>
            <ComboboxSelect
              aria-invalid
              aria-describedby="select-error-icon-error"
              className="w-full"
            />
            <ComboboxError
              id="select-error-icon-error"
              icon={<icons.IconLock aria-label="Locked" />}
            >
              Only an owner can change the plan.
            </ComboboxError>
          </ComboboxField>
          <ComboboxPopover>
            <ComboboxItem value="Free" checkmark="before" />
            <ComboboxItem value="Team" checkmark="before" />
          </ComboboxPopover>
        </ComboboxProvider>
      </Example>

      <Example
        title="Select error without an icon"
        description="A select error with its icon removed starts at the same edge as the hint below it."
        code={`
          <ComboboxError icon={false}>…</ComboboxError>
          <ComboboxDescription>…</ComboboxDescription>
        `}
      >
        <ComboboxProvider defaultSelectedValue="Weekly">
          <ComboboxField className="w-full">
            <ComboboxSelectLabel>Report frequency</ComboboxSelectLabel>
            <ComboboxSelect
              aria-invalid
              aria-describedby="select-error-no-icon-error select-error-no-icon-hint"
              className="w-full"
            />
            <ComboboxError id="select-error-no-icon-error" icon={false}>
              Weekly reports need a team plan.
            </ComboboxError>
            <ComboboxDescription id="select-error-no-icon-hint">
              Reports go to every admin.
            </ComboboxDescription>
          </ComboboxField>
          <ComboboxPopover>
            <ComboboxItem value="Weekly" checkmark="before" />
            <ComboboxItem value="Monthly" checkmark="before" />
          </ComboboxPopover>
        </ComboboxProvider>
      </Example>

      <Example
        title="Select error that clears"
        description="The error of a select stays in place and holds an empty string once a country is chosen. The icon goes away with the text."
        code={`
          <ComboboxError>{invalid ? "Choose the country…" : ""}</ComboboxError>
        `}
      >
        <SelectErrorThatClearsExample />
      </Example>

      <Example
        title="Select in a field group"
        description="A country code select in a slot before a phone number. While the select is invalid, the group shows the danger edge. A group whose number is disabled while its select stays enabled keeps its enabled look. In a ComboboxField, the flat kind gives the select its button look back."
        code={`
          <InputGroup>
            <InputSlot $kind="box" $size="2xl">
              <ComboboxSelect aria-invalid $size="sm" />
            </InputSlot>
            <Input type="tel" />
          </InputGroup>
          <InputGroup>
            <InputSlot $kind="box" $size="2xl">
              <ComboboxSelect $size="sm" />
            </InputSlot>
            <Input type="tel" disabled />
          </InputGroup>
          <ComboboxField>
            <ComboboxSelectLabel>Mobile country code</ComboboxSelectLabel>
            <InputGroup>
              <InputSlot $kind="box" $size="2xl">
                <ComboboxSelect $kind="flat" $size="sm" />
              </InputSlot>
              <Input type="tel" />
            </InputGroup>
          </ComboboxField>
        `}
      >
        <div className="grid w-full gap-4">
          <ComboboxProvider defaultSelectedValue="">
            <InputGroup className="w-full">
              <InputSlot $size="2xl" $kind="box">
                <ComboboxSelect
                  aria-label="Country code"
                  placeholder="Code"
                  aria-invalid
                  $size="sm"
                />
              </InputSlot>
              <Input
                aria-label="Phone number"
                type="tel"
                defaultValue="20 7946 0000"
              />
            </InputGroup>
            <ComboboxPopover>
              <ComboboxItem value="+44" checkmark="before" />
              <ComboboxItem value="+351" checkmark="before" />
            </ComboboxPopover>
          </ComboboxProvider>
          <ComboboxProvider defaultSelectedValue="+44">
            <InputGroup className="w-full">
              <InputSlot $size="2xl" $kind="box">
                <ComboboxSelect aria-label="Fax country code" $size="sm" />
              </InputSlot>
              <Input
                aria-label="Fax number"
                type="tel"
                defaultValue="20 7946 0001"
                disabled
              />
            </InputGroup>
            <ComboboxPopover>
              <ComboboxItem value="+44" checkmark="before" />
              <ComboboxItem value="+351" checkmark="before" />
            </ComboboxPopover>
          </ComboboxProvider>
          <ComboboxProvider defaultSelectedValue="+44">
            <ComboboxField>
              <ComboboxSelectLabel>Mobile country code</ComboboxSelectLabel>
              <InputGroup className="w-full">
                <InputSlot $size="2xl" $kind="box">
                  <ComboboxSelect $kind="flat" $size="sm" />
                </InputSlot>
                <Input
                  aria-label="Mobile number"
                  type="tel"
                  defaultValue="20 7946 0002"
                />
              </InputGroup>
            </ComboboxField>
            <ComboboxPopover>
              <ComboboxItem value="+44" checkmark="before" />
              <ComboboxItem value="+351" checkmark="before" />
            </ComboboxPopover>
          </ComboboxProvider>
        </div>
      </Example>

      <Example
        title="Multiple selection"
        description="An array value keeps more than one item. Each selected item has a check, and the button lists the selected values."
        code={`
          <ComboboxProvider open>
            <ComboboxField>
              <ComboboxSelectLabel>Toppings</ComboboxSelectLabel>
              <ComboboxSelect />
            </ComboboxField>
            <ComboboxPopover>
              <ComboboxItem checkmark="before" value="Cheese" />
              <ComboboxItem checkmark="before" value="Olives" />
              <ComboboxItem checkmark="before" value="Mushrooms" />
              <ComboboxItem checkmark="before" value="Peppers" />
            </ComboboxPopover>
          </ComboboxProvider>
        `}
      >
        <ExampleStage anchor="start" height={62}>
          <ComboboxProvider open defaultSelectedValue={["Cheese", "Olives"]}>
            <ComboboxField className="w-full items-start">
              <ComboboxSelectLabel>Toppings</ComboboxSelectLabel>
              <ComboboxSelect />
            </ComboboxField>
            <ComboboxPopover {...openListProps}>
              <ComboboxItem checkmark="before" value="Cheese" />
              <ComboboxItem checkmark="before" value="Olives" />
              <ComboboxItem checkmark="before" value="Mushrooms" />
              <ComboboxItem checkmark="before" value="Peppers" />
            </ComboboxPopover>
          </ComboboxProvider>
        </ExampleStage>
      </Example>

      <Example
        title="Selection count"
        description="A render function in ComboboxSelectedValue changes the text on the button, here to the number of selected items."
        code={`
          <ComboboxProvider defaultSelectedValue={["Bug", "Docs"]}>
            <ComboboxSelectLabel>Issue labels</ComboboxSelectLabel>
            <ComboboxSelect
              displayValue={
                <ComboboxSelectedValue>{selectedCountLabel}</ComboboxSelectedValue>
              }
            />
            <ComboboxPopover>
              <ComboboxItem checkmark="before" value="Bug" />
              <ComboboxItem checkmark="before" value="Docs" />
              <ComboboxItem checkmark="before" value="Feature" />
            </ComboboxPopover>
          </ComboboxProvider>
        `}
      >
        <div className="flex flex-col items-start gap-2">
          <ComboboxProvider defaultSelectedValue={["Bug", "Docs"]}>
            <ComboboxSelectLabel>Issue labels</ComboboxSelectLabel>
            <ComboboxSelect
              displayValue={
                <ComboboxSelectedValue>
                  {selectedCountLabel}
                </ComboboxSelectedValue>
              }
            />
            <ComboboxPopover>
              <ComboboxItem checkmark="before" value="Bug" />
              <ComboboxItem checkmark="before" value="Docs" />
              <ComboboxItem checkmark="before" value="Feature" />
            </ComboboxPopover>
          </ComboboxProvider>
        </div>
      </Example>

      <Example
        title="Searchable select"
        description="A search field above the items filters the list. A ComboboxList keeps the items in a listbox of their own, apart from the field."
        code={`
          <ComboboxProvider open>
            <ComboboxField>
              <ComboboxSelectLabel>Timezone</ComboboxSelectLabel>
              <ComboboxSelect />
            </ComboboxField>
            <ComboboxPopover>
              <ComboboxInput aria-label="Search timezones" />
              <ComboboxList>
                <ComboboxItem checkmark="before" value="UTC" />
                <ComboboxItem checkmark="before" value="Europe/London" />
              </ComboboxList>
            </ComboboxPopover>
          </ComboboxProvider>
        `}
      >
        <SearchableSelectExample />
      </Example>

      <Example
        title="Scrollable search"
        description="The list scrolls below the search field. The field stays visible while you move through the countries."
        code={`
          <ComboboxProvider open>
            <ComboboxField>
              <ComboboxSelectLabel>Shipping country</ComboboxSelectLabel>
              <ComboboxSelect />
            </ComboboxField>
            <ComboboxPopover>
              <ComboboxInput aria-label="Search shipping countries" />
              <ComboboxList>
                <ComboboxItem value="Argentina" checkmark="before" />
                <ComboboxItem value="Australia" checkmark="before" />
              </ComboboxList>
            </ComboboxPopover>
          </ComboboxProvider>
        `}
      >
        <ScrollableSearchExample />
      </Example>

      <Example
        title="Long list"
        description="A list taller than the height limit of the popover scrolls inside it. It has an item for every hour."
        code={`
          <ComboboxProvider open>
            <ComboboxField>
              <ComboboxSelectLabel>Start time</ComboboxSelectLabel>
              <ComboboxSelect />
            </ComboboxField>
            <ComboboxPopover>
              <ComboboxItem checkmark="before" value="00:00" />
              <ComboboxItem checkmark="before" value="01:00" />
              <ComboboxItem checkmark="before" value="02:00" />
            </ComboboxPopover>
          </ComboboxProvider>
        `}
      >
        <ExampleStage anchor="start" height={104}>
          <ComboboxProvider open defaultSelectedValue="02:00">
            <ComboboxField className="w-full items-start">
              <ComboboxSelectLabel>Start time</ComboboxSelectLabel>
              <ComboboxSelect />
            </ComboboxField>
            <ComboboxPopover {...openListProps}>
              {startTimes.map((time) => (
                <ComboboxItem checkmark="before" key={time} value={time} />
              ))}
            </ComboboxPopover>
          </ComboboxProvider>
        </ExampleStage>
      </Example>

      <Example
        title="Field boundaries"
        description="Labels inherit the layer's text color. Long options stay inside the available viewport width."
        code={`
          <Layer $layer="brand" render={<Text $text="danger" />}>
            <Combobox label="Long suggestion">…</Combobox>
            <ComboboxProvider defaultSelectedValue="Europe">
              <ComboboxSelectLabel>Long selection</ComboboxSelectLabel>
              <ComboboxSelect $kind="field" className="w-48" />
              <ComboboxPopover unmountOnHide>
                <ComboboxItem value="Europe" checkmark="before" />
                <ComboboxItem value="international-shipping-region-with-an-unbreakable-identifier" checkmark="before" />
              </ComboboxPopover>
            </ComboboxProvider>
          </Layer>
        `}
      >
        <FieldBoundariesExample />
      </Example>

      {/*
        Regression fixtures: Combobox and ComboboxSelect scenarios migrated from
        the combobox-item-highlight, combobox-select-content and
        input-combobox-optional-props sandboxes.
      */}
      {/* It spans the grid, like the full-width page it came from. */}
      <Example
        title="input-combobox-optional-props"
        description="Explicitly undefined optional props keep the defaults: an editable input, a combobox list in a portal, and the gutter and shift of both lists."
        wide
        code={`
          <Input />
          <Input render={<textarea />} />
          <Combobox>
            <ComboboxItem value="Alice" />
            <ComboboxItem value="Bob" />
          </Combobox>
          <ComboboxSelect />
        `}
      >
        <OptionalProps />
      </Example>

      <Example
        title="combobox-select-content"
        description="An undefined size keeps the default size, a supplied store drives the select, and a numeric zero stays content in the button and in an item."
        code={`
          <ComboboxSelect />
          <ComboboxSelect />
          <ComboboxSelect $size="lg" />
          <ComboboxSelect />
          <ComboboxProvider>
            <ComboboxSelectLabel>Unread messages</ComboboxSelectLabel>
            <ComboboxSelect>All</ComboboxSelect>
          </ComboboxProvider>
          <ComboboxProvider>
            <ComboboxSelectLabel>Open issues</ComboboxSelectLabel>
            <ComboboxSelect>0</ComboboxSelect>
            <ComboboxPopover>
              <ComboboxItem checkmark="before" value="no-issues">0</ComboboxItem>
            </ComboboxPopover>
          </ComboboxProvider>
        `}
      >
        <SelectContent />
      </Example>

      <Example
        title="combobox-select-content conditional content"
        description="False labels, icons and display values fall back or leave nothing behind, a zero icon stays, and explicit empty strings stay blank."
        code={`
          <ComboboxProvider>
            <ComboboxSelectLabel>Status filter</ComboboxSelectLabel>
            <ComboboxSelect chevron={false} />
            <ComboboxPopover>
              <ComboboxItem value="Open" checkmark={false} />
              <ComboboxItem value="Closed" checkmark={false} />
              <ComboboxItem value="No activity" checkmark={false} />
              <ComboboxItem value="Blank" checkmark={false} />
            </ComboboxPopover>
            <ComboboxSelect chevron={false} />
            <ComboboxSelect chevron={false} />
            <ComboboxSelect chevron={false} />
          </ComboboxProvider>
        `}
      >
        <ConditionalContent />
      </Example>

      <Example
        title="Custom selection icons"
        description="Custom icons and sizes on the trigger and selected items. Empty check slots keep the labels aligned."
        code={`
          <ComboboxSelectArrow $size="xl" style={{ width: 32, height: 24 }}>
            <IconSelector aria-hidden />
          </ComboboxSelectArrow>
          <ComboboxItemCheck $size="xl" style={{ width: 32, height: 24 }}>
            <IconCircleCheck aria-hidden />
          </ComboboxItemCheck>
        `}
      >
        <CustomSelectionIcons />
      </Example>

      <Example
        title="combobox-item-highlight"
        description="A static row with the $highlighted variant paints like the hovered option of a real list on the same lifted canvas."
        code={`
          <ak.ComboboxProvider>
            <ak.Combobox />
            <ak.ComboboxList>
              <ak.ComboboxItem>Reference highlight</ak.ComboboxItem>
              <ak.ComboboxItem>Reference rest</ak.ComboboxItem>
            </ak.ComboboxList>
          </ak.ComboboxProvider>
        `}
      >
        <ItemHighlight />
      </Example>

      <Example
        title="Groups with a sizer"
        description="A filter as wide as its value. The sizer keeps the popup at one width, and the first group still covers the top of the popup."
        code={`
          <ComboboxProvider selectedValue={topics} setSelectedValue={setTopics}>
            <ComboboxSelect displayValue={topics.join(", ") || "All topics"} />
            <ComboboxPopover>
              <ComboboxSelectSizer>Ceramics, Poetry, Weaving</ComboboxSelectSizer>
              <ComboboxGroup label="Crafts">…</ComboboxGroup>
              <ComboboxGroup label="Writing">…</ComboboxGroup>
            </ComboboxPopover>
          </ComboboxProvider>
        `}
      >
        <GroupsWithSizer />
      </Example>
    </ExampleGrid>
  );
}
