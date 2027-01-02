/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import * as Ariakit from "@ariakit/react";
import { Avatar } from "@ariakit/ui/components/avatar.ariakit.react";
import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { DisclosureButtonLabel } from "@ariakit/ui/components/disclosure.ariakit.react";
import type { DisclosureButtonLabelProps } from "@ariakit/ui/components/disclosure.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Kbd } from "@ariakit/ui/components/kbd.ariakit.react";
import {
  List,
  ListDisclosure,
  ListDisclosureButton,
} from "@ariakit/ui/components/list.ariakit.react";
import type {
  NavLinkProps,
  NavProps,
} from "@ariakit/ui/components/nav.ariakit.react";
import {
  Nav,
  NavButton,
  NavButtonContent,
  NavDisclosure,
  NavDisclosureButton,
  NavDisclosureContent,
  NavDisclosureContentBody,
  NavGroup,
  NavGroupLabel,
  NavItem,
  NavLink,
  NavLinkContent,
  NavLinkDescription,
  NavLinkLabel,
  NavList,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import {
  IconAccessible,
  IconAlertTriangle,
  IconBlocks,
  IconFileCode,
  IconForms,
  IconHexagon,
  IconHistory,
  IconInbox,
  IconLayoutDashboard,
  IconLock,
  IconPalette,
  IconRocket,
  IconSearch,
  IconSettings,
} from "@tabler/icons-react";
import type { MouseEvent } from "react";
import { useState } from "react";
import {
  Example,
  ExampleGrid,
} from "#app/components/ariakit-ui-example.react.tsx";
import {
  BarForms,
  BorderedColumn,
  HorizontalNavigation,
  LinkItems,
} from "./api-examples.react.tsx";

function CustomLabel(props: DisclosureButtonLabelProps) {
  return <DisclosureButtonLabel {...props} />;
}

// Migrated from nav-optional-headings.react.tsx in the nav-interactions
// sandbox, with the same markup.
function NavOptionalHeadings() {
  const [headings, setHeadings] = useState(false);
  // A hidden heading supplies false; zero is still a navigation label.
  return (
    <section aria-label="Optional navigation headings" className="grid gap-4">
      <label>
        <input
          type="checkbox"
          checked={headings}
          onChange={(event) => setHeadings(event.target.checked)}
        />
        Show navigation headings
      </label>
      <Nav aria-label="Workspace navigation">
        <NavDisclosure button={headings && "Workspace pages"}>
          <NavList>
            <NavLink href="/workspace/members">Workspace members</NavLink>
            <NavLink href="/workspace/settings">Workspace settings</NavLink>
          </NavList>
        </NavDisclosure>
      </Nav>
      <Nav aria-label="Invitation navigation">
        <NavDisclosure button={0}>
          <NavList>
            <NavLink href="/invitations/settings">Invitation settings</NavLink>
          </NavList>
        </NavDisclosure>
      </Nav>
    </section>
  );
}

// Every scenario below comes from the nav-interactions sandbox, with the same
// markup, props and initial state.

// The rows link to documentation paths that do not exist in the sandbox, so a
// click must not leave the page.
function preventNavigation(event: MouseEvent) {
  event.preventDefault();
}

interface DocLinkProps extends NavLinkProps {
  label: string;
  description: string;
  describedBy?: string;
}

/**
 * A link wrapper that forwards an optional description id, which stays
 * undefined unless the caller passes one.
 */
function DocLink({ label, description, describedBy, ...props }: DocLinkProps) {
  return (
    <NavLink aria-describedby={describedBy} {...props}>
      <NavLinkContent>
        <NavLinkLabel>{label}</NavLinkLabel>
        <NavLinkDescription>{description}</NavLinkDescription>
      </NavLinkContent>
    </NavLink>
  );
}

const pages = [
  { label: "Overview", icon: IconLayoutDashboard },
  { label: "Installation", icon: IconRocket },
  { label: "Usage", icon: IconFileCode },
  { label: "Changelog", icon: IconHistory },
];

interface DemoNavProps extends NavProps {
  icons?: boolean;
  linkPx?: NavLinkProps["$px"];
  /** Balances the space at the round ends of the links. */
  linkBalanceRoundEnds?: NavLinkProps["$balanceRoundEnds"];
}

/**
 * A flat nav whose current row moves on click, so its surface can be watched as
 * it moves. The initial current row is fixed.
 */
function DemoNav({
  icons,
  linkPx,
  linkBalanceRoundEnds,
  ...props
}: DemoNavProps) {
  const [current, setCurrent] = useState("Installation");
  return (
    <Nav {...props}>
      {pages.map(({ label, icon: Icon }) => (
        <NavLink
          key={label}
          href={`#${label.toLowerCase()}`}
          aria-current={current === label ? "page" : undefined}
          onClick={(event) => {
            event.preventDefault();
            setCurrent(label);
          }}
          $px={linkPx}
          $balanceRoundEnds={linkBalanceRoundEnds}
          text={label}
        >
          {icons ? (
            <>
              <NavSlot>
                <Icon aria-hidden stroke={1.5} />
              </NavSlot>
              <NavLinkLabel text={label} />
            </>
          ) : undefined}
        </NavLink>
      ))}
    </Nav>
  );
}

const sections = [
  { title: "Getting started", slug: "start", icon: IconRocket },
  { title: "Styling", slug: "styling", icon: IconPalette },
];

const sectionPages = ["Introduction", "Installation", "Quickstart"];

interface DemoSectionsProps extends NavProps {
  /** The size of the page links in the sections. */
  linkSize?: NavLinkProps["$size"];
}

/**
 * Two open sections whose current link moves on click, so a bar can be watched
 * as it travels from one section to the other.
 */
function DemoSections({ linkSize, ...props }: DemoSectionsProps) {
  const [current, setCurrent] = useState("styling/introduction");
  return (
    <Nav $slotSize={5} {...props}>
      {sections.map((section) => (
        <NavDisclosure
          key={section.slug}
          defaultOpen
          button={
            <NavDisclosureButton
              icon={<section.icon aria-hidden stroke={1.5} />}
            >
              {section.title}
            </NavDisclosureButton>
          }
        >
          <NavList>
            {sectionPages.map((page) => {
              const id = `${section.slug}/${page.toLowerCase()}`;
              return (
                <NavLink
                  key={page}
                  href={`#${id}`}
                  aria-current={current === id ? "page" : undefined}
                  $size={linkSize}
                  onClick={(event) => {
                    event.preventDefault();
                    setCurrent(id);
                  }}
                >
                  {page}
                </NavLink>
              );
            })}
          </NavList>
        </NavDisclosure>
      ))}
    </Nav>
  );
}

const endBarPages = ["Overview", "Usage"];

interface EndBarSectionsProps {
  dir: "ltr" | "rtl";
}

/**
 * Top-level links and three open sections behind one bar on the end edge: a
 * section with an icon and its guide, one without either, and one whose body
 * the caller pads. The current link moves on click, so the bar can be compared
 * between a top-level row and a row in each section.
 */
function EndBarSections({ dir }: EndBarSectionsProps) {
  const [current, setCurrent] = useState("Overview");
  // WebKit leaves links out of the Tab order unless full keyboard access is on,
  // so every link takes an explicit tab index for the keyboard test.
  const link = (page: string) => (
    <NavLink
      key={page}
      href={`#${page.toLowerCase()}`}
      tabIndex={0}
      aria-current={current === page ? "page" : undefined}
      onClick={(event) => {
        event.preventDefault();
        setCurrent(page);
      }}
    >
      {page}
    </NavLink>
  );
  return (
    <Nav
      dir={dir}
      aria-label={`End bar across sections (${dir})`}
      // Follow the current row's edge instead of the navigation edge.
      bar={{ $side: "end", $offset: 0 }}
      className="w-full"
    >
      {endBarPages.map(link)}
      <NavDisclosure
        defaultOpen
        button={
          <NavDisclosureButton icon={<IconPalette aria-hidden stroke={1.5} />}>
            Styling
          </NavDisclosureButton>
        }
      >
        <NavList>{["Themes", "Tokens"].map(link)}</NavList>
      </NavDisclosure>
      <NavDisclosure
        defaultOpen
        button={
          <NavDisclosureButton indicator="chevron-right-end">
            Components
          </NavDisclosureButton>
        }
        content={{ guide: false }}
      >
        <NavList>{["Button", "Dialog"].map(link)}</NavList>
      </NavDisclosure>
      <NavDisclosure
        defaultOpen
        button={
          <NavDisclosureButton indicator="chevron-right-end">
            Padded
          </NavDisclosureButton>
        }
        content={{ guide: false, body: { $p: 3 } }}
      >
        <NavList>{["Alpha", "Beta"].map(link)}</NavList>
      </NavDisclosure>
    </Nav>
  );
}

/**
 * Links whose author marks idle rows with an empty or false aria-current and
 * the current row with a token ARIA does not list. ARIA reads the first two as
 * not current and the unknown token as current. React's types reject the empty
 * value and the unknown token, so the values pass through a plain record, the
 * way markup outside React would carry them.
 */
function LooseCurrentSections() {
  const [current, setCurrent] = useState("Overview");
  const link = (page: string, idle: "" | "false") => {
    const currentProps: Record<string, string> = {
      "aria-current": current === page ? "active" : idle,
    };
    return (
      <NavLink
        href={`#${page.toLowerCase()}`}
        {...currentProps}
        onClick={(event) => {
          event.preventDefault();
          setCurrent(page);
        }}
      >
        {page}
      </NavLink>
    );
  };
  return (
    <Nav
      $slotSize={5}
      aria-label="Empty, false, and unknown current values"
      // A named offset puts the bar of a section row on the section guide.
      bar={{ $offset: "edge" }}
      className="w-full"
    >
      {link("Overview", "")}
      <NavDisclosure
        defaultOpen
        button={
          <NavDisclosureButton icon={<IconPalette aria-hidden stroke={1.5} />}>
            Styling
          </NavDisclosureButton>
        }
      >
        <NavList>
          {link("Themes", "")}
          {link("Tokens", "false")}
        </NavList>
      </NavDisclosure>
      {link("Changelog", "false")}
    </Nav>
  );
}

function ListDisclosureGuideBar() {
  const [current, setCurrent] = useState("/adding-state");
  const lessons = [
    { href: "/adding-state", label: "Adding state" },
    { href: "/derived-state", label: "Derived state" },
  ];
  return (
    <Nav
      aria-label="List disclosure guide bar"
      list={<List ordered />}
      bar={{ $offset: "halfway", $length: "full" }}
      className="w-full"
    >
      <li>
        <ListDisclosure
          defaultOpen
          button={<ListDisclosureButton>State</ListDisclosureButton>}
          content={{ guide: true, body: <NavDisclosureContentBody /> }}
        >
          <NavList>
            {lessons.map((lesson) => (
              <NavLink
                key={lesson.href}
                href={lesson.href}
                aria-current={current === lesson.href ? "page" : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  setCurrent(lesson.href);
                }}
              >
                {lesson.label}
              </NavLink>
            ))}
          </NavList>
        </ListDisclosure>
      </li>
    </Nav>
  );
}

const INITIAL_SIDEBAR_URL = "/docs/styling/introduction";

/**
 * A documentation sidebar that keeps the current URL the way a router does: a
 * click on a link makes it the current page instead of navigating. WebKit
 * leaves links out of the Tab order unless full keyboard access is on, so every
 * link takes an explicit tab index.
 */
function DocumentationSidebar() {
  const [currentUrl, setCurrentUrl] = useState(INITIAL_SIDEBAR_URL);
  return (
    <Frame
      render={<aside aria-label="Documentation" />}
      $p={2}
      $rounded="2xl"
      $lightnessOffset={0.5}
      $border
      className="grid w-64 gap-2 [--nav-slot-size:--spacing(5)]"
    >
      <NavButton render={<a href="/docs" onClick={preventNavigation} />}>
        <NavSlot>
          <IconHexagon aria-hidden stroke={1.5} />
        </NavSlot>
        <NavButtonContent>Ariakit UI</NavButtonContent>
        <NavSlot $kind="box" className="ms-auto">
          <Badge $kind="solid">beta</Badge>
        </NavSlot>
      </NavButton>
      <Nav aria-label="Documentation sections" $p="none">
        {sections.map((section) => (
          <NavDisclosure
            key={section.slug}
            defaultOpen
            button={
              <NavDisclosureButton
                icon={<section.icon aria-hidden stroke={1.5} />}
              >
                {section.title}
              </NavDisclosureButton>
            }
          >
            <NavList>
              {sectionPages.map((page) => {
                const href = `/docs/${section.slug}/${page.toLowerCase()}`;
                return (
                  <NavLink
                    key={page}
                    href={href}
                    tabIndex={0}
                    currentUrl={currentUrl}
                    onClick={(event) => {
                      event.preventDefault();
                      setCurrentUrl(href);
                    }}
                  >
                    {page}
                  </NavLink>
                );
              })}
            </NavList>
          </NavDisclosure>
        ))}
      </Nav>
    </Frame>
  );
}

function BadgesAndAvatars() {
  const [slotSize, setSlotSize] = useState("5");
  return (
    <div className="grid w-full gap-3">
      <label>
        Slot size{" "}
        <select
          value={slotSize}
          onChange={(event) => setSlotSize(event.target.value)}
        >
          <option value="text">Text size</option>
          <option value="5">5</option>
          <option value="8">8</option>
        </select>
      </label>
      <Nav
        $slotSize={slotSize === "text" ? undefined : Number(slotSize)}
        aria-label="Badges and avatars"
        className="w-full"
      >
        <NavDisclosure
          defaultOpen
          button={
            <NavDisclosureButton
              icon={<IconInbox aria-hidden stroke={1.5} />}
              label="Inbox"
            >
              <NavSlot $kind="box">
                <Badge $kind="solid" $round>
                  12
                </Badge>
              </NavSlot>
            </NavDisclosureButton>
          }
        >
          <NavList>
            <NavLink href="#unread">Unread</NavLink>
            <NavLink href="#archive">Archive</NavLink>
          </NavList>
        </NavDisclosure>
        <NavDisclosure
          button={
            <NavDisclosureButton
              icon={<IconPalette aria-hidden stroke={1.5} />}
              label="Design"
            >
              <NavSlot $kind="box">
                <Avatar>MK</Avatar>
              </NavSlot>
            </NavDisclosureButton>
          }
        >
          <NavList>
            <NavLink href="#members">Members</NavLink>
          </NavList>
        </NavDisclosure>
        <NavLink href="#drafts">
          <NavSlot>
            <IconFileCode aria-hidden stroke={1.5} />
          </NavSlot>
          <NavLinkLabel>Drafts</NavLinkLabel>
          <NavSlot $kind="box">
            <Badge $kind="solid" $round>
              3
            </Badge>
          </NavSlot>
        </NavLink>
        <NavLink href="#profile">
          <NavSlot>
            <IconSettings aria-hidden stroke={1.5} />
          </NavSlot>
          <NavLinkLabel>Profile</NavLinkLabel>
          <NavSlot $kind="box">
            <Avatar>JD</Avatar>
          </NavSlot>
        </NavLink>
        <NavLink href="#notifications">
          <NavSlot $kind="box">
            <Badge $kind="solid" $round>
              9
            </Badge>
          </NavSlot>
          <NavLinkLabel>Notifications</NavLinkLabel>
        </NavLink>
        <NavLink href="#ana-lima">
          <NavSlot $kind="box">
            <Avatar>AL</Avatar>
          </NavSlot>
          <NavLinkLabel>Ana Lima</NavLinkLabel>
        </NavLink>
      </Nav>
    </div>
  );
}

export default function NavExamples() {
  return (
    <ExampleGrid>
      <Example
        title="Rows"
        description="Only the link to the current URL gets a raised surface. A trailing slash does not matter, a link to a part of the page does not count, and a disabled row fades."
        code={`
          <Nav>
            <NavLink>Overview</NavLink>
            <NavLink>Installation</NavLink>
            <NavLink>Options</NavLink>
            <NavLink>Usage</NavLink>
            <NavLink>Roadmap</NavLink>
          </Nav>
        `}
      >
        <Nav aria-label="Rows" className="w-full">
          <NavLink
            href="/docs/overview"
            currentUrl="/docs/installation/"
            onClick={preventNavigation}
          >
            Overview
          </NavLink>
          <NavLink
            href="/docs/installation"
            currentUrl="/docs/installation/"
            onClick={preventNavigation}
          >
            Installation
          </NavLink>
          <NavLink
            href="/docs/installation#options"
            currentUrl="/docs/installation/"
            onClick={preventNavigation}
          >
            Options
          </NavLink>
          <NavLink
            href="/docs/usage"
            currentUrl="/docs/installation/"
            onClick={preventNavigation}
          >
            Usage
          </NavLink>
          {/*
            A link without a destination is HTML's placeholder link: it leaves
            the tab order, and aria-disabled makes it read as unavailable. With
            an href it would still be focusable and still navigate.
           */}
          <NavLink role="link" aria-disabled="true">
            Roadmap
          </NavLink>
        </Nav>
      </Example>

      <Example
        title="Touching rows"
        description="No space between the rows, so neighboring pills touch. Here the page marks the current row itself instead of passing the current URL."
        code={`
          <Nav $gap={0}>
            <NavLink>Overview</NavLink>
            <NavLink>Installation</NavLink>
            <NavLink>Usage</NavLink>
          </Nav>
        `}
      >
        <Nav $gap={0} aria-label="Touching rows" className="w-full">
          <NavLink href="#overview">Overview</NavLink>
          <NavLink href="#installation" aria-current="page">
            Installation
          </NavLink>
          <NavLink href="#usage">Usage</NavLink>
        </Nav>
      </Example>

      <Example
        title="Button group in a list item"
        description="A list item holds a joined button group. Its buttons keep the gap of their group, not the gap between the rows, so each button takes the pointer in all of its box. Only rows take the gap before them, so the gap above the group stays empty."
        code={`
          <Nav>
            <NavLink>Calendar</NavLink>
            <NavItem>
              <ButtonGroup aria-label="Period" $p="none" $gap={0}>
                <Button $border $borderType="border">Day</Button>
                <Button $border $borderType="border">Week</Button>
                <Button $border $borderType="border">Month</Button>
              </ButtonGroup>
            </NavItem>
          </Nav>
        `}
      >
        <Nav aria-label="Button group in a list item" className="w-full">
          <NavLink href="#calendar">Calendar</NavLink>
          <NavItem>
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
          </NavItem>
        </Nav>
      </Example>

      <Example
        title="Hovered link"
        description="$hovered shows the hover state of a link while the pointer is elsewhere, such as on the anchor of an open hovercard. A current link with a quieter $selectedInk takes the hover ink, as it does under the pointer."
        code={`
          <Nav>
            <NavLink>Overview</NavLink>
            <NavLink aria-current="page" $selectedInk={60} $hovered>
              Installation
            </NavLink>
            <NavLink>Usage</NavLink>
          </Nav>
        `}
      >
        <Nav aria-label="Hovered link" className="w-full">
          <NavLink href="#overview">Overview</NavLink>
          <NavLink
            href="#installation"
            aria-current="page"
            $selectedInk={60}
            $hovered
          >
            Installation
          </NavLink>
          <NavLink href="#usage">Usage</NavLink>
        </Nav>
      </Example>

      <Example
        title="Icons"
        description="The icon stays on the first line when a long label wraps."
        code={`
          <Nav $slotSize={5}>
            <NavLink>
              <NavSlot>
                <IconRocket aria-hidden />
              </NavSlot>
              Getting started
            </NavLink>
            <NavLink>
              <NavSlot>
                <IconPalette aria-hidden />
              </NavSlot>
              Styling
            </NavLink>
            <NavLink>
              <NavSlot>
                <IconAccessible aria-hidden />
              </NavSlot>
              …
            </NavLink>
          </Nav>
        `}
      >
        <Nav $slotSize={5} aria-label="Icons" className="w-full max-w-64">
          <NavLink href="#getting-started">
            <NavSlot>
              <IconRocket aria-hidden stroke={1.5} />
            </NavSlot>
            Getting started
          </NavLink>
          <NavLink href="#styling">
            <NavSlot>
              <IconPalette aria-hidden stroke={1.5} />
            </NavSlot>
            Styling
          </NavLink>
          <NavLink href="#accessibility" aria-current="page">
            <NavSlot>
              <IconAccessible aria-hidden stroke={1.5} />
            </NavSlot>
            Accessibility and right-to-left languages
          </NavLink>
        </Nav>
      </Example>

      <Example
        title="Groups"
        description="Labeled groups, each with a list of its own. A label has the padding of a row, and its text aligns with the text of the rows."
        code={`
          <Nav list={false}>
            <NavGroup>
              <NavGroupLabel>Guides</NavGroupLabel>
              <NavList>
                <NavLink>Getting started</NavLink>
                <NavLink>Styling</NavLink>
              </NavList>
            </NavGroup>
            <NavGroup>
              <NavGroupLabel>Reference</NavGroupLabel>
              <NavList>
                <NavLink>
                  <NavLinkLabel>Components</NavLinkLabel>
                  <NavSlot $kind="box">
                    <Badge $kind="solid" $round>12</Badge>
                  </NavSlot>
                </NavLink>
                <NavLink>Hooks</NavLink>
              </NavList>
            </NavGroup>
          </Nav>
        `}
      >
        <Nav list={false} aria-label="Groups" className="w-full">
          <NavGroup>
            <NavGroupLabel>Guides</NavGroupLabel>
            <NavList>
              <NavLink href="#getting-started" aria-current="page">
                Getting started
              </NavLink>
              <NavLink href="#styling">Styling</NavLink>
            </NavList>
          </NavGroup>
          <NavGroup>
            <NavGroupLabel>Reference</NavGroupLabel>
            <NavList>
              <NavLink href="#components">
                <NavLinkLabel>Components</NavLinkLabel>
                <NavSlot $kind="box" className="ms-auto">
                  <Badge $kind="solid" $round>
                    12
                  </Badge>
                </NavSlot>
              </NavLink>
              <NavLink href="#hooks">Hooks</NavLink>
            </NavList>
          </NavGroup>
        </Nav>
      </Example>

      <Example
        title="Groups in a section"
        description="Labeled groups in the body of a section, with a line before each group after the first. An inset line starts and ends with the row backgrounds. Otherwise, the line reaches the edges of the body. The line can be solid, dashed, or dotted."
        code={`
          <Nav>
            <NavDisclosure $split button="Recipes">
              <NavGroup>
                <NavGroupLabel>Layout</NavGroupLabel>
                <NavList>
                  <NavLink>App Shell</NavLink>
                </NavList>
              </NavGroup>
              <NavGroup $divider $dividerInset>
                <NavGroupLabel>Forms</NavGroupLabel>
                <NavList>
                  <NavLink>Checkbox</NavLink>
                  <NavLink>Radio</NavLink>
                </NavList>
              </NavGroup>
              <NavGroup $divider $dividerLine="dashed">
                <NavGroupLabel>Overlays</NavGroupLabel>
                <NavList>
                  <NavLink>Tooltip</NavLink>
                </NavList>
              </NavGroup>
            </NavDisclosure>
          </Nav>
        `}
      >
        <Nav aria-label="Section groups" className="w-full">
          <NavDisclosure
            defaultOpen
            $split
            button={{ children: "Recipes" }}
            content={{ body: { $darken: 0.25 } }}
          >
            <NavGroup>
              <NavGroupLabel>Layout</NavGroupLabel>
              <NavList>
                <NavLink href="#app-shell">App Shell</NavLink>
              </NavList>
            </NavGroup>
            <NavGroup $divider $dividerInset>
              <NavGroupLabel>Forms</NavGroupLabel>
              <NavList>
                <NavLink href="#checkbox" aria-current="page">
                  Checkbox
                </NavLink>
                <NavLink href="#radio">Radio</NavLink>
              </NavList>
            </NavGroup>
            <NavGroup $divider $dividerLine="dashed">
              <NavGroupLabel>Overlays</NavGroupLabel>
              <NavList>
                <NavLink href="#tooltip">Tooltip</NavLink>
              </NavList>
            </NavGroup>
          </NavDisclosure>
        </Nav>
      </Example>

      <Example
        title="Command row"
        description="A button row next to link rows, with the same height and icon column. Its keyboard shortcut goes to the end of the row."
        code={`
          <Nav $slotSize={5}>
            <NavButton>
              <NavSlot>
                <IconSearch aria-hidden />
              </NavSlot>
              <NavButtonContent>Search</NavButtonContent>
              <NavSlot $kind="text">
                <Kbd>⌘K</Kbd>
              </NavSlot>
            </NavButton>
            <NavLink>
              <NavSlot>
                <IconInbox aria-hidden />
              </NavSlot>
              Inbox
            </NavLink>
            <NavLink>
              <NavSlot>
                <IconSettings aria-hidden />
              </NavSlot>
              Settings
            </NavLink>
          </Nav>
        `}
      >
        <Nav $slotSize={5} aria-label="Command row" className="w-full">
          <li>
            <NavButton>
              <NavSlot>
                <IconSearch aria-hidden stroke={1.5} />
              </NavSlot>
              <NavButtonContent>Search</NavButtonContent>
              <NavSlot $kind="text" className="ms-auto">
                <Kbd>⌘K</Kbd>
              </NavSlot>
            </NavButton>
          </li>
          <NavLink href="#inbox">
            <NavSlot>
              <IconInbox aria-hidden stroke={1.5} />
            </NavSlot>
            Inbox
          </NavLink>
          <NavLink href="#settings" aria-current="page">
            <NavSlot>
              <IconSettings aria-hidden stroke={1.5} />
            </NavSlot>
            Settings
          </NavLink>
        </Nav>
      </Example>

      <Example
        title="Disclosures"
        description="Sections that open and close, with a guide line under each icon. A section that holds the current link opens by itself."
        code={`
          <Nav $slotSize={5}>
            <NavDisclosure defaultOpen button={<NavDisclosureButton icon={<IconRocket aria-hidden />}>Getting started</NavDisclosureButton>}>
              <NavList>
                <NavLink>Introduction</NavLink>
                <NavLink>Installation</NavLink>
              </NavList>
            </NavDisclosure>
            <NavDisclosure button={<NavDisclosureButton icon={<IconPalette aria-hidden />}>Styling</NavDisclosureButton>}>
              <NavList>
                <NavLink>Introduction</NavLink>
                <NavLink>Themes</NavLink>
              </NavList>
            </NavDisclosure>
            <NavDisclosure button={<NavDisclosureButton icon={<IconBlocks aria-hidden />}>Composition</NavDisclosureButton>}>
              <NavList>
                <NavLink>Introduction</NavLink>
              </NavList>
            </NavDisclosure>
          </Nav>
        `}
      >
        <Nav $slotSize={5} aria-label="Disclosures" className="w-full">
          <NavDisclosure
            defaultOpen
            button={
              <NavDisclosureButton
                icon={<IconRocket aria-hidden stroke={1.5} />}
              >
                Getting started
              </NavDisclosureButton>
            }
          >
            <NavList>
              <NavLink
                href="/docs/start/introduction"
                currentUrl="/docs/styling/introduction"
                onClick={preventNavigation}
              >
                Introduction
              </NavLink>
              <NavLink
                href="/docs/start/installation"
                currentUrl="/docs/styling/introduction"
                onClick={preventNavigation}
              >
                Installation
              </NavLink>
            </NavList>
          </NavDisclosure>
          <NavDisclosure
            button={
              <NavDisclosureButton
                icon={<IconPalette aria-hidden stroke={1.5} />}
              >
                Styling
              </NavDisclosureButton>
            }
          >
            <NavList>
              <NavLink
                href="/docs/styling/introduction"
                currentUrl="/docs/styling/introduction"
                onClick={preventNavigation}
              >
                Introduction
              </NavLink>
              <NavLink
                href="/docs/styling/themes"
                currentUrl="/docs/styling/introduction"
                onClick={preventNavigation}
              >
                Themes
              </NavLink>
            </NavList>
          </NavDisclosure>
          <NavDisclosure
            button={
              <NavDisclosureButton
                icon={<IconBlocks aria-hidden stroke={1.5} />}
              >
                Composition
              </NavDisclosureButton>
            }
          >
            <NavList>
              <NavLink
                href="/docs/composition/introduction"
                currentUrl="/docs/styling/introduction"
                onClick={preventNavigation}
              >
                Introduction
              </NavLink>
            </NavList>
          </NavDisclosure>
        </Nav>
      </Example>

      {(["ltr", "rtl"] as const).map((dir) => (
        <Example
          key={dir}
          title={`Disclosures without icons (${dir})`}
          description="A start indicator gives the guide its own column. Labels and child links align in each nested section."
          code={`
            <Nav dir="${dir}">
              <NavDisclosure button="Documentation" defaultOpen>
                <NavList>
                  <NavLink href="#overview">Overview</NavLink>
                  <NavDisclosure button="Components" defaultOpen>
                    <NavList>
                      <NavLink href="#buttons">Buttons</NavLink>
                      <NavLink href="#dialogs">Dialogs</NavLink>
                    </NavList>
                  </NavDisclosure>
                </NavList>
              </NavDisclosure>
            </Nav>
          `}
        >
          <Nav
            dir={dir}
            aria-label={`Disclosures without icons (${dir})`}
            className="w-full"
          >
            <NavDisclosure button="Documentation" defaultOpen>
              <NavList>
                <NavLink href="#overview" onClick={preventNavigation}>
                  Overview
                </NavLink>
                <NavDisclosure button="Components" defaultOpen>
                  <NavList>
                    <NavLink href="#buttons" onClick={preventNavigation}>
                      Buttons
                    </NavLink>
                    <NavLink href="#dialogs" onClick={preventNavigation}>
                      Dialogs
                    </NavLink>
                  </NavList>
                </NavDisclosure>
              </NavList>
            </NavDisclosure>
          </Nav>
        </Example>
      ))}

      <Example
        title="Nested disclosures"
        description="A section inside a section, both closed at first. The current link deep inside opens every section around it, and its surface shows there."
        code={`
          <Nav $slotSize={5}>
            <NavDisclosure button={<NavDisclosureButton icon={<IconBlocks aria-hidden />}>Components</NavDisclosureButton>}>
              <NavList>
                <NavLink>Overview</NavLink>
                <NavDisclosure button={<NavDisclosureButton icon={<IconForms aria-hidden />}>Forms</NavDisclosureButton>}>
                  <NavList>
                    <NavLink>Checkbox</NavLink>
                    <NavLink>Radio</NavLink>
                  </NavList>
                </NavDisclosure>
                <NavLink>Tabs</NavLink>
              </NavList>
            </NavDisclosure>
          </Nav>
        `}
      >
        <Nav $slotSize={5} aria-label="Nested disclosures" className="w-full">
          <NavDisclosure
            button={
              <NavDisclosureButton
                icon={<IconBlocks aria-hidden stroke={1.5} />}
              >
                Components
              </NavDisclosureButton>
            }
          >
            <NavList>
              <NavLink
                href="/docs/components/overview"
                currentUrl="/docs/components/forms/checkbox/"
                onClick={preventNavigation}
              >
                Overview
              </NavLink>
              <NavDisclosure
                button={
                  <NavDisclosureButton
                    icon={<IconForms aria-hidden stroke={1.5} />}
                  >
                    Forms
                  </NavDisclosureButton>
                }
              >
                <NavList>
                  <NavLink
                    href="/docs/components/forms/checkbox"
                    currentUrl="/docs/components/forms/checkbox/"
                    onClick={preventNavigation}
                  >
                    Checkbox
                  </NavLink>
                  <NavLink
                    href="/docs/components/forms/radio"
                    currentUrl="/docs/components/forms/checkbox/"
                    onClick={preventNavigation}
                  >
                    Radio
                  </NavLink>
                </NavList>
              </NavDisclosure>
              <NavLink
                href="/docs/components/tabs"
                currentUrl="/docs/components/forms/checkbox/"
                onClick={preventNavigation}
              >
                Tabs
              </NavLink>
            </NavList>
          </NavDisclosure>
        </Nav>
      </Example>

      <Example
        title="Bar on the guide line"
        description="A thin bar on the guide line marks the current row, which keeps its own surface. Click a link in the other section to move the bar."
        code={`
          <Nav $slotSize={5} bar>
            <NavDisclosure defaultOpen button={<NavDisclosureButton icon={<IconRocket aria-hidden />} />}>
              <NavList>
                <NavLink>Introduction</NavLink>
              </NavList>
            </NavDisclosure>
          </Nav>
        `}
      >
        <DemoSections
          aria-label="Bar on the guide line"
          bar
          className="w-full"
        />
      </Example>

      <Example
        title="Small rows on the guide line"
        description="Nested rows with a smaller font keep the bar on the guide, which follows the section's font."
        code={`
          <Nav $slotSize={5} bar>
            <NavDisclosure defaultOpen button={<NavDisclosureButton icon={<IconRocket aria-hidden />} />}>
              <NavList>
                <NavLink $size="sm">Introduction</NavLink>
              </NavList>
            </NavDisclosure>
          </Nav>
        `}
      >
        <DemoSections
          aria-label="Small rows on the guide line"
          bar
          linkSize="sm"
          className="w-full"
        />
      </Example>

      <Example
        title="Bar beside a surface"
        description="A brand bar and the row surface mark the current row together. The bar stays on the guide line."
        code={`
          <Nav $slotSize={5} bar={…}>
            <NavDisclosure defaultOpen button={<NavDisclosureButton icon={<IconRocket aria-hidden />} />}>
              <NavList>
                <NavLink>Introduction</NavLink>
              </NavList>
            </NavDisclosure>
          </Nav>
        `}
      >
        <DemoSections
          aria-label="Bar beside a surface"
          bar={{ $layer: "brand" }}
          className="w-full"
        />
      </Example>

      <Example
        title="Bar without a guide"
        description="With no guide line around the row, the bar sits on the start edge of the current row."
        code={`
          <Nav bar={{ $offset: 0 }}>
            <NavLink>Overview</NavLink>
            <NavLink>Installation</NavLink>
            <NavLink>Usage</NavLink>
            <NavLink>Changelog</NavLink>
          </Nav>
        `}
      >
        <DemoNav
          aria-label="Bar without a guide"
          bar={{ $offset: 0 }}
          className="w-full"
        />
      </Example>

      <Example
        title="Bar at the end"
        description="The bar sits on the end edge of the current row."
        code={`
          <Nav bar={{ $side: "end", $offset: 0 }}>
            <NavLink>Overview</NavLink>
            <NavLink>Installation</NavLink>
            <NavLink>Usage</NavLink>
            <NavLink>Changelog</NavLink>
          </Nav>
        `}
      >
        <DemoNav
          aria-label="Bar at the end"
          bar={{ $side: "end", $offset: 0 }}
          className="w-full"
        />
      </Example>

      <Example
        title="Divider before the rows"
        description="The line runs before the rows on a square side, and the bar of the current row covers it. The corners on the other side stay round."
        code={`
          <Nav $layer $divider="start" bar>
            <NavLink>Overview</NavLink>
            <NavLink>Installation</NavLink>
            <NavLink>Usage</NavLink>
            <NavLink>Changelog</NavLink>
          </Nav>
        `}
      >
        <DemoNav
          aria-label="Divider before the rows"
          $layer
          $divider="start"
          bar
          className="w-full"
        />
      </Example>

      <Example
        title="Divider after the rows"
        description="The line runs after the rows, and a bar at the end covers it."
        code={`
          <Nav $layer $divider bar={{ $side: "end" }}>
            <NavLink>Overview</NavLink>
            <NavLink>Installation</NavLink>
            <NavLink>Usage</NavLink>
            <NavLink>Changelog</NavLink>
          </Nav>
        `}
      >
        <DemoNav
          aria-label="Divider after the rows"
          $layer
          $divider
          bar={{ $side: "end" }}
          className="w-full"
        />
      </Example>

      <Example
        title="Divider above a row"
        description="The line runs above a horizontal navigation, and a bar at the start covers it."
        code={`
          <Nav $layout="horizontal" $layer $divider="start" bar={{ $side: "start" }}>
            <NavLink>Overview</NavLink>
            <NavLink>Installation</NavLink>
            <NavLink>Usage</NavLink>
            <NavLink>Changelog</NavLink>
          </Nav>
        `}
      >
        <DemoNav
          aria-label="Divider above a row"
          $layout="horizontal"
          $layer
          $divider="start"
          bar={{ $side: "start" }}
          className="w-full"
        />
      </Example>

      <Example
        title="Short bar in the padding"
        description="The bar sits in the middle of the frame padding, away from both the navigation edge and the row. It is shorter than the row by the row's corner radius."
        code={`
          <Nav
            $p={3}
            $rounded="3xl"
            $border
            bar={{ $offset: "halfway" }}
          >
            <NavLink>Overview</NavLink>
            <NavLink>Installation</NavLink>
            <NavLink>Usage</NavLink>
            <NavLink>Changelog</NavLink>
          </Nav>
        `}
      >
        <DemoNav
          aria-label="Short bar in the padding"
          $p={3}
          $rounded="3xl"
          $border
          bar={{ $offset: "halfway" }}
          className="w-full"
        />
      </Example>

      <Example
        title="Short bar beside pill rows"
        description="The rows of a pill-shaped navigation have round ends. The bar is shorter than the current row by the radius of its round ends, which is half the row height."
        code={`
          <Nav
            $layout="horizontal"
            $p={2}
            $rounded="full"
            $border
            bar={{ $offset: "halfway" }}
          >
            <NavLink text="Overview" />
            <NavLink text="Installation" />
            <NavLink text="Usage" />
            <NavLink text="Changelog" />
          </Nav>
        `}
      >
        <DemoNav
          aria-label="Short bar beside pill rows"
          $layout="horizontal"
          $p={2}
          $rounded="full"
          $border
          bar={{ $offset: "halfway" }}
          className="max-w-full"
        />
      </Example>

      <Example
        title="Room at the round ends of pill rows"
        description="Pill rows that balance their round ends move their labels in from the curve. The bar after the label floats over the row, so the label still counts as the last item and gets the room at both ends."
        code={`
          <Nav
            $layout="horizontal"
            $p={2}
            $rounded="full"
            $border
            bar={{ $offset: "halfway" }}
          >
            <NavLink $balanceRoundEnds text="Overview" />
            <NavLink $balanceRoundEnds text="Installation" />
            <NavLink $balanceRoundEnds text="Usage" />
            <NavLink $balanceRoundEnds text="Changelog" />
          </Nav>
        `}
      >
        <DemoNav
          aria-label="Room at the round ends of pill rows"
          $layout="horizontal"
          $p={2}
          $rounded="full"
          $border
          bar={{ $offset: "halfway" }}
          linkBalanceRoundEnds
          className="max-w-full"
        />
      </Example>

      <Example
        title="Angular icons at the round ends of pill rows"
        description="A slot with an angular icon moves away from the round end of a pill row by a share of its icon size. A slot after the label keeps that room with the auto margin of navigation slots."
        code={`
          <Nav>
            <NavLink $rounded="full" $forceRounded>
              <NavSlot $roundEndInset="md">
                <IconAlertTriangle aria-hidden />
              </NavSlot>
              <NavLinkLabel>Incidents</NavLinkLabel>
            </NavLink>
            <NavLink $rounded="full" $forceRounded>
              <NavLinkLabel>Billing</NavLinkLabel>
              <NavSlot $roundEndInset="lg">
                <IconLock aria-hidden />
              </NavSlot>
            </NavLink>
          </Nav>
        `}
      >
        <Nav
          aria-label="Angular icons at the round ends of pill rows"
          className="w-full"
        >
          <NavLink href="#incidents" $rounded="full" $forceRounded>
            <NavSlot $roundEndInset="md">
              <IconAlertTriangle aria-hidden stroke={1.5} />
            </NavSlot>
            <NavLinkLabel>Incidents</NavLinkLabel>
          </NavLink>
          <NavLink href="#billing" $rounded="full" $forceRounded>
            <NavLinkLabel>Billing</NavLinkLabel>
            <NavSlot $roundEndInset="lg">
              <IconLock aria-hidden stroke={1.5} />
            </NavSlot>
          </NavLink>
        </Nav>
      </Example>

      {(["ltr", "rtl"] as const).map((dir) => (
        <Example
          key={dir}
          title={`End bar across sections (${dir})`}
          description="A bar on the end edge marks the current row among the top-level links and in the open sections alike. The rows of a section end where their button ends and sit one nav gap under it, where their guide starts too, so the bar keeps one line. A body the caller pads keeps its rows on the label and insets their end edge, and the bar, by that padding."
          code={`
            <Nav dir="${dir}" bar={{ $side: "end", $offset: 0 }}>
              <NavLink>Overview</NavLink>
              <NavDisclosure
                defaultOpen
                button={<NavDisclosureButton icon={<IconPalette aria-hidden />}>Styling</NavDisclosureButton>}
              >
                <NavList>
                  <NavLink>Themes</NavLink>
                </NavList>
              </NavDisclosure>
              <NavDisclosure
                defaultOpen
                button={<NavDisclosureButton indicator="chevron-right-end">Components</NavDisclosureButton>}
                content={{ guide: false }}
              >
                <NavList>
                  <NavLink>Button</NavLink>
                </NavList>
              </NavDisclosure>
              <NavDisclosure
                defaultOpen
                button={<NavDisclosureButton indicator="chevron-right-end">Padded</NavDisclosureButton>}
                content={{ guide: false, body: { $p: 3 } }}
              >
                <NavList>
                  <NavLink>Alpha</NavLink>
                </NavList>
              </NavDisclosure>
            </Nav>
          `}
        >
          <EndBarSections dir={dir} />
        </Example>
      ))}

      <Example
        title="Rows of a padded section"
        description="A section body padded more than the radius of its rows. Its links, a button row, and a nested section keep the radius of the section rows, like the rows of a section without padding. Audit log sets its own radius, which it keeps."
        code={`
          <Nav>
            <NavDisclosure
              button={<NavDisclosureButton>Workspace</NavDisclosureButton>}
              content={{ guide: false, body: { $p: 3 } }}
            >
              <NavList>
                <NavLink>Members</NavLink>
                <li>
                  <NavButton>
                    <NavButtonContent>Invite</NavButtonContent>
                  </NavButton>
                </li>
                <NavDisclosure button={<NavDisclosureButton>Billing</NavDisclosureButton>}>
                  <NavList>
                    <NavLink>Invoices</NavLink>
                  </NavList>
                </NavDisclosure>
                <NavLink $rounded="lg">Audit log</NavLink>
              </NavList>
            </NavDisclosure>
          </Nav>
        `}
      >
        <Nav aria-label="Rows of a padded section" className="w-full">
          <NavDisclosure
            defaultOpen
            button={<NavDisclosureButton>Workspace</NavDisclosureButton>}
            content={{ guide: false, body: { $p: 3 } }}
          >
            <NavList>
              <NavLink
                href="#members"
                aria-current="page"
                onClick={preventNavigation}
              >
                Members
              </NavLink>
              <li>
                <NavButton>
                  <NavButtonContent>Invite</NavButtonContent>
                </NavButton>
              </li>
              <NavDisclosure
                defaultOpen
                button={<NavDisclosureButton>Billing</NavDisclosureButton>}
              >
                <NavList>
                  <NavLink href="#invoices" onClick={preventNavigation}>
                    Invoices
                  </NavLink>
                </NavList>
              </NavDisclosure>
              <NavLink
                href="#audit-log"
                $rounded="lg"
                onClick={preventNavigation}
              >
                Audit log
              </NavLink>
            </NavList>
          </NavDisclosure>
        </Nav>
      </Example>

      <Example
        title="Covering card in a padded split section"
        description="A split section padded more than the radius of its rows, with a covering card at the end of its body. The card reaches the edges of the body and follows the bottom corners of the section."
        code={`
          <Nav>
            <NavDisclosure $split $p={5} button="Team">
              <NavList>
                <NavLink>Members</NavLink>
              </NavList>
              <Frame $cover $layer="brand" $p={3}>Invite your team</Frame>
            </NavDisclosure>
          </Nav>
        `}
      >
        <Nav aria-label="Covering card in a padded section" className="w-full">
          <NavDisclosure
            defaultOpen
            $split
            $p={5}
            button={{ children: "Team" }}
          >
            <NavList>
              <NavLink href="#team-members" onClick={preventNavigation}>
                Members
              </NavLink>
            </NavList>
            <Frame $cover $layer="brand" $p={3}>
              Invite your team
            </Frame>
          </NavDisclosure>
        </Nav>
      </Example>

      <Example
        title="Empty, false, and unknown current values"
        description="Idle links carry an empty or false aria-current, which does not count as current, and the current link carries a token ARIA does not list, which does. The rows, the bar, and the guide line follow only the current link. Click a link to move it. With the current link in the section, close the section to leave no current row in view."
        code={`
          <Nav $slotSize={5} bar={{ $offset: "edge" }}>
            <NavLink aria-current="active">Overview</NavLink>
            <NavDisclosure
              defaultOpen
              button={<NavDisclosureButton icon={<IconPalette aria-hidden />}>Styling</NavDisclosureButton>}
            >
              <NavList>
                <NavLink aria-current="">Themes</NavLink>
                <NavLink aria-current={false}>Tokens</NavLink>
              </NavList>
            </NavDisclosure>
            <NavLink aria-current={false}>Changelog</NavLink>
          </Nav>
        `}
      >
        <LooseCurrentSections />
      </Example>

      <Example
        title="Sidebar"
        description="A documentation sidebar. The current surface moves between sections on click."
        code={`
          <Frame render={<aside />} $p={2} $rounded="2xl" $lightnessOffset={0.5} $border>
            <NavButton render={<a />}>
              <NavSlot>
                <IconHexagon aria-hidden />
              </NavSlot>
              <NavButtonContent>Ariakit UI</NavButtonContent>
              <NavSlot $kind="box">
                <Badge $kind="solid">beta</Badge>
              </NavSlot>
            </NavButton>
            <Nav $p="none">
              <NavDisclosure defaultOpen button={<NavDisclosureButton icon={<IconRocket aria-hidden />} />}>
                <NavList>
                  <NavLink>Introduction</NavLink>
                </NavList>
              </NavDisclosure>
            </Nav>
          </Frame>
        `}
      >
        <DocumentationSidebar />
      </Example>

      <Example
        title="Right to left groups"
        description="In a right-to-left direction the labels, the icons, the badge and the shortcut are mirrored. The shortcut keeps its keys in order."
        code={`
          <div dir="rtl">
            <Nav list={false} $slotSize={5}>
              <NavGroup>
                <NavGroupLabel>الأدلة</NavGroupLabel>
                <NavList>
                  <NavLink>
                    <NavSlot>
                      <IconRocket aria-hidden />
                    </NavSlot>
                    البدء
                  </NavLink>
                  <NavLink>
                    <NavSlot>
                      <IconPalette aria-hidden />
                    </NavSlot>
                    التنسيق
                  </NavLink>
                </NavList>
              </NavGroup>
              <NavGroup>
                <NavGroupLabel>المرجع</NavGroupLabel>
                <NavList>
                  <NavLink>
                    <NavSlot>
                      <IconFileCode aria-hidden />
                    </NavSlot>
                    <NavLinkLabel>المكونات</NavLinkLabel>
                    <NavSlot $kind="box">
                      <Badge $kind="solid" $round>12</Badge>
                    </NavSlot>
                  </NavLink>
                  <NavButton>
                    <NavSlot>
                      <IconSearch aria-hidden />
                    </NavSlot>
                    <NavButtonContent>بحث</NavButtonContent>
                    <NavSlot $kind="text">
                      <Kbd>⌘K</Kbd>
                    </NavSlot>
                  </NavButton>
                </NavList>
              </NavGroup>
            </Nav>
          </div>
        `}
      >
        <div dir="rtl" lang="ar" className="w-full">
          <Nav list={false} $slotSize={5} aria-label="التنقل">
            <NavGroup>
              <NavGroupLabel>الأدلة</NavGroupLabel>
              <NavList>
                <NavLink href="#start">
                  <NavSlot>
                    <IconRocket aria-hidden stroke={1.5} />
                  </NavSlot>
                  البدء
                </NavLink>
                <NavLink href="#styling" aria-current="page">
                  <NavSlot>
                    <IconPalette aria-hidden stroke={1.5} />
                  </NavSlot>
                  التنسيق
                </NavLink>
              </NavList>
            </NavGroup>
            <NavGroup>
              <NavGroupLabel>المرجع</NavGroupLabel>
              <NavList>
                <NavLink href="#components">
                  <NavSlot>
                    <IconFileCode aria-hidden stroke={1.5} />
                  </NavSlot>
                  <NavLinkLabel>المكونات</NavLinkLabel>
                  <NavSlot $kind="box" className="ms-auto">
                    <Badge $kind="solid" $round>
                      12
                    </Badge>
                  </NavSlot>
                </NavLink>
                <li>
                  <NavButton>
                    <NavSlot>
                      <IconSearch aria-hidden stroke={1.5} />
                    </NavSlot>
                    <NavButtonContent>بحث</NavButtonContent>
                    <NavSlot $kind="text" className="ms-auto">
                      <Kbd>⌘K</Kbd>
                    </NavSlot>
                  </NavButton>
                </li>
              </NavList>
            </NavGroup>
          </Nav>
        </div>
      </Example>

      <Example
        title="Right to left disclosures"
        description="In a right-to-left direction the guide lines, the indents and the bar are mirrored, and the closed chevron points left."
        code={`
          <div dir="rtl">
            <Nav $slotSize={5} bar>
              <NavDisclosure defaultOpen button={<NavDisclosureButton icon={<IconRocket aria-hidden />}>البدء</NavDisclosureButton>}>
                <NavList>
                  <NavLink>مقدمة</NavLink>
                  <NavLink>التثبيت</NavLink>
                </NavList>
              </NavDisclosure>
              <NavDisclosure button={<NavDisclosureButton icon={<IconPalette aria-hidden />}>التنسيق</NavDisclosureButton>}>
                <NavList>
                  <NavLink>السمات</NavLink>
                </NavList>
              </NavDisclosure>
            </Nav>
          </div>
        `}
      >
        <div dir="rtl" lang="ar" className="w-full">
          <Nav $slotSize={5} bar aria-label="الأقسام">
            <NavDisclosure
              defaultOpen
              button={
                <NavDisclosureButton
                  icon={<IconRocket aria-hidden stroke={1.5} />}
                >
                  البدء
                </NavDisclosureButton>
              }
            >
              <NavList>
                <NavLink href="#intro" aria-current="page">
                  مقدمة
                </NavLink>
                <NavLink href="#install">التثبيت</NavLink>
              </NavList>
            </NavDisclosure>
            <NavDisclosure
              button={
                <NavDisclosureButton
                  icon={<IconPalette aria-hidden stroke={1.5} />}
                >
                  التنسيق
                </NavDisclosureButton>
              }
            >
              <NavList>
                <NavLink href="#themes">السمات</NavLink>
              </NavList>
            </NavDisclosure>
          </Nav>
        </div>
      </Example>

      <Example
        title="On a brand layer"
        description="On a strong brand color, the rows, the current surface and the disabled text adapt to the brand surface."
        code={`
          <Frame $layer="brand" $rounded="xl" $p={4}>
            <Nav>
              <NavLink>Overview</NavLink>
              <NavLink>Installation</NavLink>
              <NavLink>Usage</NavLink>
              <NavLink>Roadmap</NavLink>
            </Nav>
          </Frame>
        `}
      >
        {/*
          In this box, the padding is twice the radius of the frame, so the nav
          keeps its own radius, and its rows follow it instead of turning square
          to stay concentric with the frame.
        */}
        <Frame $layer="brand" $rounded="xl" $p={4} className="w-full">
          <Nav aria-label="On a brand layer">
            <NavLink href="#overview">Overview</NavLink>
            <NavLink href="#installation" aria-current="page">
              Installation
            </NavLink>
            <NavLink href="#usage">Usage</NavLink>
            <NavLink role="link" aria-disabled="true">
              Roadmap
            </NavLink>
          </Nav>
        </Frame>
      </Example>

      {/*
        Regression fixtures: Nav scenarios migrated from the nav-interactions
        sandbox.
      */}
      <Example
        title="Current page in a dialog"
        description="A current link inside an unrelated non-modal dialog leaves the dialog closed."
        code={`
          <ak.DialogProvider>
            <ak.DialogDisclosure>Open navigation dialog</ak.DialogDisclosure>
            <ak.Dialog>
              <Nav>
                <NavLink>Documentation</NavLink>
              </Nav>
              <ak.DialogDismiss>Close navigation dialog</ak.DialogDismiss>
            </ak.Dialog>
          </ak.DialogProvider>
        `}
      >
        <Ariakit.DialogProvider>
          <Ariakit.DialogDisclosure>
            Open navigation dialog
          </Ariakit.DialogDisclosure>
          <Ariakit.Dialog aria-label="Navigation dialog" modal={false}>
            <Nav>
              <NavLink href="/docs" currentUrl="/docs">
                Documentation
              </NavLink>
            </Nav>
            <Ariakit.DialogDismiss>
              Close navigation dialog
            </Ariakit.DialogDismiss>
          </Ariakit.Dialog>
        </Ariakit.DialogProvider>
      </Example>

      <Example
        title="Section across an unrelated provider"
        description="A current link opens its section even when an unrelated dialog provider sits between them, and it leaves that dialog closed."
        code={`
          <Nav>
            <NavDisclosure button="Account pages">
              <ak.DialogProvider>
                <ak.DialogDisclosure>Open account settings</ak.DialogDisclosure>
                <NavList>
                  <NavLink>Account overview</NavLink>
                </NavList>
                <ak.Dialog>
                  <ak.DialogHeading>Account settings</ak.DialogHeading>
                  <ak.DialogDismiss>Close account settings</ak.DialogDismiss>
                </ak.Dialog>
              </ak.DialogProvider>
            </NavDisclosure>
          </Nav>
        `}
      >
        <Nav>
          <NavDisclosure button="Account pages">
            <Ariakit.DialogProvider>
              <Ariakit.DialogDisclosure>
                Open account settings
              </Ariakit.DialogDisclosure>
              <NavList>
                <NavLink href="/account" currentUrl="/account">
                  Account overview
                </NavLink>
              </NavList>
              <Ariakit.Dialog aria-label="Account settings" modal={false}>
                <Ariakit.DialogHeading>Account settings</Ariakit.DialogHeading>
                <Ariakit.DialogDismiss>
                  Close account settings
                </Ariakit.DialogDismiss>
              </Ariakit.Dialog>
            </Ariakit.DialogProvider>
          </NavDisclosure>
        </Nav>
      </Example>

      <Example
        title="Explicit disclosure parts"
        description="An explicit NavDisclosureButton and NavDisclosureContent, without the button prop, render exactly one button and one content."
        code={`
          <Nav>
            <NavDisclosure>
              <NavDisclosureButton>Project pages</NavDisclosureButton>
              <NavDisclosureContent>
                <NavList>
                  <NavLink>All projects</NavLink>
                </NavList>
              </NavDisclosureContent>
            </NavDisclosure>
          </Nav>
        `}
      >
        <Nav aria-label="Project navigation">
          <NavDisclosure>
            <NavDisclosureButton>Project pages</NavDisclosureButton>
            <NavDisclosureContent>
              <NavList>
                <NavLink href="/projects" currentUrl="/account">
                  All projects
                </NavLink>
              </NavList>
            </NavDisclosureContent>
          </NavDisclosure>
        </Nav>
      </Example>

      <Example
        title="Disclosure badges"
        description="An explicit label keeps its NavSlot badge beside the text, with or without a description."
        code={`
          <NavDisclosureButton label="Team pages" description="All pages in this workspace">
            <NavSlot $kind="box">
              <Badge $kind="solid" $round>3</Badge>
            </NavSlot>
          </NavDisclosureButton>
        `}
      >
        <Nav>
          <NavDisclosure defaultOpen>
            <NavDisclosureButton label="Project pages">
              <NavSlot $kind="box">
                <Badge $kind="solid" $round>
                  3
                </Badge>
              </NavSlot>
            </NavDisclosureButton>
            <NavDisclosureContent>
              <NavList>
                <NavLink href="/pages/settings" currentUrl="/account">
                  Manage project pages
                </NavLink>
              </NavList>
            </NavDisclosureContent>
          </NavDisclosure>
          <NavDisclosure defaultOpen>
            <NavDisclosureButton
              label={<CustomLabel id="nav-pages-label">Team pages</CustomLabel>}
              description="All pages in this workspace"
            >
              <NavSlot $kind="box">
                <Badge $kind="solid" $round>
                  3
                </Badge>
              </NavSlot>
            </NavDisclosureButton>
            <NavDisclosureContent>
              <NavList>
                <NavLink href="/pages/settings" currentUrl="/account">
                  Manage team pages
                </NavLink>
              </NavList>
            </NavDisclosureContent>
          </NavDisclosure>

          <NavDisclosure>
            <NavDisclosureButton
              label={
                <>
                  Account <strong>pages</strong>
                </>
              }
              description="Manage account pages"
            >
              <NavSlot $kind="box">
                <Badge $kind="solid" $round>
                  3
                </Badge>
              </NavSlot>
            </NavDisclosureButton>
            <NavDisclosureContent>
              <p>Update account pages</p>
            </NavDisclosureContent>
          </NavDisclosure>
        </Nav>
      </Example>

      <Example
        title="Badges and avatars"
        description="A badge or an avatar in a box NavSlot takes the nav's slot size before or after the label, in a link row and a section row alike, so its label lines up with the icon rows. Without a slot size, a box after the label takes the line height. A badge is round, so one digit fits the slot size. The select changes the nav's slot size."
        code={`
          <Nav $slotSize={5}>
            <NavDisclosure defaultOpen button={
              <NavDisclosureButton icon={<IconInbox aria-hidden />} label="Inbox">
                <NavSlot $kind="box">
                  <Badge $kind="solid" $round>12</Badge>
                </NavSlot>
              </NavDisclosureButton>
            }>
              <NavList>
                <NavLink>Unread</NavLink>
                <NavLink>Archive</NavLink>
              </NavList>
            </NavDisclosure>
            <NavDisclosure button={
              <NavDisclosureButton icon={<IconPalette aria-hidden />} label="Design">
                <NavSlot $kind="box"><Avatar>MK</Avatar></NavSlot>
              </NavDisclosureButton>
            }>
              <NavList>
                <NavLink>Members</NavLink>
              </NavList>
            </NavDisclosure>
            <NavLink>
              <NavSlot>
                <IconFileCode aria-hidden />
              </NavSlot>
              <NavLinkLabel>Drafts</NavLinkLabel>
              <NavSlot $kind="box">
                <Badge $kind="solid" $round>3</Badge>
              </NavSlot>
            </NavLink>
            <NavLink>
              <NavSlot>
                <IconSettings aria-hidden />
              </NavSlot>
              <NavLinkLabel>Profile</NavLinkLabel>
              <NavSlot $kind="box"><Avatar>JD</Avatar></NavSlot>
            </NavLink>
            <NavLink>
              <NavSlot $kind="box">
                <Badge $kind="solid" $round>9</Badge>
              </NavSlot>
              <NavLinkLabel>Notifications</NavLinkLabel>
            </NavLink>
            <NavLink>
              <NavSlot $kind="box"><Avatar>AL</Avatar></NavSlot>
              <NavLinkLabel>Ana Lima</NavLinkLabel>
            </NavLink>
          </Nav>
        `}
      >
        <BadgesAndAvatars />
      </Example>

      <Example
        title="Slot overrides"
        description="One slot takes a size of its own, and a section sizes every slot inside it. The label after a larger slot starts where it would in a nav of that size."
        code={`
          <Nav $slotSize={5}>
            <NavLink>
              <NavSlot>
                <IconInbox aria-hidden />
              </NavSlot>
              <NavLinkLabel>Inbox</NavLinkLabel>
            </NavLink>
            <NavLink>
              <NavSlot $size={8}>
                <IconSettings aria-hidden />
              </NavSlot>
              <NavLinkLabel>Settings</NavLinkLabel>
            </NavLink>
            <NavDisclosure $slotSize={8} defaultOpen button={
              <NavDisclosureButton icon={<IconPalette aria-hidden />} label="Design">
                <NavSlot $kind="box">
                  <Badge $kind="solid" $round>4</Badge>
                </NavSlot>
              </NavDisclosureButton>
            }>
              <NavList>
                <NavLink>
                  <NavSlot>
                    <IconFileCode aria-hidden />
                  </NavSlot>
                  <NavLinkLabel>Guidelines</NavLinkLabel>
                </NavLink>
                <NavLink>
                  <NavSlot $kind="box"><Avatar>MK</Avatar></NavSlot>
                  <NavLinkLabel>Members</NavLinkLabel>
                </NavLink>
                <NavDisclosure $slotSize={5} defaultOpen button={
                  <NavDisclosureButton icon={<IconBlocks aria-hidden />} label="Tokens" />
                }>
                  <NavList>
                    <NavLink>
                      <NavSlot>
                        <IconHexagon aria-hidden />
                      </NavSlot>
                      <NavLinkLabel>Colors</NavLinkLabel>
                    </NavLink>
                  </NavList>
                </NavDisclosure>
              </NavList>
            </NavDisclosure>
          </Nav>
        `}
      >
        <Nav $slotSize={5} aria-label="Slot overrides" className="w-full">
          <NavLink href="#inbox">
            <NavSlot>
              <IconInbox aria-hidden stroke={1.5} />
            </NavSlot>
            <NavLinkLabel>Inbox</NavLinkLabel>
          </NavLink>
          <NavLink href="#settings">
            <NavSlot $size={8}>
              <IconSettings aria-hidden stroke={1.5} />
            </NavSlot>
            <NavLinkLabel>Settings</NavLinkLabel>
          </NavLink>
          <NavDisclosure
            $slotSize={8}
            defaultOpen
            button={
              <NavDisclosureButton
                icon={<IconPalette aria-hidden stroke={1.5} />}
                label="Design"
              >
                <NavSlot $kind="box">
                  <Badge $kind="solid" $round>
                    4
                  </Badge>
                </NavSlot>
              </NavDisclosureButton>
            }
          >
            <NavList>
              <NavLink href="#guidelines">
                <NavSlot>
                  <IconFileCode aria-hidden stroke={1.5} />
                </NavSlot>
                <NavLinkLabel>Guidelines</NavLinkLabel>
              </NavLink>
              <NavLink href="#members">
                <NavSlot $kind="box">
                  <Avatar>MK</Avatar>
                </NavSlot>
                <NavLinkLabel>Members</NavLinkLabel>
              </NavLink>
              <NavDisclosure
                $slotSize={5}
                defaultOpen
                button={
                  <NavDisclosureButton
                    icon={<IconBlocks aria-hidden stroke={1.5} />}
                    label="Tokens"
                  />
                }
              >
                <NavList>
                  <NavLink href="#colors">
                    <NavSlot>
                      <IconHexagon aria-hidden stroke={1.5} />
                    </NavSlot>
                    <NavLinkLabel>Colors</NavLinkLabel>
                  </NavLink>
                </NavList>
              </NavDisclosure>
            </NavList>
          </NavDisclosure>
        </Nav>
      </Example>

      <Example
        title="Initials"
        description="Without a slot size, the slots take the text size. The initials scale with the avatar, so two wide letters still fit."
        code={`
          <Nav>
            <NavLink>
              <NavSlot $kind="box"><Avatar>WW</Avatar></NavSlot>
              <NavLinkLabel>Will Williams</NavLinkLabel>
            </NavLink>
            <NavLink>
              <NavSlot>
                <IconInbox aria-hidden />
              </NavSlot>
              <NavLinkLabel>Inbox</NavLinkLabel>
            </NavLink>
          </Nav>
        `}
      >
        <Nav aria-label="Initials" className="w-full">
          <NavLink href="#will-williams">
            <NavSlot $kind="box">
              <Avatar>WW</Avatar>
            </NavSlot>
            <NavLinkLabel>Will Williams</NavLinkLabel>
          </NavLink>
          <NavLink href="#inbox">
            <NavSlot>
              <IconInbox aria-hidden stroke={1.5} />
            </NavSlot>
            <NavLinkLabel>Inbox</NavLinkLabel>
          </NavLink>
        </Nav>
      </Example>

      <Example
        title="Custom label styles"
        description="A caller's className and style on NavButtonContent survive next to its own classes."
        code={`
          <Nav>
            <NavButton>
              <NavSlot>A</NavSlot>
              <NavButtonContent>Account menu</NavButtonContent>
            </NavButton>
          </Nav>
        `}
      >
        <Nav aria-label="Account navigation">
          <li>
            <NavButton>
              <NavSlot aria-hidden>A</NavSlot>
              <NavButtonContent
                className="font-semibold"
                style={{ color: "rgb(128, 0, 128)" }}
              >
                Account menu
              </NavButtonContent>
            </NavButton>
          </li>
        </Nav>
      </Example>

      <Example
        title="Optional navigation headings"
        description="A false button prop renders the links without a disclosure, and zero still counts as a button label. A checkbox toggles the heading."
        code={`
          <Nav>
            <NavDisclosure button={false}>
              <NavList>
                <NavLink>Workspace members</NavLink>
                <NavLink>Workspace settings</NavLink>
              </NavList>
            </NavDisclosure>
          </Nav>
          <Nav>
            <NavDisclosure button={0}>
              <NavList>
                <NavLink>Invitation settings</NavLink>
              </NavList>
            </NavDisclosure>
          </Nav>
        `}
      >
        <NavOptionalHeadings />
      </Example>

      <Example
        title="Nested navigation"
        description="A Nav inside another navigation renders its rows without a second landmark, unless it has its own name. landmark={false} skips the landmark anywhere, such as for rows that are not navigation."
        code={`
          <Nav aria-label="Workspace" list={false}>
            <NavList>
              <NavLink href="#inbox">Inbox</NavLink>
            </NavList>
            <Nav $p="none">
              <NavLink href="#drafts">Drafts</NavLink>
            </Nav>
            <Nav aria-label="Pinned" $p="none">
              <NavLink href="#roadmap">Roadmap</NavLink>
            </Nav>
          </Nav>
          <Nav landmark={false}>
            <NavLink href="#recent">Recent search</NavLink>
          </Nav>
        `}
      >
        <Nav aria-label="Workspace" list={false} className="w-full">
          <NavList>
            <NavLink href="#nested-inbox">Inbox</NavLink>
          </NavList>
          <Nav $p="none">
            <NavLink href="#nested-drafts">Drafts</NavLink>
          </Nav>
          <Nav aria-label="Pinned" $p="none">
            <NavLink href="#nested-roadmap">Roadmap</NavLink>
          </Nav>
        </Nav>
        <Nav landmark={false} className="w-full">
          <NavLink href="#nested-recent">Recent search</NavLink>
        </Nav>
      </Example>
      <Example
        title="Nested navigation in touching rows"
        description="The rows of the outer Nav touch, and the rows of the inner Nav have a gap. The first row of the inner Nav takes the gap of the outer Nav above it, which is none, so it doesn't take the pointer from the row above it."
        code={`
          <Nav aria-label="Library" list={false} $gap={0}>
            <NavList>
              <NavLink href="#books">Books</NavLink>
            </NavList>
            <Nav aria-label="Shelves" $p="none">
              <NavLink href="#fiction">Fiction</NavLink>
              <NavLink href="#poetry">Poetry</NavLink>
            </Nav>
          </Nav>
        `}
      >
        <Nav aria-label="Library" list={false} $gap={0} className="w-full">
          <NavList>
            <NavLink href="#touching-books">Books</NavLink>
          </NavList>
          <Nav aria-label="Shelves" $p="none">
            <NavLink href="#touching-fiction">Fiction</NavLink>
            <NavLink href="#touching-poetry">Poetry</NavLink>
          </Nav>
        </Nav>
      </Example>
      <Example
        title="Horizontal navigation"
        description="One scrolling row with an independently styled bar."
        code={`<Nav $layout="horizontal" $p={3} bar><NavLink href="#overview" text="Overview" /></Nav>`}
      >
        <HorizontalNavigation />
      </Example>
      <Example
        title="Bordered column"
        description="Edge bars at either side cover the border of a vertical navigation. Halfway bars stay centered inside it."
        code={`<Nav $p={2} $border $borderType="border" bar><NavLink href="#overview" text="Overview" /></Nav>`}
      >
        <BorderedColumn />
      </Example>
      <Example
        title="Link item ownership"
        description="Wrapper props stay on the list item; refs and link props stay on the anchor."
        code={`<Nav><NavLink item={{ className: "project-item" }} href="#overview">Overview</NavLink></Nav>`}
      >
        <LinkItems />
      </Example>
      <Example
        title="Bar forms"
        description="Links take the navigation bar, omit it, or render their own. Recipe links render the bar as their last child."
        code={`<Nav bar><NavLink href="#none" bar={false}>No bar</NavLink></Nav>`}
      >
        <BarForms />
      </Example>
      <Example
        title="Forwarded link descriptions"
        description="A wrapper that forwards an undefined aria-describedby keeps the description of its link."
        code={`<NavLink aria-describedby={describedBy}>...</NavLink>`}
      >
        <Nav
          aria-label="Forwarded link descriptions"
          className="w-full max-w-64"
        >
          <DocLink
            href="#guides"
            label="Guides"
            description="Install and set up the library"
          />
        </Nav>
      </Example>
      <Example
        title="Link descriptions"
        description="A link with a slot, a label and a description lines up with a disclosure row beside it. The slots take the nav's slot size, the text wraps, and a description can share the label's line."
        code={`
          <Nav $slotSize={5}>
            <NavLink>
              <NavSlot>
                <IconInbox aria-hidden />
              </NavSlot>
              <NavLinkContent>
                <NavLinkLabel>Inbox</NavLinkLabel>
                <NavLinkDescription>Messages that wait for a reply</NavLinkDescription>
              </NavLinkContent>
              <NavSlot $kind="box">
                <Badge $kind="solid" $round>4</Badge>
              </NavSlot>
            </NavLink>
            <NavLink>
              <NavSlot>
                <IconRocket aria-hidden />
              </NavSlot>
              <NavLinkContent $orientation="horizontal">
                <NavLinkLabel>Releases</NavLinkLabel>
                <NavLinkDescription>2 drafts</NavLinkDescription>
              </NavLinkContent>
            </NavLink>
            <NavDisclosure>
              <NavDisclosureButton icon={<IconBlocks aria-hidden />} label="Projects" description="Pages grouped by project" />
              <NavDisclosureContent>
                <NavList>
                  <NavLink>All projects</NavLink>
                </NavList>
              </NavDisclosureContent>
            </NavDisclosure>
          </Nav>
        `}
      >
        <Nav
          $slotSize={5}
          aria-label="Link descriptions"
          className="w-full max-w-64"
        >
          <NavLink href="#inbox" aria-current="page">
            <NavSlot>
              <IconInbox aria-hidden stroke={1.5} />
            </NavSlot>
            <NavLinkContent>
              <NavLinkLabel>Inbox</NavLinkLabel>
              <NavLinkDescription>
                Messages that wait for a reply from you or your team
              </NavLinkDescription>
            </NavLinkContent>
            <NavSlot $kind="box">
              <Badge $kind="solid" $round>
                4
              </Badge>
            </NavSlot>
          </NavLink>
          {/*
            The ids name the link by its label alone. Without them, as on the
            other rows, the description describes the link, and the rest of the
            content, such as a badge, names it.
           */}
          <NavLink
            href="#settings"
            aria-labelledby="nav-settings-label"
            aria-describedby="nav-settings-description"
          >
            <NavSlot>
              <IconSettings aria-hidden stroke={1.5} />
            </NavSlot>
            <NavLinkContent>
              <NavLinkLabel id="nav-settings-label">
                Workspace settings and preferences
              </NavLinkLabel>
              <NavLinkDescription id="nav-settings-description">
                Members and billing
              </NavLinkDescription>
            </NavLinkContent>
          </NavLink>
          <NavLink href="#releases">
            <NavSlot>
              <IconRocket aria-hidden stroke={1.5} />
            </NavSlot>
            <NavLinkContent $orientation="horizontal">
              <NavLinkLabel>Releases</NavLinkLabel>
              <NavLinkDescription>2 drafts</NavLinkDescription>
            </NavLinkContent>
          </NavLink>
          <NavDisclosure>
            <NavDisclosureButton
              icon={<IconBlocks aria-hidden stroke={1.5} />}
              label="Projects"
              description="Pages grouped by project"
            />
            <NavDisclosureContent>
              <NavList>
                <NavLink href="#projects">All projects</NavLink>
              </NavList>
            </NavDisclosureContent>
          </NavDisclosure>
        </Nav>
      </Example>
      {(["ltr", "rtl"] as const).map((dir) => (
        <Example
          key={dir}
          title={`Wide icons (${dir})`}
          description="An icon wider than the line keeps its gap to the label. A link keeps the label column of a disclosure row. A section without an icon keeps its links on its own label column."
          code={`
            <Nav $slotSize={8} dir="${dir}">
              <NavLink>
                <NavSlot>
                  <IconInbox aria-hidden />
                </NavSlot>
                <NavLinkLabel>Inbox</NavLinkLabel>
              </NavLink>
              <NavLink>
                <NavSlot>
                  <IconSettings aria-hidden />
                </NavSlot>
                <NavLinkLabel>Settings</NavLinkLabel>
              </NavLink>
              <NavDisclosure>
                <NavDisclosureButton icon={<IconBlocks aria-hidden />}>Projects</NavDisclosureButton>
                <NavDisclosureContent>
                  <NavList>
                    <NavLink>All projects</NavLink>
                  </NavList>
                </NavDisclosureContent>
              </NavDisclosure>
              <NavDisclosure button="Archive" defaultOpen>
                <NavList>
                  <NavLink>2025</NavLink>
                  <NavDisclosure button="Older" defaultOpen>
                    <NavList>
                      <NavLink>2024</NavLink>
                    </NavList>
                  </NavDisclosure>
                </NavList>
              </NavDisclosure>
            </Nav>
          `}
        >
          <Nav
            $slotSize={8}
            dir={dir}
            aria-label={`Wide icons (${dir})`}
            className="w-full max-w-64"
          >
            <NavLink href="#wide-inbox">
              <NavSlot>
                <IconInbox aria-hidden stroke={1.5} />
              </NavSlot>
              <NavLinkLabel>Inbox</NavLinkLabel>
            </NavLink>
            <NavLink href="#wide-settings">
              <NavSlot>
                <IconSettings aria-hidden stroke={1.5} />
              </NavSlot>
              <NavLinkLabel>Settings</NavLinkLabel>
            </NavLink>
            <NavDisclosure>
              <NavDisclosureButton
                icon={<IconBlocks aria-hidden stroke={1.5} />}
              >
                Projects
              </NavDisclosureButton>
              <NavDisclosureContent>
                <NavList>
                  <NavLink href="#wide-projects">All projects</NavLink>
                </NavList>
              </NavDisclosureContent>
            </NavDisclosure>
            <NavDisclosure button="Archive" defaultOpen>
              <NavList>
                <NavLink href="#wide-archive-2025">2025</NavLink>
                <NavDisclosure button="Older" defaultOpen>
                  <NavList>
                    <NavLink href="#wide-archive-2024">2024</NavLink>
                  </NavList>
                </NavDisclosure>
              </NavList>
            </NavDisclosure>
          </Nav>
        </Example>
      ))}

      <Example
        title="Row overrides"
        description="A row can replace the defaults its nav gives it. Settings forces square corners and takes more room under its button, where its guide starts too, while Account keeps the defaults."
        code={`
          <Nav>
            <NavDisclosure button="Account">…</NavDisclosure>
            <NavDisclosure $rounded="none" $forceRounded $bodyOffset={3} button="Settings">
              <NavList>
                <NavLink>Profile</NavLink>
                <NavLink>Billing</NavLink>
              </NavList>
            </NavDisclosure>
          </Nav>
        `}
      >
        <Nav aria-label="Row overrides" className="w-full">
          <NavDisclosure defaultOpen button="Account">
            <NavList>
              <NavLink href="#override-members">Members</NavLink>
              <NavLink href="#override-security">Security</NavLink>
            </NavList>
          </NavDisclosure>
          <NavDisclosure
            $rounded="none"
            $forceRounded
            $bodyOffset={3}
            defaultOpen
            button="Settings"
          >
            <NavList>
              <NavLink href="#override-profile">Profile</NavLink>
              <NavLink href="#override-billing">Billing</NavLink>
            </NavList>
          </NavDisclosure>
        </Nav>
      </Example>

      <Example
        title="Tint and solid badges in box slots"
        description="After the label, a badge takes the line height and fits its text. Before the label, a round count keeps the icon size."
        code={`
          <Nav aria-label="Badges in box slots">
            <NavLink>
              <NavLinkLabel>Inbox</NavLinkLabel>
              <NavSlot $kind="box">
                <Badge $kind="solid" $round>3</Badge>
              </NavSlot>
            </NavLink>
            <NavLink>
              <NavLinkLabel>Billing</NavLinkLabel>
              <NavSlot $kind="box">
                <Badge $layer="success">Save 20%</Badge>
              </NavSlot>
            </NavLink>
            <NavLink>
              <NavSlot $kind="box">
                <Badge $kind="solid" $round>9</Badge>
              </NavSlot>
              <NavLinkLabel>Alerts</NavLinkLabel>
            </NavLink>
          </Nav>
        `}
      >
        <Nav aria-label="Badges in box slots">
          <NavLink href="#badge-inbox">
            <NavLinkLabel>Inbox</NavLinkLabel>
            <NavSlot $kind="box">
              <Badge $kind="solid" $round>
                3
              </Badge>
            </NavSlot>
          </NavLink>
          <NavLink href="#badge-billing">
            <NavLinkLabel>Billing</NavLinkLabel>
            <NavSlot $kind="box">
              <Badge $layer="success">Save 20%</Badge>
            </NavSlot>
          </NavLink>
          <NavLink href="#badge-alerts">
            <NavSlot $kind="box">
              <Badge $kind="solid" $round>
                9
              </Badge>
            </NavSlot>
            <NavLinkLabel>Alerts</NavLinkLabel>
          </NavLink>
        </Nav>
      </Example>

      <Example
        title="List disclosure guide bar"
        description="A navigation with an ordered list and list disclosure content that draws a guide. The traveling bar stays above the content guide while moving between links."
        code={`
          <Nav
            list={<List ordered />}
            bar={{ $offset: "halfway", $length: "full" }}
          >
            <li>
              <ListDisclosure
                defaultOpen
                button={<ListDisclosureButton>State</ListDisclosureButton>}
                content={{ guide: true, body: <NavDisclosureContentBody /> }}
              >
                <NavList>
                  <NavLink href="/adding-state" aria-current="page">Adding state</NavLink>
                  <NavLink href="/derived-state">Derived state</NavLink>
                </NavList>
              </ListDisclosure>
            </li>
          </Nav>
        `}
      >
        <ListDisclosureGuideBar />
      </Example>

      <Example
        title="Inset bar"
        description="The bar sits inside the current link. Click another link to see its label move over to make room for the bar."
        code={`
          <Nav bar={{ $offset: "inset" }}>
            <NavLink text="Overview" />
            <NavLink text="Installation" aria-current="page" />
            <NavLink text="Usage" />
            <NavLink text="Changelog" />
          </Nav>
        `}
      >
        <DemoNav
          aria-label="Inset bar"
          bar={{ $offset: "inset" }}
          className="w-full"
        />
      </Example>

      <Example
        title="Inset bar with icons"
        description="Click a link to see its icon and label move together to make room for the bar."
        code={`
          <Nav $slotSize={5} bar={{ $offset: "inset" }}>
            <NavLink href="#installation" aria-current="page">
              <NavSlot>
                <IconRocket aria-hidden stroke={1.5} />
              </NavSlot>
              <NavLinkLabel text="Installation" />
            </NavLink>
            …
          </Nav>
        `}
      >
        <DemoNav
          icons
          aria-label="Inset bar with icons"
          bar={{ $offset: "inset" }}
          $slotSize={5}
          className="w-full"
        />
      </Example>

      <Example
        title="Inset bars in nested navigation"
        description="Select a link in each navigation. The links in the row keep their width. The labels in the column slide to make room for the bar."
        code={`
          <Nav list={false}>
            <Nav $layout="horizontal" bar={{ $offset: "inset" }}>…</Nav>
          </Nav>
          <Nav list={false} $layout="horizontal">
            <Nav bar={{ $offset: "inset", $width: 10 }}>
              <NavLink $px="0px" text="Installation" aria-current="page" />
              …
            </Nav>
          </Nav>
        `}
      >
        <Nav list={false} className="w-full">
          <DemoNav
            aria-label="Nested row"
            $layout="horizontal"
            bar={{ $offset: "inset" }}
          />
        </Nav>
        <Nav list={false} $layout="horizontal" className="w-full">
          <DemoNav
            aria-label="Nested column"
            linkPx="0px"
            bar={{ $offset: "inset", $width: 10 }}
            className="w-full"
          />
        </Nav>
      </Example>

      <Example
        title="Inset bar with a responsive label"
        description="Narrow the navigation to hide the name. The avatar keeps its distance from the bar."
        code={`
          <Nav className="@container w-full" bar={{ $offset: "inset" }}>
            <NavLink href="#account" aria-current="page">
              <NavLinkLabel $show="sm">Sam Lee</NavLinkLabel>
              <NavSlot $kind="box" $size="full">
                <Avatar>SL</Avatar>
              </NavSlot>
            </NavLink>
          </Nav>
        `}
      >
        <Nav
          aria-label="Account"
          className="@container w-full"
          bar={{ $offset: "inset" }}
        >
          <NavLink href="#account" aria-current="page">
            <NavLinkLabel $show="sm">Sam Lee</NavLinkLabel>
            <NavSlot $kind="box" $size="full">
              <Avatar>SL</Avatar>
            </NavSlot>
          </NavLink>
        </Nav>
      </Example>
    </ExampleGrid>
  );
}
