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
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  DisclosureButtonLabel,
  DisclosureButtonSlot,
} from "@ariakit/ui/components/disclosure.ariakit.react";
import type { DisclosureButtonLabelProps } from "@ariakit/ui/components/disclosure.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Heading,
  HeadingLevel,
} from "@ariakit/ui/components/heading.ariakit.react";
import {
  List,
  ListDisclosure,
  ListDisclosureButton,
  ListDisclosureContent,
  ListItem,
  ListItemMarker,
} from "@ariakit/ui/components/list.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";
import { IconWorld } from "@tabler/icons-react";
import { useState } from "react";
import {
  Example,
  ExampleGrid,
} from "#app/components/ariakit-ui-example.react.tsx";

// A photo taller than wide, which a box marker crops to its box.
const PORTRAIT_IMAGE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="60"><rect width="30" height="60" fill="#c2410c"/><circle cx="15" cy="26" r="9" fill="#fed7aa"/></svg>',
)}`;

function CustomLabel(props: DisclosureButtonLabelProps) {
  return <DisclosureButtonLabel {...props} />;
}

// Migrated from the list-disclosure-optional-button sandbox with the same
// props, markup and initial state.
function ListDisclosureOptionalButton() {
  const [headings, setHeadings] = useState(false);
  // A hidden heading supplies false; zero must still render a button label.
  return (
    <div className="grid gap-4">
      <label>
        <input
          type="checkbox"
          checked={headings}
          onChange={(event) => setHeadings(event.target.checked)}
        />
        Show task headings
      </label>
      <List ordered>
        <li>
          <ListDisclosure button={headings && "Project tasks"}>
            Review assigned issues
          </ListDisclosure>
        </li>
        <li>
          <ListDisclosure button={0}>No pending tasks</ListDisclosure>
        </li>
      </List>
    </div>
  );
}

// Every link row composes the same button. The class keeps the row's own
// layout: full width, text from the start, wrapping, and the list's font.
const linkRowClassName = "w-full justify-start font-normal text-wrap";

interface StatusMarkerProps {
  label?: string;
  description?: string;
}

// Passes its optional label and description on as is, so each marker gets an
// ARIA prop that is present but undefined.
function StatusMarker({ label, description }: StatusMarkerProps) {
  return (
    <span className="grid gap-2">
      <span className="flex items-center gap-2">
        <span className="relative inline-block size-[1lh]">
          <ListItemMarker checked aria-label={label} />
        </span>
        Approved
      </span>
      <span className="flex items-center gap-2">
        <span className="relative inline-block size-[1lh]">
          <ListItemMarker progress={0.5} aria-description={description} />
        </span>
        In review
      </span>
    </span>
  );
}

export default function ListExamples() {
  return (
    <ExampleGrid>
      <Example
        title="Default"
        description="An unordered list draws a dash beside each row. A row that wraps keeps its text clear of the marker column."
        stretch
        code={`
          <List>
            <ListItem>Pack the charger</ListItem>
            <ListItem>…</ListItem>
            <ListItem>Water the plants</ListItem>
          </List>
        `}
      >
        <List>
          <ListItem>Pack the charger</ListItem>
          <ListItem>
            Print the boarding pass and the hotel booking, and put both in the
            front pocket of the bag
          </ListItem>
          <ListItem>Water the plants</ListItem>
        </List>
      </Example>

      <Example
        title="Ordered rows"
        description="Inline rows get a numbered chip from the list counter and draw no guide."
        stretch
        code={`
          <List ordered>
            <ListItem>Preheat the oven</ListItem>
            <ListItem>Mix the dry ingredients</ListItem>
            <ListItem>Fold in the butter</ListItem>
          </List>
        `}
      >
        <List ordered>
          <ListItem>Preheat the oven</ListItem>
          <ListItem>Mix the dry ingredients</ListItem>
          <ListItem>Fold in the butter</ListItem>
        </List>
      </Example>

      <Example
        title="Start number"
        description="The native start attribute sets the first number, so a list can continue after other content."
        stretch
        code={`
          <List ordered start={3}>
            <ListItem>Bake for twenty minutes</ListItem>
            <ListItem>Let it cool</ListItem>
          </List>
        `}
      >
        <List ordered start={3}>
          <ListItem>Bake for twenty minutes</ListItem>
          <ListItem>Let it cool</ListItem>
        </List>
      </Example>

      <Example
        title="Bulleted rows"
        description="A small disc in the color of the dash."
        stretch
        code={`
          <List $marker="bullet">
            <ListItem>Keyboard shortcuts</ListItem>
            <ListItem>Screen reader support</ListItem>
            <ListItem>Right-to-left layouts</ListItem>
          </List>
        `}
      >
        <List $marker="bullet">
          <ListItem>Keyboard shortcuts</ListItem>
          <ListItem>Screen reader support</ListItem>
          <ListItem>Right-to-left layouts</ListItem>
        </List>
      </Example>

      <Example
        title="Rows without markers"
        description="With no marker, the rows keep no room for one, and a disclosure row starts its label where the other rows start their text."
        stretch
        code={`
          <List $marker="none">
            <ListItem>Keyboard shortcuts</ListItem>
            <ListItem>Screen reader support</ListItem>
            <li>
              <ListDisclosure button="Right-to-left layouts">…</ListDisclosure>
            </li>
          </List>
        `}
      >
        <List $marker="none">
          <ListItem>Keyboard shortcuts</ListItem>
          <ListItem>Screen reader support</ListItem>
          <li>
            <ListDisclosure button="Right-to-left layouts">
              <p>Logical properties place every part of the row.</p>
            </ListDisclosure>
          </li>
        </List>
      </Example>

      <Example
        title="Disclosure without a marker"
        description="A disclosure row in a list with tall markers can leave out its own marker. Its button shows none and keeps even inline padding, also as a pill with plain text."
        stretch
        code={`
          <List $markerSize={12}>
            <ListItem>Keyboard shortcuts</ListItem>
            <li>
              <ListDisclosure $marker={false} button={{ children: "Right-to-left layouts", indicator: "chevron-down-end" }}>
                …
              </ListDisclosure>
            </li>
            <li>
              <ListDisclosure $marker={false} button={<ListDisclosureButton $rounded="full" $border label={false} indicator={false}>Filters</ListDisclosureButton>}>
                …
              </ListDisclosure>
            </li>
          </List>
        `}
      >
        <List $markerSize={12}>
          <ListItem>Keyboard shortcuts</ListItem>
          <li>
            <ListDisclosure
              $marker={false}
              button={{
                children: "Right-to-left layouts",
                indicator: "chevron-down-end",
              }}
            >
              <p>Logical properties place every part of the row.</p>
            </ListDisclosure>
          </li>
          <li>
            <ListDisclosure
              $marker={false}
              button={
                <ListDisclosureButton
                  $rounded="full"
                  $border
                  label={false}
                  indicator={false}
                >
                  Filters
                </ListDisclosureButton>
              }
            >
              <p>Show only open orders from this week.</p>
            </ListDisclosure>
          </li>
        </List>
      </Example>

      <Example
        title="Unordered blocks"
        description="Paragraph children switch the list to blocks mode, with a larger gap and row padding. Dashes draw no guide."
        stretch
        code={`
          <List>
            <ListItem>
              Free shipping
              …
            </ListItem>
            <ListItem>
              Easy returns
              …
            </ListItem>
          </List>
        `}
      >
        <List>
          <ListItem>
            <p>
              <strong>Free shipping</strong>
            </p>
            <p>Orders over 50 dollars ship for free within the country.</p>
          </ListItem>
          <ListItem>
            <p>
              <strong>Easy returns</strong>
            </p>
            <p>Send any item back within 30 days of delivery.</p>
          </ListItem>
        </List>
      </Example>

      <Example
        title="Ordered steps"
        description="Ordered blocks draw a guide between the chips. The last row draws no guide."
        stretch
        code={`
          <List ordered>
            <ListItem>
              Install the package
              …
            </ListItem>
            <ListItem>
              Import the styles
              …
            </ListItem>
            <ListItem>
              Render a component
              …
            </ListItem>
          </List>
        `}
      >
        <List ordered>
          <ListItem>
            <p>
              <strong>Install the package</strong>
            </p>
            <p>Add it to the dependencies of the app.</p>
          </ListItem>
          <ListItem>
            <p>
              <strong>Import the styles</strong>
            </p>
            <p>Load the stylesheet once, at the root of the app.</p>
          </ListItem>
          <ListItem>
            <p>
              <strong>Render a component</strong>
            </p>
            <p>Start with a button and check it in both themes.</p>
          </ListItem>
        </List>
      </Example>

      <Example
        title="Steps without a guide"
        description="Turning the guide off keeps the blocks rhythm."
        stretch
        code={`
          <List ordered $guide={false}>
            <ListItem>
              Choose a plan
              …
            </ListItem>
            <ListItem>
              Invite your team
              …
            </ListItem>
          </List>
        `}
      >
        <List ordered $guide={false}>
          <ListItem>
            <p>
              <strong>Choose a plan</strong>
            </p>
            <p>Every plan starts with a free month.</p>
          </ListItem>
          <ListItem>
            <p>
              <strong>Invite your team</strong>
            </p>
            <p>Add people by email or share a link.</p>
          </ListItem>
        </List>
      </Example>

      <Example
        title="Sections"
        description="A heading child switches the list to sections mode, which takes priority over blocks mode."
        stretch
        code={`
          <List>
            <ListItem>
              <Heading>Account</Heading>
              …
            </ListItem>
            <ListItem>
              <Heading>Notifications</Heading>
              …
            </ListItem>
          </List>
        `}
      >
        <List>
          <ListItem>
            <Heading>Account</Heading>
            <p>Change the name, the email address and the password.</p>
          </ListItem>
          <ListItem>
            <Heading>Notifications</Heading>
            <p>Pick which updates arrive by email.</p>
          </ListItem>
        </List>
      </Example>

      <Example
        title="Deep sections"
        description="A list deep in the outline, with h5 headings, still switches to sections mode."
        stretch
        code={`
          <HeadingLevel level={5}>
            <List>
              <ListItem>
                <Heading>Two-factor sign-in</Heading>
                …
              </ListItem>
              <ListItem>
                <Heading>Recovery codes</Heading>
                …
              </ListItem>
            </List>
          </HeadingLevel>
        `}
      >
        <HeadingLevel level={5}>
          <List>
            <ListItem>
              <Heading>Two-factor sign-in</Heading>
              <p>Ask for a code from an app after the password.</p>
            </ListItem>
            <ListItem>
              <Heading>Recovery codes</Heading>
              <p>Keep them somewhere safe to sign in without the app.</p>
            </ListItem>
          </List>
        </HeadingLevel>
      </Example>

      <Example
        title="Nested list"
        description="A nested list keeps the gap of its parent and resets the marker kind. The outer counter continues after it."
        stretch
        code={`
          <List ordered>
            <ListItem>
              Set up the project
              <List>
                <ListItem>Create the repository</ListItem>
                <ListItem>Add a license</ListItem>
              </List>
            </ListItem>
            <ListItem>Write the first test</ListItem>
          </List>
        `}
      >
        <List ordered>
          <ListItem>
            Set up the project
            <List>
              <ListItem>Create the repository</ListItem>
              <ListItem>Add a license</ListItem>
            </List>
          </ListItem>
          <ListItem>Write the first test</ListItem>
        </List>
      </Example>

      <Example
        title="Nested steps"
        description="A nested ordered list draws its own guide. The outer segment continues past it, and the last nested row draws no guide."
        stretch
        code={`
          <List ordered>
            <ListItem>
              Prepare the release
              <List ordered>
                <ListItem>
                  Update the changelog
                </ListItem>
                <ListItem>
                  Bump the version
                </ListItem>
              </List>
            </ListItem>
            <ListItem>
              Publish the package
            </ListItem>
          </List>
        `}
      >
        <List ordered>
          <ListItem>
            <p>
              <strong>Prepare the release</strong>
            </p>
            <List ordered>
              <ListItem>
                <p>Update the changelog</p>
              </ListItem>
              <ListItem>
                <p>Bump the version</p>
              </ListItem>
            </List>
          </ListItem>
          <ListItem>
            <p>Publish the package</p>
          </ListItem>
        </List>
      </Example>

      <Example
        title="Nested commits"
        description="Rows with a marker box taller than one line. The nested list has the same space around it as between its rows, and the hashes of all levels end at the same edge."
        stretch
        code={`
          <List $markerSize={8} $guide>
            <ListItem>
              <span className="flex justify-between gap-2">
                Merge the release branch <code>8f2c1ad</code>
              </span>
              <List $markerSize={8} $guide>
                <ListItem>…</ListItem>
              </List>
            </ListItem>
            <ListItem>…</ListItem>
          </List>
        `}
      >
        <List $markerSize={8} $guide>
          <ListItem>
            <span className="flex justify-between gap-2">
              Merge the release branch <code>8f2c1ad</code>
            </span>
            <List $markerSize={8} $guide>
              <ListItem>
                <span className="flex justify-between gap-2">
                  Update the changelog <code>c41e9b0</code>
                </span>
              </ListItem>
              <ListItem>
                <span className="flex justify-between gap-2">
                  Bump the version <code>5a7d3e2</code>
                </span>
              </ListItem>
            </List>
          </ListItem>
          <ListItem>
            <span className="flex justify-between gap-2">
              Publish the package <code>0b9e4c7</code>
            </span>
          </ListItem>
        </List>
      </Example>

      <Example
        title="Nested list in disclosure content"
        description="The disclosure button already makes room for its tall marker box, so a list in the open content starts with the same space as between its rows."
        stretch
        code={`
          <List $markerSize={8}>
            <li>
              <ListDisclosure defaultOpen button={<ListDisclosureButton>Release 2.4</ListDisclosureButton>}>
                <List $markerSize={8}>
                  <ListItem>Update the changelog</ListItem>
                  <ListItem>Bump the version</ListItem>
                </List>
              </ListDisclosure>
            </li>
            <ListItem>Publish the package</ListItem>
          </List>
        `}
      >
        <List $markerSize={8}>
          <li>
            <ListDisclosure
              defaultOpen
              button={<ListDisclosureButton>Release 2.4</ListDisclosureButton>}
            >
              <List $markerSize={8}>
                <ListItem>Update the changelog</ListItem>
                <ListItem>Bump the version</ListItem>
              </List>
            </ListDisclosure>
          </li>
          <ListItem>Publish the package</ListItem>
        </List>
      </Example>

      <Example
        title="Nested list in a horizontal row"
        description="A horizontal row puts its tall marker box above its content, so a list nested in the row starts as it does in a row with a one-line marker."
        stretch
        code={`
          <List $markerSize={8} $layout="horizontal">
            <ListItem>
              Build
              <List $markerSize={8}>
                <ListItem>Lint</ListItem>
                <ListItem>Test</ListItem>
              </List>
            </ListItem>
            <ListItem>Deploy</ListItem>
          </List>
        `}
      >
        <List $markerSize={8} $layout="horizontal">
          <ListItem>
            Build
            <List $markerSize={8}>
              <ListItem>Lint</ListItem>
              <ListItem>Test</ListItem>
            </List>
          </ListItem>
          <ListItem>Deploy</ListItem>
        </List>
      </Example>

      <Example
        title="Avatar markers"
        description="A box marker paints no chip, so an avatar, an image, or an icon fills the box, and each box spans the first two lines of its row. A portrait image keeps the size of the box, a class on it still applies, a check fills the box too, an arc of progress keeps room around an avatar and paints over the corners of a square one, and an avatar on a checked row stays within the edge of the marker."
        stretch
        code={`
          <List $marker="box" $markerSpan={2} $guide>
            <ListItem icon={<Avatar>HK</Avatar>}>
              <p>Hana Kobayashi opened the issue</p>
              <p>3 days ago</p>
            </ListItem>
            <ListItem icon={<img src={photo} alt="" className="rounded-full" />}>…</ListItem>
            <ListItem icon={<IconWorld aria-hidden />}>…</ListItem>
            <ListItem progress={0.5} icon={<Avatar $rounded="lg">OW</Avatar>}>…</ListItem>
            <ListItem checked>…</ListItem>
            <ListItem checked icon={<Avatar>RD</Avatar>}>…</ListItem>
          </List>
        `}
      >
        <List $marker="box" $markerSpan={2} $guide>
          <ListItem icon={<Avatar>HK</Avatar>}>
            <p>Hana Kobayashi opened the issue</p>
            <p className="ak-ink-60 text-sm">3 days ago</p>
          </ListItem>
          <ListItem
            icon={<img src={PORTRAIT_IMAGE} alt="" className="rounded-full" />}
          >
            <p>
              Tom Becker added a screenshot of the date picker with the focus on
              the wrong day
            </p>
            <p className="ak-ink-60 text-sm">2 days ago</p>
          </ListItem>
          <ListItem icon={<IconWorld aria-hidden />}>
            <p>The issue moved to the public tracker</p>
            <p className="ak-ink-60 text-sm">Yesterday</p>
          </ListItem>
          <ListItem progress={0.5} icon={<Avatar $rounded="lg">OW</Avatar>}>
            <p>Owen Walsh is reviewing the fix</p>
            <p className="ak-ink-60 text-sm">Today</p>
          </ListItem>
          <ListItem checked>
            <p>Rosa Delgado closed the issue</p>
            <p className="ak-ink-60 text-sm">Today</p>
          </ListItem>
          <ListItem checked icon={<Avatar>RD</Avatar>}>
            <p>Rosa Delgado confirmed the fix</p>
            <p className="ak-ink-60 text-sm">Today</p>
          </ListItem>
        </List>
      </Example>

      <Example
        title="Avatar chips with progress"
        description="In a list of icon chips, an arc of progress keeps room around an avatar, as wide as the arc and a gap, and the initials stay centered in the smaller avatar. An icon keeps its size in the chip."
        stretch
        code={`
          <List $marker="icon" $markerSize={8} $guide>
            <ListItem progress={0.5} icon={<Avatar>HK</Avatar>}>…</ListItem>
            <ListItem progress={0.75} icon={<IconWorld aria-hidden />}>…</ListItem>
          </List>
        `}
      >
        <List $marker="icon" $markerSize={8} $guide>
          <ListItem
            progress={0.5}
            icon={
              <Avatar $layer="brand" $hue="magenta">
                HK
              </Avatar>
            }
          >
            Hana Kobayashi is uploading the photos
          </ListItem>
          <ListItem progress={0.75} icon={<IconWorld aria-hidden />}>
            The site is publishing
          </ListItem>
        </List>
      </Example>

      <Example
        title="Avatar replies"
        description="A list nested in a row with a two-line avatar starts at the text of the row and sets the box and the span again, because they don't inherit. A disclosure row is at least two lines tall, and the stem and the tail of a branch list stay one gap away from the avatar of its row."
        stretch
        code={`
          <List $marker="box" $markerSpan={2} $guide>
            <ListItem icon={<Avatar>TB</Avatar>}>
              <p>Tom Becker asked for a smaller step</p>
              <p>2 days ago</p>
              <List $marker="box" $markerSpan={2}>
                <ListItem icon={<Avatar>RD</Avatar>}>…</ListItem>
              </List>
            </ListItem>
            <li>
              <ListDisclosure button={<ListDisclosureButton icon={<Avatar>OW</Avatar>} description="Yesterday">…</ListDisclosureButton>}>
                …
              </ListDisclosure>
            </li>
            <ListItem icon={<Avatar>HK</Avatar>}>
              …
              <List $branch $marker="box" $markerSpan={2}>…</List>
            </ListItem>
            <ListItem icon={<Avatar>OW</Avatar>}>…</ListItem>
          </List>
        `}
      >
        <List $marker="box" $markerSpan={2} $guide>
          <ListItem
            icon={
              <Avatar $layer="brand" $hue="blue">
                TB
              </Avatar>
            }
          >
            <p>Tom Becker asked for a smaller step</p>
            <p className="ak-ink-60 text-sm">2 days ago</p>
            <List $marker="box" $markerSpan={2}>
              <ListItem
                icon={
                  <Avatar $layer="brand" $hue="green">
                    RD
                  </Avatar>
                }
              >
                <p>Rosa Delgado changed the step to five</p>
                <p className="ak-ink-60 text-sm">Yesterday</p>
              </ListItem>
            </List>
          </ListItem>
          <li>
            <ListDisclosure
              button={
                <ListDisclosureButton
                  icon={<Avatar>OW</Avatar>}
                  description="Yesterday"
                >
                  Owen Walsh commented
                </ListDisclosureButton>
              }
            >
              <p>The slider no longer jumps past fifty.</p>
            </ListDisclosure>
          </li>
          <ListItem
            icon={
              <Avatar $layer="brand" $hue="magenta">
                HK
              </Avatar>
            }
          >
            <p>Hana Kobayashi merged 2 commits</p>
            <p className="ak-ink-60 text-sm">Today</p>
            <List $branch $marker="box" $markerSpan={2}>
              <ListItem
                icon={
                  <Avatar $layer="brand" $hue="green">
                    RD
                  </Avatar>
                }
              >
                <p>Rosa Delgado changed the step</p>
                <p className="ak-ink-60 text-sm">Yesterday</p>
              </ListItem>
              <ListItem
                icon={
                  <Avatar $layer="brand" $hue="blue">
                    TB
                  </Avatar>
                }
              >
                <p>Tom Becker added a test</p>
                <p className="ak-ink-60 text-sm">Today</p>
              </ListItem>
            </List>
          </ListItem>
          <ListItem icon={<Avatar>OW</Avatar>}>
            <p>Owen Walsh released version 2.4</p>
            <p className="ak-ink-60 text-sm">Today</p>
          </ListItem>
        </List>
      </Example>

      <Example
        title="Horizontal avatar markers"
        description="A horizontal row puts the box above its content, so $markerSpan sets only the size of the box, and each row stays as tall as its name."
        stretch
        code={`
          <List $layout="horizontal" $marker="box" $markerSpan={2}>
            <ListItem icon={<Avatar>HK</Avatar>}>Hana</ListItem>
            <ListItem icon={<Avatar>TB</Avatar>}>Tom</ListItem>
            <ListItem icon={<Avatar>RD</Avatar>}>Rosa</ListItem>
          </List>
        `}
      >
        <List $layout="horizontal" $marker="box" $markerSpan={2}>
          <ListItem
            icon={
              <Avatar $layer="brand" $hue="magenta">
                HK
              </Avatar>
            }
          >
            Hana
          </ListItem>
          <ListItem
            icon={
              <Avatar $layer="brand" $hue="blue">
                TB
              </Avatar>
            }
          >
            Tom
          </ListItem>
          <ListItem
            icon={
              <Avatar $layer="brand" $hue="green">
                RD
              </Avatar>
            }
          >
            Rosa
          </ListItem>
        </List>
      </Example>

      <Example
        title="Track"
        description="A guide on an unordered list turns the markers into bullets. The guide stops one gap away from each bullet and from the check slot."
        stretch
        code={`
          <List $guide>
            <ListItem>
              Order placed
              …
            </ListItem>
            <ListItem>
              Shipped
              …
            </ListItem>
            <ListItem checked>
              Delivered
              …
            </ListItem>
          </List>
        `}
      >
        <List $guide>
          <ListItem>
            <p>
              <strong>Order placed</strong>
            </p>
            <p>We sent a confirmation email.</p>
          </ListItem>
          <ListItem>
            <p>
              <strong>Shipped</strong>
            </p>
            <p>The parcel left the warehouse.</p>
          </ListItem>
          <ListItem checked>
            <p>
              <strong>Delivered</strong>
            </p>
            <p>Signed for at the front door.</p>
          </ListItem>
        </List>
      </Example>

      <Example
        title="Circle track"
        description="Circles are bullets without fill. The guide and the bends of a branch run to each circle with no gap, so they read as one line. The check slot keeps its gap. In a row, the guide reaches the sides of each circle."
        stretch
        code={`
          <List $marker="circle" $guide>
            <ListItem>Order placed</ListItem>
            <ListItem>
              Shipped
              <List $marker="circle" $branch>
                <ListItem>Left the warehouse</ListItem>
                <ListItem>Reached the hub</ListItem>
              </List>
            </ListItem>
            <ListItem checked>Delivered</ListItem>
          </List>
          <List $marker="circle" $guide $layout="horizontal">
            <ListItem>Placed</ListItem>
            <ListItem>Shipped</ListItem>
            <ListItem>Delivered</ListItem>
          </List>
        `}
      >
        <div className="grid gap-6">
          <List $marker="circle" $guide>
            <ListItem>Order placed</ListItem>
            <ListItem>
              Shipped
              <List $marker="circle" $branch>
                <ListItem>Left the warehouse</ListItem>
                <ListItem>Reached the hub</ListItem>
              </List>
            </ListItem>
            <ListItem checked>Delivered</ListItem>
          </List>
          <List $marker="circle" $guide $layout="horizontal">
            <ListItem>Placed</ListItem>
            <ListItem>Shipped</ListItem>
            <ListItem>Delivered</ListItem>
          </List>
        </div>
      </Example>

      <Example
        title="Guide on a gradient"
        description="The guide stops one gap away from each marker, so a surface that is not one flat color shows between them. Only number markers, and checks in a list of numbers, have a thin outline, in the flat color of the layer behind them. A row with its own gradient surface keeps that surface around its marker, apart from that outline."
        stretch
        code={`
          <Frame className="bg-linear-to-b from-sky-500/40 to-rose-500/40">
            <List $guide>
              <ListItem>Order placed</ListItem>
              <ListItem checked={false}>Shipped</ListItem>
              <ListItem>Delivered</ListItem>
            </List>
            <List ordered $guide>
              <ListItem>Install the package</ListItem>
              <ListItem
                $layer
                $border
                checked={false}
                className="bg-linear-to-b from-white/15 to-transparent"
              >
                Add the plugin
              </ListItem>
              <ListItem>Start the server</ListItem>
            </List>
          </Frame>
        `}
      >
        <Frame
          $rounded="xl"
          $p={4}
          className="grid gap-4 bg-linear-to-b from-sky-500/40 to-rose-500/40"
        >
          <List $guide>
            <ListItem>Order placed</ListItem>
            <ListItem checked={false}>Shipped</ListItem>
            <ListItem>Delivered</ListItem>
          </List>
          <List ordered $guide>
            <ListItem>Install the package</ListItem>
            <ListItem
              $layer
              $border
              checked={false}
              className="bg-linear-to-b from-white/15 to-transparent"
            >
              Add the plugin
            </ListItem>
            <ListItem>Start the server</ListItem>
          </List>
        </Frame>
      </Example>

      <Example
        title="Branch between checks"
        description="A branch leaves a row with a check and joins the guide again at the next row with a check. A check is larger than a bullet, so the bend into the branch and the bend out of it stop one gap away from each check. The last row is a link in its own list item, and the bend before it also stops one gap away."
        stretch
        code={`
          <List $guide>
            <ListItem checked>
              Plan the release
              <List $branch>
                <ListItem>Write the notes</ListItem>
                <ListItem>Tag the commit</ListItem>
              </List>
            </ListItem>
            <ListItem checked={false}>
              Publish the packages
              <List $branch>
                <ListItem>Build the packages</ListItem>
              </List>
            </ListItem>
            <li>
              <ListItem checked={false} render={<Button render={<a href="#announce" />} $rounded="xl" />}>
                Announce the release
              </ListItem>
            </li>
          </List>
        `}
      >
        <List $guide>
          <ListItem checked>
            Plan the release
            <List $branch>
              <ListItem>Write the notes</ListItem>
              <ListItem>Tag the commit</ListItem>
            </List>
          </ListItem>
          <ListItem checked={false}>
            Publish the packages
            <List $branch>
              <ListItem>Build the packages</ListItem>
            </List>
          </ListItem>
          <li>
            <ListItem
              checked={false}
              render={
                <Button
                  render={<a href="#announce" />}
                  $rounded="xl"
                  className={linkRowClassName}
                />
              }
            >
              Announce the release
            </ListItem>
          </li>
        </List>
      </Example>

      <Example
        title="Timeline"
        description="A guide on inline rows. The gap sets the length of each segment."
        stretch
        code={`
          <List $guide $gap={2}>
            <ListItem>9:00 Doors open</ListItem>
            <ListItem>10:00 Opening talk</ListItem>
            <ListItem>12:30 Lunch</ListItem>
          </List>
        `}
      >
        <List $guide $gap={2}>
          <ListItem>9:00 Doors open</ListItem>
          <ListItem>10:00 Opening talk</ListItem>
          <ListItem>12:30 Lunch</ListItem>
        </List>
      </Example>

      <Example
        title="Checklist"
        description="Check slots replace the dash, and a progress arc goes around a slot that is not done yet."
        stretch
        code={`
          <List>
            <ListItem checked>Book the venue</ListItem>
            <ListItem checked>Send the invitations</ListItem>
            <ListItem progress={0.65}>Collect the replies</ListItem>
            <ListItem checked={false}>Order the catering</ListItem>
          </List>
        `}
      >
        <List>
          <ListItem checked>Book the venue</ListItem>
          <ListItem checked>Send the invitations</ListItem>
          <ListItem progress={0.65}>Collect the replies</ListItem>
          <ListItem checked={false}>Order the catering</ListItem>
        </List>
      </Example>

      <Example
        title="Step cards"
        description="Rows are frames that paint their own surface and border, and the guide runs between the rows, behind them. The arc goes around the number of an open step."
        stretch
        code={`
          <List ordered $gap={2.5}>
            <ListItem $layer $border $p={3} checked>
              Create an account
              Done on Monday.
            </ListItem>
            <ListItem $layer $border $p={3} progress={0.75}>
              Verify the email address
              …
            </ListItem>
            <ListItem $layer $border $p={3} checked={false}>
              Add a payment method
              Not started.
            </ListItem>
          </List>
        `}
      >
        <List ordered $gap={2.5}>
          <ListItem $layer $border $p={3} checked>
            <p>
              <strong>Create an account</strong>
            </p>
            <p>Done on Monday.</p>
          </ListItem>
          <ListItem $layer $border $p={3} progress={0.75}>
            <p>
              <strong>Verify the email address</strong>
            </p>
            <p>Waiting for the confirmation link.</p>
          </ListItem>
          <ListItem $layer $border $p={3} checked={false}>
            <p>
              <strong>Add a payment method</strong>
            </p>
            <p>Not started.</p>
          </ListItem>
        </List>
      </Example>

      <Example
        title="Link rows"
        description="A row rendered as a button link keeps its marker and gutter, and the button adds hover, press and focus states."
        stretch
        code={`
          <List $gap={0} $itemPadding={1}>
            <ListItem checked render={<Button render={<a />} $rounded="xl" />}>…</ListItem>
            <ListItem progress={0.5} render={<Button render={<a />} $rounded="xl" />}>…</ListItem>
            <ListItem checked={false} render={<Button render={<a />} $rounded="xl" />}>Lesson 3: Forms</ListItem>
          </List>
        `}
      >
        <List $gap={0} $itemPadding={1}>
          <li>
            <ListItem
              checked
              render={
                <Button
                  render={<a href="#lesson-1" />}
                  $rounded="xl"
                  className={linkRowClassName}
                />
              }
            >
              Lesson 1: Getting started
            </ListItem>
          </li>
          <li>
            <ListItem
              progress={0.5}
              render={
                <Button
                  render={<a href="#lesson-2" />}
                  $rounded="xl"
                  className={linkRowClassName}
                />
              }
            >
              Lesson 2: Layers and surfaces
            </ListItem>
          </li>
          <li>
            <ListItem
              checked={false}
              render={
                <Button
                  render={<a href="#lesson-3" />}
                  $rounded="xl"
                  className={linkRowClassName}
                />
              }
            >
              Lesson 3: Forms
            </ListItem>
          </li>
        </List>
      </Example>

      <Example
        title="Disclosure steps"
        description="The guide belongs to the disclosure root, so it runs behind the open content and reaches the next row. A description goes under each step label."
        stretch
        code={`
          <List ordered>
            <ListDisclosure defaultOpen button={<ListDisclosureButton checked description="Done on Monday">Connect the repository</ListDisclosureButton>}>
              …
            </ListDisclosure>
            <ListDisclosure button={<ListDisclosureButton progress={0.75} description="Due Friday">Configure the domain</ListDisclosureButton>}>
              …
            </ListDisclosure>
            <ListDisclosure button={<ListDisclosureButton description="Not started">Invite the team</ListDisclosureButton>}>
              …
            </ListDisclosure>
            <ListItem>
              Go live.
            </ListItem>
          </List>
        `}
      >
        <List ordered>
          <li>
            <ListDisclosure
              defaultOpen
              button={
                <ListDisclosureButton checked description="Done on Monday">
                  Connect the repository
                </ListDisclosureButton>
              }
            >
              <p>The app builds every push to the main branch.</p>
            </ListDisclosure>
          </li>
          <li>
            <ListDisclosure
              button={
                <ListDisclosureButton progress={0.75} description="Due Friday">
                  Configure the domain
                </ListDisclosureButton>
              }
            >
              <p>Point the DNS records at the app.</p>
            </ListDisclosure>
          </li>
          <li>
            <ListDisclosure
              button={
                <ListDisclosureButton description="Not started">
                  Invite the team
                </ListDisclosureButton>
              }
            >
              <p>Everyone gets an email with a sign-in link.</p>
            </ListDisclosure>
          </li>
          <ListItem>
            <p>Go live.</p>
          </ListItem>
        </List>
      </Example>

      <Example
        title="Disclosure badges"
        description="An explicit label keeps its badge beside the text, with or without a description."
        code={`
          <ListDisclosureButton label="Team tasks" description="All tasks in this workspace">
            <DisclosureButtonSlot $kind="box">
              <Badge $kind="solid" $round>3</Badge>
            </DisclosureButtonSlot>
          </ListDisclosureButton>
        `}
      >
        <List ordered>
          <li>
            <ListDisclosure defaultOpen>
              <ListDisclosureButton label="Project tasks">
                <DisclosureButtonSlot $kind="box">
                  <Badge $kind="solid" $round>
                    3
                  </Badge>
                </DisclosureButtonSlot>
              </ListDisclosureButton>
              <ListDisclosureContent>
                <p>Manage project tasks</p>
              </ListDisclosureContent>
            </ListDisclosure>
          </li>
          <li>
            <ListDisclosure defaultOpen>
              <ListDisclosureButton
                label={
                  <CustomLabel id="list-tasks-label">Team tasks</CustomLabel>
                }
                description="All tasks in this workspace"
              >
                <DisclosureButtonSlot $kind="box">
                  <Badge $kind="solid" $round>
                    3
                  </Badge>
                </DisclosureButtonSlot>
              </ListDisclosureButton>
              <ListDisclosureContent>
                <p>Manage team tasks</p>
              </ListDisclosureContent>
            </ListDisclosure>
          </li>
          <li>
            <ListDisclosure>
              <ListDisclosureButton
                checked
                label={
                  <>
                    Account <strong>tasks</strong>
                  </>
                }
                description="Manage account tasks"
              >
                <DisclosureButtonSlot $kind="box">
                  <Badge $kind="solid" $round>
                    3
                  </Badge>
                </DisclosureButtonSlot>
              </ListDisclosureButton>
              <ListDisclosureContent>
                <p>Update account tasks</p>
              </ListDisclosureContent>
            </ListDisclosure>
          </li>
        </List>
      </Example>

      <Example
        title="Disclosure status"
        description="Checked and progress markers remain visible when a disclosure has no label."
        code={`
          <ListDisclosureButton checked aria-label="Repository connection" />
          <ListDisclosureButton progress={0.5} aria-label="Environment setup" />
        `}
      >
        <List ordered>
          <li>
            <ListDisclosure>
              <ListDisclosureButton
                checked
                aria-label="Repository connection"
              />
              <ListDisclosureContent>
                <p>Repository connection details</p>
              </ListDisclosureContent>
            </ListDisclosure>
          </li>
          <li>
            <ListDisclosure>
              <ListDisclosureButton
                progress={0.5}
                aria-label="Environment setup"
              />
              <ListDisclosureContent>
                <p>Remaining setup tasks</p>
              </ListDisclosureContent>
            </ListDisclosure>
          </li>
          <li>
            <ListDisclosure>
              <ListDisclosureButton
                checked
                label={false}
                aria-label="Workspace access"
              />
              <ListDisclosureContent>
                <p>Workspace access details</p>
              </ListDisclosureContent>
            </ListDisclosure>
          </li>
          <li>
            <ListDisclosure>
              <ListDisclosureButton
                progress={0.25}
                label={null}
                aria-label="Account sync"
              />
              <ListDisclosureContent>
                <p>Account sync details</p>
              </ListDisclosureContent>
            </ListDisclosure>
          </li>
        </List>
      </Example>

      <Example
        title="Release notes"
        description="Disclosure rows in an unordered list draw no guide, so the open content starts under the dash, not at the label."
        stretch
        code={`
          <List>
            <ListDisclosure defaultOpen button="Version 2.1">
              …
            </ListDisclosure>
            <ListDisclosure button="Version 2.0">
              …
            </ListDisclosure>
            <ListDisclosure button="Version 1.9">
              …
            </ListDisclosure>
          </List>
        `}
      >
        <List>
          <li>
            <ListDisclosure defaultOpen button="Version 2.1">
              <p>Tables can pin a column to either edge.</p>
            </ListDisclosure>
          </li>
          <li>
            <ListDisclosure button="Version 2.0">
              <p>Every component reads the new color layers.</p>
            </ListDisclosure>
          </li>
          <li>
            <ListDisclosure button="Version 1.9">
              <p>Lists can show progress on each row.</p>
            </ListDisclosure>
          </li>
        </List>
      </Example>

      <Example
        title="Inside prose"
        description="A list inside Prose uses the prose gap, so the rhythm around it stays the same."
        stretch
        code={`
          <Prose>
            …
            <List>
              <ListItem>A two-person tent</ListItem>
              <ListItem>Two sleeping bags</ListItem>
            </List>
            …
          </Prose>
        `}
      >
        <Prose>
          <p>The kit has everything for a weekend in the mountains.</p>
          <List>
            <ListItem>A two-person tent</ListItem>
            <ListItem>Two sleeping bags</ListItem>
          </List>
          <p>Book it at least a week ahead.</p>
        </Prose>
      </Example>

      <Example
        title="Dense rows"
        description="The gap and the item padding set the spacing."
        stretch
        code={`
          <List $gap={0.5} $itemPadding={0}>
            <ListItem>Milk</ListItem>
            <ListItem>Eggs</ListItem>
            <ListItem>Bread</ListItem>
          </List>
        `}
      >
        <List $gap={0.5} $itemPadding={0}>
          <ListItem>Milk</ListItem>
          <ListItem>Eggs</ListItem>
          <ListItem>Bread</ListItem>
        </List>
      </Example>

      <Example
        title="Base gap"
        description="Without a gap, the list derives the space between two rows from the base gap, by how much content the rows hold. A larger base gap moves the rows apart and keeps that rule."
        stretch
        code={`
          <List $baseGap={8}>
            <ListItem>Milk</ListItem>
            <ListItem>Eggs</ListItem>
            <ListItem>Bread</ListItem>
          </List>
        `}
      >
        <List $baseGap={8}>
          <ListItem>Milk</ListItem>
          <ListItem>Eggs</ListItem>
          <ListItem>Bread</ListItem>
        </List>
      </Example>

      <Example
        title="Large text"
        description="With text-lg on the list, the marker and the gutter scale with the font size and the line height."
        stretch
        code={`
          <List ordered>
            <ListItem>Open the settings</ListItem>
            <ListItem>…</ListItem>
          </List>
        `}
      >
        <List ordered className="text-lg">
          <ListItem>Open the settings</ListItem>
          <ListItem>Choose a larger text size</ListItem>
        </List>
      </Example>

      <Example
        title="Checklist on a brand layer"
        description="Completed markers, arcs and empty slots take their colors from a saturated brand surface."
        stretch
        code={`
          <Frame $layer="brand" $rounded="xl" $p={4}>
            <List>
              <ListItem checked>Draft the proposal</ListItem>
              <ListItem progress={0.5}>Review the budget</ListItem>
              <ListItem checked={false}>Send it to the client</ListItem>
            </List>
          </Frame>
        `}
      >
        <Frame $layer="brand" $rounded="xl" $p={4}>
          <List>
            <ListItem checked>Draft the proposal</ListItem>
            <ListItem progress={0.5}>Review the budget</ListItem>
            <ListItem checked={false}>Send it to the client</ListItem>
          </List>
        </Frame>
      </Example>

      <Example
        title="Status legend"
        description="A marker used outside a list, as a status icon in a positioned box one line tall."
        code={`
          <ListItemMarker checked />
          Done
          <ListItemMarker progress={0.7} />
          In progress
          <ListItemMarker checked={false} />
          To do
        `}
      >
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <span className="flex items-center gap-2">
            <span className="relative inline-block size-[1lh]">
              <ListItemMarker checked />
            </span>
            Done
          </span>
          <span className="flex items-center gap-2">
            <span className="relative inline-block size-[1lh]">
              <ListItemMarker progress={0.7} />
            </span>
            In progress
          </span>
          <span className="flex items-center gap-2">
            <span className="relative inline-block size-[1lh]">
              <ListItemMarker checked={false} />
            </span>
            To do
          </span>
        </div>
      </Example>

      <Example
        title="Status in rows"
        description="A marker in the content of a row is a status icon in its own box. It takes no number from an ordered list, so the rows keep their numbers."
        code={`
          <List ordered>
            <ListItem>
              <ListItemMarker checked />
              Design approved
            </ListItem>
            <ListDisclosure defaultOpen button="Review">
              <ListItemMarker progress={0.5} />
              Copy in review
            </ListDisclosure>
            <ListItem>Publish</ListItem>
          </List>
        `}
      >
        <List ordered>
          <ListItem>
            <span className="flex items-center gap-2">
              <span className="relative inline-block size-[1lh]">
                <ListItemMarker checked />
              </span>
              Design approved
            </span>
          </ListItem>
          <li>
            <ListDisclosure defaultOpen button="Review">
              <span className="flex items-center gap-2">
                <span className="relative inline-block size-[1lh]">
                  <ListItemMarker progress={0.5} />
                </span>
                Copy in review
              </span>
            </ListDisclosure>
          </li>
          <ListItem>Publish</ListItem>
        </List>
      </Example>

      <Example
        title="Right to left steps"
        description="In a right-to-left context, the marker column, the guide and the text inset move to the other edge."
        stretch
        code={`
          <div dir="rtl">
            <List ordered>
              <ListItem>
                تثبيت الحزمة
                …
              </ListItem>
              <ListItem>
                إعداد الأنماط
                …
              </ListItem>
              <ListItem checked>
                مراجعة المعرض
                …
              </ListItem>
            </List>
          </div>
        `}
      >
        <div dir="rtl" lang="ar">
          <List ordered>
            <ListItem>
              <p>
                <strong>تثبيت الحزمة</strong>
              </p>
              <p>يبدأ النص بعد عمود العلامة من جهة اليمين.</p>
            </ListItem>
            <ListItem>
              <p>
                <strong>إعداد الأنماط</strong>
              </p>
              <p>يمر الدليل تحت الأرقام في المنتصف.</p>
            </ListItem>
            <ListItem checked>
              <p>
                <strong>مراجعة المعرض</strong>
              </p>
              <p>الصف الأخير لا يرسم دليلاً.</p>
            </ListItem>
          </List>
        </div>
      </Example>

      {/*
        Regression fixtures: List scenarios migrated from the
        list-disclosure-optional-button and list-item-marker-checked sandboxes.
      */}
      <Example
        title="list-disclosure-optional-button"
        description="A button shorthand of false renders the content with no button, and a button of 0 still renders a button labeled 0."
        code={`
          <List ordered>
            <ListDisclosure button={false}>Review assigned issues</ListDisclosure>
            <ListDisclosure button={0}>No pending tasks</ListDisclosure>
          </List>
        `}
      >
        <ListDisclosureOptionalButton />
      </Example>

      <Example
        title="list-item-marker-checked"
        description="A progress of 1 completes the marker by default, and an explicit checked value overrides a conflicting progress in both directions."
        code={`
          <List>
            <ListItem progress={1}>Ready for review</ListItem>
          </List>
          <List>
            <ListItem progress={1} checked={false}>Awaiting approval</ListItem>
          </List>
          <List>
            <ListItem progress={0.5} checked>Approved early</ListItem>
          </List>
        `}
      >
        {/*
         * Explicit checked values must override the conflicting progress
         * values.
         */}
        <div className="grid gap-4">
          <List aria-label="Completed progress">
            <ListItem progress={1}>Ready for review</ListItem>
          </List>
          <List aria-label="Explicit unchecked state">
            <ListItem progress={1} checked={false}>
              Awaiting approval
            </ListItem>
          </List>
          <List aria-label="Explicit checked state">
            <ListItem progress={0.5} checked>
              Approved early
            </ListItem>
          </List>
        </div>
      </Example>

      <Example
        title="Raw marker edge"
        description="A raw edge paints the ring of an empty slot in the exact edge color, not at the slot's lighter weight."
        code={`
          <ListItemMarker checked={false} $edge="brand" $edgeRaw />
          Review pending
        `}
      >
        <span className="flex items-center gap-2">
          <span className="relative inline-block size-[1lh]">
            <ListItemMarker checked={false} $edge="brand" $edgeRaw />
          </span>
          Review pending
        </span>
      </Example>

      <Example
        title="Markers with optional props"
        description="A wrapper passes its optional label and description on to the markers. Without them, each marker keeps its own name and description."
        code={`
          <ListItemMarker checked aria-label={label} />
          <ListItemMarker progress={0.5} aria-description={description} />
        `}
      >
        <StatusMarker />
      </Example>

      <Example
        title="Leading marker"
        description="A row can count its marker as a slot that leads its label, so its open content starts past the marker. Version 3.0 does, while Version 2.9 keeps its content under the dash."
        stretch
        code={`
          <List>
            <ListDisclosure $leadingIcon button="Version 3.0">
              …
            </ListDisclosure>
            <ListDisclosure button="Version 2.9">
              …
            </ListDisclosure>
          </List>
        `}
      >
        <List>
          <li>
            <ListDisclosure $leadingIcon defaultOpen button="Version 3.0">
              <p>Menus can open on hover.</p>
            </ListDisclosure>
          </li>
          <li>
            <ListDisclosure defaultOpen button="Version 2.9">
              <p>Dialogs keep focus in nested frames.</p>
            </ListDisclosure>
          </li>
        </List>
      </Example>
    </ExampleGrid>
  );
}
