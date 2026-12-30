/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { ComboboxProvider } from "@ariakit/react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  ComboboxField,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxPopover,
  ComboboxSelect,
  ComboboxSelectLabel,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Nav,
  NavGroup,
  NavLink,
  NavLinkBar,
  NavList,
} from "@ariakit/ui/components/nav.ariakit.react";
import type { PopoverScrollerProps } from "@ariakit/ui/components/popover.ariakit.react";
import { PopoverScroller } from "@ariakit/ui/components/popover.ariakit.react";
import { Scroller } from "@ariakit/ui/components/scroller.ariakit.react";
import {
  Table,
  TableCell,
  TableRow,
  TableRowGroup,
} from "@ariakit/ui/components/table.ariakit.react";
import * as React from "react";
import {
  Example,
  ExampleGrid,
  ExampleStage,
  openPopoverProps,
} from "#app/components/ariakit-ui-example.react.tsx";
import {
  CodeBlock,
  CodeBlockCode,
} from "#app/plus/ui/components/code-block.ariakit.react.tsx";

const projects = [
  "Website redesign",
  "Mobile app",
  "Public API",
  "Billing",
  "Search",
  "Onboarding",
  "Design tokens",
  "Release notes",
  "Status page",
  "Support inbox",
];

// Names from people can be in any language, so their direction comes from the
// text.
const hebrewProjects = [
  "עיצוב האתר",
  "אפליקציה לנייד",
  "ממשק ציבורי",
  "חיובים",
  "חיפוש",
  "קליטת משתמשים",
];

// Shorter than the content of the popup, as in a small window.
const smallPopupStyle = {
  "--popover-available-height": "10rem",
} as React.CSSProperties;

const installCommand = `pnpm add @ariakit/react @ariakit/ui @ariakit/tailwind clava tailwindcss react react-dom`;

const listCode = `import type { ReactNode } from "react";
import { Scroller } from "./ui/scroller.tsx";

export function List({ children }: { children: ReactNode }) {
  return (
    <Scroller $scrollbar="overlay" className="h-48">
      {children}
    </Scroller>
  );
}
`;

const releases = ["1.0", "1.1", "1.2", "2.0", "2.1", "2.2", "3.0", "3.1"];

interface ProjectListProps extends Pick<PopoverScrollerProps, "$scrollbar"> {
  label: string;
  /** The padding around the rows, in spacing steps. */
  padding?: number;
  /** The number of projects. Three of them fit. */
  count?: number;
  /** Puts the rows in a navigation that covers the padding of the area. */
  cover?: boolean;
  dir?: "ltr" | "rtl";
}

function ProjectList({
  label,
  padding = 3,
  count = projects.length,
  cover = false,
  dir,
  ...props
}: ProjectListProps) {
  const [current, setCurrent] = React.useState(projects[0]);
  const items = projects.slice(0, count);
  const renderLink = (project: string) => (
    <NavLink
      key={project}
      href={`#${project.toLowerCase().replaceAll(" ", "-")}`}
      aria-current={project === current ? "page" : undefined}
      onClick={(event) => {
        event.preventDefault();
        setCurrent(project);
      }}
      bar={<NavLinkBar $side="end" />}
    >
      {project}
    </NavLink>
  );
  return (
    <Frame $layer $border $rounded="xl" $p={padding} className="w-56" dir={dir}>
      <PopoverScroller
        {...props}
        role="group"
        aria-label={label}
        className="h-48"
      >
        <Nav aria-label={`${label} projects`} list={false} $cover={cover}>
          <NavList>{items.slice(0, 3).map(renderLink)}</NavList>
          {items.length > 3 && (
            <NavGroup $divider>
              <NavList>{items.slice(3).map(renderLink)}</NavList>
            </NavGroup>
          )}
        </Nav>
      </PopoverScroller>
    </Frame>
  );
}

interface OverlayListProps {
  label: string;
  names?: string[];
  /** The number of projects. Three of them fit. */
  count?: number;
  /** Makes the rows wider than the area, so it also scrolls sideways. */
  wide?: boolean;
  /** Makes each row a button, which takes the focus. */
  buttons?: boolean;
  /** Gives the first button the focus when the list shows. */
  autoFocus?: boolean;
  dir?: "auto";
}

/** Rows with a surface that reaches the edges of the area. */
function OverlayList({
  label,
  names = projects,
  count = names.length,
  wide = false,
  buttons = false,
  autoFocus = false,
  dir,
}: OverlayListProps) {
  return (
    <Frame
      $layer
      $border
      $rounded="xl"
      $p="none"
      className="w-56 overflow-clip"
    >
      <Scroller
        role="group"
        aria-label={label}
        tabIndex={0}
        dir={dir}
        $scrollbar="overlay"
        className="h-48 -outline-offset-2"
      >
        {names.slice(0, count).map((project, index) => (
          <Frame
            key={project}
            $layer={index === 0 ? "brand" : "transparent"}
            $p={3}
            $rounded="none"
            className={wide ? "w-96" : ""}
            render={
              buttons ? (
                <button
                  type="button"
                  // Safari skips a button without it.
                  tabIndex={0}
                  autoFocus={autoFocus && index === 0}
                  className="block w-full text-start -outline-offset-2"
                />
              ) : undefined
            }
          >
            {project}
          </Frame>
        ))}
      </Scroller>
    </Frame>
  );
}

/** An area that shows later, and takes the focus. */
function OpenedOverlayList() {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="grid w-56 content-start gap-3">
      <Button onClick={() => setOpen(true)}>Show projects</Button>
      {open && <OverlayList label="Opened overlay" buttons autoFocus />}
    </div>
  );
}

export default function ScrollbarExamples() {
  return (
    <ExampleGrid>
      <Example
        title="Values"
        description="The scrollbar of the system setting, one that always shows, one that shows with the pointer or the focus in the area, and none."
        code={`
          <PopoverScroller>
          <PopoverScroller $scrollbar="always">
          <PopoverScroller $scrollbar="hover">
          <PopoverScroller $scrollbar="none">
        `}
        wide
      >
        <ProjectList label="Auto" />
        <ProjectList label="Always" $scrollbar="always" />
        <ProjectList label="Hover" $scrollbar="hover" />
        <ProjectList label="None" $scrollbar="none" />
      </Example>
      <Example
        title="Room"
        description="A padding of 12px has room for the scrollbar, so the rows of a list that scrolls end where the rows of a list that fits end. A padding of 4px grows to the width of the bar."
        code={`<PopoverScroller $scrollbar="always">`}
        wide
      >
        <ProjectList label="Fits" $scrollbar="always" count={3} />
        <ProjectList label="Scrolls" $scrollbar="always" />
        <ProjectList label="Tight" $scrollbar="always" padding={1} />
      </Example>
      <Example
        title="Covering content"
        description="A navigation or a table that covers the padding ends at the scrollbar, and its text stays in place. The bar of the current link stays visible."
        code={`
          <PopoverScroller $scrollbar="always">
            <Nav $cover />
            <Table container={{ $cover: true }} />
          </PopoverScroller>
        `}
        wide
      >
        <ProjectList label="Cover" $scrollbar="always" cover />
        <ProjectList
          label="Tight cover"
          $scrollbar="always"
          padding={1}
          cover
        />
        <ProjectList
          label="Right to left"
          $scrollbar="always"
          cover
          dir="rtl"
        />
        <Frame $layer $border $rounded="xl" $p={4} className="w-56">
          <PopoverScroller
            role="group"
            aria-label="Hours"
            $scrollbar="always"
            className="h-48"
          >
            <Table aria-label="Hours by project" container={{ $cover: true }}>
              <TableRowGroup>
                {projects.map((project, index) => (
                  <TableRow key={project}>
                    <TableCell>{project}</TableCell>
                    <TableCell className="text-end">{index + 10}</TableCell>
                  </TableRow>
                ))}
              </TableRowGroup>
            </Table>
          </PopoverScroller>
        </Frame>
      </Example>
      <Example
        title="An area in an area"
        description="The inner area covers the padding of the outer one, so it ends at the scrollbar of the outer one. Areas side by side share the width."
        code={`
          <PopoverScroller $scrollbar="always">
            <PopoverScroller $scrollbar="always" />
          </PopoverScroller>
        `}
        wide
      >
        <Frame $layer $border $rounded="xl" $p={4} className="w-72">
          <PopoverScroller
            role="group"
            aria-label="Team"
            $scrollbar="always"
            className="grid h-48 gap-3"
          >
            <p>The members of the team can open these projects.</p>
            <PopoverScroller
              role="group"
              aria-label="Team projects"
              $scrollbar="always"
              className="h-28"
            >
              <Nav aria-label="Team projects" $cover>
                {projects.map((project) => (
                  <NavLink
                    key={project}
                    href={`#team-${project.toLowerCase().replaceAll(" ", "-")}`}
                  >
                    {project}
                  </NavLink>
                ))}
              </Nav>
            </PopoverScroller>
            <p>An owner of the team can add and remove projects.</p>
          </PopoverScroller>
        </Frame>
        <Frame $layer $border $rounded="xl" $p={4} className="w-96">
          <PopoverScroller
            role="group"
            aria-label="Move projects"
            $scrollbar="always"
            className="h-32"
          >
            <Frame $orientation="horizontal" $cover>
              <div className="flex">
                {["From", "To"].map((label) => (
                  <PopoverScroller
                    key={label}
                    role="group"
                    aria-label={label}
                    $scrollbar="always"
                    className="h-40 flex-1"
                  >
                    {projects.map((project) => (
                      <p key={project}>{project}</p>
                    ))}
                  </PopoverScroller>
                ))}
              </div>
            </Frame>
          </PopoverScroller>
        </Frame>
      </Example>
      <Example
        title="Over the content"
        description="A scrollbar that shows over the content with the pointer or the keyboard focus in the area. It takes no room, so a surface reaches the edge, and a long command is as tall as a short one. People can drag it."
        code={`
          <Scroller $scrollbar="overlay" />
          <CodeBlockCode />
        `}
        wide
      >
        <OverlayList label="Overlay" />
        <OverlayList label="Overlay that fits" count={3} />
        <OverlayList label="Overlay both ways" wide />
        <OverlayList
          label="Overlay right to left"
          names={hebrewProjects}
          wide
          dir="auto"
        />
        <OverlayList label="Overlay with buttons" buttons />
        <OpenedOverlayList />
        <CodeBlock className="w-56">
          <CodeBlockCode
            aria-label="Long command"
            copy="npm install @ariakit/react @ariakit/ui"
            $prompt
          >{`npm install @ariakit/react @ariakit/ui`}</CodeBlockCode>
        </CodeBlock>
        <CodeBlock className="w-56">
          <CodeBlockCode aria-label="Short command" copy="npm test" $prompt>
            {`npm test`}
          </CodeBlockCode>
        </CodeBlock>
        <CodeBlock className="w-56">
          <CodeBlockCode aria-label="First five lines" $maxLines={5}>
            {listCode}
          </CodeBlockCode>
        </CodeBlock>
      </Example>
      <Example
        title="Popup"
        description="The list has room for the scrollbar in the padding of the popup. In a small window, the popup scrolls too, and the list ends at the scrollbar of the popup."
        code={`
          <ComboboxPopover $scrollbar="always">
            <ComboboxInput />
            <ComboboxList $scrollbar="always" />
          </ComboboxPopover>
        `}
        wide
      >
        <ExampleStage anchor="start" height={56}>
          <ComboboxProvider open defaultSelectedValue="Website redesign">
            <ComboboxField className="w-full items-start">
              <ComboboxSelectLabel>Project</ComboboxSelectLabel>
              <ComboboxSelect />
            </ComboboxField>
            <ComboboxPopover
              {...openPopoverProps}
              aria-label="Move to project"
              $scrollbar="always"
              style={smallPopupStyle}
            >
              <ComboboxInput aria-label="Search projects" />
              <ComboboxList
                aria-label="Projects"
                $scrollbar="always"
                className="min-h-24"
              >
                {projects.map((project) => (
                  <ComboboxItem key={project} value={project} />
                ))}
              </ComboboxList>
              <p>An owner of the team can add projects.</p>
            </ComboboxPopover>
          </ComboboxProvider>
        </ExampleStage>
      </Example>
      <Example
        title="Surfaces"
        description="The scrollbar keeps a contrast of 3:1 with the surface around it."
        code={`<Frame $layer="brand">`}
        wide
      >
        {(["brand", "warning", "success"] as const).map((layer) => (
          <Frame
            key={layer}
            $layer={layer}
            $rounded="xl"
            $p={3}
            className="w-56"
          >
            <PopoverScroller
              role="group"
              aria-label={`On ${layer}`}
              $scrollbar="always"
              className="h-32"
            >
              <div className="grid gap-3">
                {projects.map((project) => (
                  <span key={project}>{project}</span>
                ))}
              </div>
            </PopoverScroller>
          </Frame>
        ))}
      </Example>
      <Example
        title="Sideways"
        description="A horizontal scrollbar takes its room from the padding below the code. A table has no padding, so its scrollbar goes below the last row."
        code={`
          <CodeBlockCode $scrollbar="always" />
          <Table scroller={{ $scrollbar: "always" }} />
        `}
        stretch
        wide
      >
        <CodeBlock className="max-w-md">
          <CodeBlockCode
            aria-label="Install command"
            copy={installCommand}
            $scrollbar="always"
          >
            {installCommand}
          </CodeBlockCode>
        </CodeBlock>
        <Table
          aria-label="Downloads"
          className="whitespace-nowrap"
          container={{ className: "max-w-md" }}
          scroller={{
            $scrollbar: "always",
            role: "group",
            "aria-label": "Downloads by release",
          }}
        >
          <TableRowGroup>
            <TableRow>
              {releases.map((release) => (
                <TableCell key={release}>{`Version ${release}`}</TableCell>
              ))}
            </TableRow>
          </TableRowGroup>
        </Table>
      </Example>
    </ExampleGrid>
  );
}
