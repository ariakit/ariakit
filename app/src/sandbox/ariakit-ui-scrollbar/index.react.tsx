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
  CodeBlock,
  CodeBlockCode,
} from "@ariakit/ui/components/code-block.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Nav,
  NavGroup,
  NavLink,
  NavLinkBar,
  NavList,
} from "@ariakit/ui/components/nav.ariakit.react";
import type { PopoverScrollProps } from "@ariakit/ui/components/popover.ariakit.react";
import { PopoverScroll } from "@ariakit/ui/components/popover.ariakit.react";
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
} from "#app/components/ariakit-ui-example.react.tsx";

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

const releases = ["1.0", "1.1", "1.2", "2.0", "2.1", "2.2", "3.0", "3.1"];

interface ProjectListProps extends Pick<PopoverScrollProps, "$scrollbar"> {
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
      <PopoverScroll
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
      </PopoverScroll>
    </Frame>
  );
}

export default function ScrollbarExamples() {
  return (
    <ExampleGrid>
      <Example
        title="Values"
        description="The scrollbar of the system setting, one that always shows, and one that shows with the pointer or the focus in the area."
        code={`
          <PopoverScroll>
          <PopoverScroll $scrollbar="always">
          <PopoverScroll $scrollbar="hover">
        `}
        wide
      >
        <ProjectList label="Auto" />
        <ProjectList label="Always" $scrollbar="always" />
        <ProjectList label="Hover" $scrollbar="hover" />
      </Example>
      <Example
        title="Room"
        description="A padding of 12px has room for the scrollbar, so the rows of a list that scrolls end where the rows of a list that fits end. A padding of 4px grows to the width of the bar."
        code={`<PopoverScroll $scrollbar="always">`}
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
          <PopoverScroll $scrollbar="always">
            <Nav $cover />
            <Table container={{ $cover: true }} />
          </PopoverScroll>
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
          <PopoverScroll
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
          </PopoverScroll>
        </Frame>
      </Example>
      <Example
        title="An area in an area"
        description="The inner area covers the padding of the outer one, so it ends at the scrollbar of the outer one. Areas side by side share the width."
        code={`
          <PopoverScroll $scrollbar="always">
            <PopoverScroll $scrollbar="always" />
          </PopoverScroll>
        `}
        wide
      >
        <Frame $layer $border $rounded="xl" $p={4} className="w-72">
          <PopoverScroll
            role="group"
            aria-label="Team"
            $scrollbar="always"
            className="grid h-48 gap-3"
          >
            <p>The members of the team can open these projects.</p>
            <PopoverScroll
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
            </PopoverScroll>
            <p>An owner of the team can add and remove projects.</p>
          </PopoverScroll>
        </Frame>
        <Frame $layer $border $rounded="xl" $p={4} className="w-96">
          <PopoverScroll
            role="group"
            aria-label="Move projects"
            $scrollbar="always"
            className="h-32"
          >
            <Frame $orientation="horizontal" $cover>
              <div className="flex">
                {["From", "To"].map((label) => (
                  <PopoverScroll
                    key={label}
                    role="group"
                    aria-label={label}
                    $scrollbar="always"
                    className="h-40 flex-1"
                  >
                    {projects.map((project) => (
                      <p key={project}>{project}</p>
                    ))}
                  </PopoverScroll>
                ))}
              </div>
            </Frame>
          </PopoverScroll>
        </Frame>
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
            <PopoverScroll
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
            </PopoverScroll>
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
            $scrollbar="always"
          >{`pnpm add @ariakit/react @ariakit/ui @ariakit/tailwind clava tailwindcss react react-dom`}</CodeBlockCode>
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
