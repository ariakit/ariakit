import * as ak from "@ariakit/react";
import { Avatar } from "@ariakit/ui/components/avatar.ariakit.react";
import { Badge, BadgeLabel } from "@ariakit/ui/components/badge.ariakit.react";
import {
  Breadcrumb,
  BreadcrumbCurrent,
  BreadcrumbLabel,
  BreadcrumbLink,
} from "@ariakit/ui/components/breadcrumb.ariakit.react";
import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  CheckboxCard,
  CheckboxCardCheck,
  CheckboxCardLabel,
  CheckboxGroup,
  CheckboxList,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import {
  Heading,
  HeadingDescription,
  HeadingLevel,
} from "@ariakit/ui/components/heading.ariakit.react";
import {
  Nav,
  NavGroup,
  NavGroupLabel,
  NavLink,
  NavList,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";
import {
  Shell,
  ShellHeader,
  ShellEnd,
  ShellStart,
  ShellFooter,
  ShellSidebar,
  ShellSidebarBody,
  ShellSidebarFooter,
  ShellSidebarHeader,
  ShellMain,
  ShellMainBody,
  ShellContent,
  ShellFull,
  ShellMainHeader,
  ShellMainIntro,
} from "@ariakit/ui/components/shell.ariakit.react";
import {
  SlotFrame,
  SlotFrameSlot,
  SlotFrameText,
} from "@ariakit/ui/components/slot-frame.ariakit.react";
import {
  IconBook,
  IconFileText,
  IconFileTextFilled,
  IconLayoutSidebar,
  IconLayoutSidebarRight,
  IconMessage,
  IconPlus,
  IconSettings,
  IconStar,
  IconTrash,
  IconUsers,
} from "@tabler/icons-react";
import { useId, useState } from "react";

export default function Example() {
  const [pagesOpen, setPagesOpen] = useState(true);
  const [contextOpen, setContextOpen] = useState(true);
  const pagesId = useId();
  const contextId = useId();
  const tasksId = useId();

  // Treat checklist rows as text to avoid the extra space Prose adds around
  // boxes. The negative margins take back the padding of the rows, so the
  // checks line up with the note, and the hover surface reaches past it.
  const renderChecklist = (items: typeof tasks) => (
    <CheckboxGroup aria-labelledby={tasksId} className="-mx-1.5 -my-1">
      {/* The padding of the rows makes the space between them, so a click
          there also reaches a row. */}
      <CheckboxList $gap={0}>
        {items.map((item) => (
          <CheckboxCard
            key={item.text}
            $kind="row"
            $strike
            $p={1}
            $weight="normal"
            defaultChecked={item.done}
          >
            <CheckboxCardCheck />
            <CheckboxCardLabel $truncate={false}>{item.text}</CheckboxCardLabel>
          </CheckboxCard>
        ))}
      </CheckboxList>
    </CheckboxGroup>
  );

  return (
    <Shell>
      <ShellHeader
        $p={2}
        $blur
        $borderType="dashed"
        $hue="yellow"
        $chroma="muted"
      >
        <ShellStart $shrink className="items-center gap-3">
          <Button
            className="@max-3xl/shell:hidden"
            aria-label="Toggle pages"
            aria-expanded={pagesOpen}
            aria-controls={pagesId}
            onClick={() => setPagesOpen((open) => !open)}
          >
            <ButtonSlot>
              <IconLayoutSidebar aria-hidden />
            </ButtonSlot>
          </Button>
          <Breadcrumb aria-label="Breadcrumb">
            <BreadcrumbLink href="#">
              <BreadcrumbLabel $truncate>Projects</BreadcrumbLabel>
            </BreadcrumbLink>
            <BreadcrumbCurrent separator={{ $kind: "chevron" }}>
              <BreadcrumbLabel $truncate>Weekly planning</BreadcrumbLabel>
            </BreadcrumbCurrent>
          </Breadcrumb>
        </ShellStart>
        <ShellEnd className="items-center gap-3">
          <div
            role="group"
            aria-label="Collaborators"
            className="flex items-center gap-1"
          >
            {collaborators.map((person) => (
              <Avatar
                key={person.initials}
                aria-label={person.name}
                title={person.name}
                $layer="transparent"
                $border
                $borderType="dashed"
                $size={7}
              >
                {person.initials}
              </Avatar>
            ))}
          </div>
          <Button>
            <ButtonSlot>
              <IconUsers aria-hidden />
            </ButtonSlot>
            <ButtonLabel>Share</ButtonLabel>
          </Button>
          <Button
            className="@max-3xl/shell:hidden"
            aria-label="Toggle context"
            aria-expanded={contextOpen}
            aria-controls={contextId}
            onClick={() => setContextOpen((open) => !open)}
          >
            <ButtonSlot>
              <IconLayoutSidebarRight aria-hidden />
            </ButtonSlot>
          </Button>
        </ShellEnd>
      </ShellHeader>
      <ShellSidebar
        id={pagesId}
        open={pagesOpen}
        aria-label="Notebook"
        landmark="nav"
        $borderType="dashed"
        $hue="yellow"
        $chroma="muted"
      >
        <ShellSidebarHeader $borderType="dashed">
          <SlotFrame $p={2} className="min-w-0 flex-1 font-semibold">
            <SlotFrameSlot aria-hidden>
              <IconBook />
            </SlotFrameSlot>
            <SlotFrameText $truncate>Field Notes</SlotFrameText>
          </SlotFrame>
          <Button aria-label="New page">
            <ButtonSlot>
              <IconPlus aria-hidden />
            </ButtonSlot>
          </Button>
        </ShellSidebarHeader>
        <ShellSidebarBody $p={2}>
          <Nav $cover list={false} bar={{ $offset: "halfway" }}>
            <NavGroup>
              <NavGroupLabel>Pages</NavGroupLabel>
              <NavList>
                <NavLink href="#weekly-planning" aria-current="page">
                  <NavSlot>
                    <IconFileTextFilled aria-hidden />
                  </NavSlot>
                  Weekly planning
                </NavLink>
                <NavLink href="#reading-list">Reading list</NavLink>
                <li>
                  <NavGroup>
                    <NavGroupLabel>Projects</NavGroupLabel>
                    <NavList>
                      <NavLink href="#website-redesign">
                        Website redesign
                      </NavLink>
                      <li>
                        <NavGroup>
                          <NavGroupLabel>Hiring</NavGroupLabel>
                          <NavList>
                            <NavLink href="#job-spec">Job spec</NavLink>
                            <NavLink href="#interview-notes">
                              Interview notes
                            </NavLink>
                          </NavList>
                        </NavGroup>
                      </li>
                    </NavList>
                  </NavGroup>
                </li>
              </NavList>
            </NavGroup>
          </Nav>
        </ShellSidebarBody>
        <ShellSidebarFooter $borderType="dashed">
          <Nav $cover>
            <NavLink href="#trash">
              <NavSlot>
                <IconTrash aria-hidden stroke={1.5} />
              </NavSlot>
              Trash
            </NavLink>
            <NavLink href="#settings">
              <NavSlot>
                <IconSettings aria-hidden stroke={1.5} />
              </NavSlot>
              Settings
            </NavLink>
          </Nav>
        </ShellSidebarFooter>
      </ShellSidebar>
      <ShellMain>
        <ShellMainHeader $blur $borderType="dashed">
          <div className="flex w-full items-center justify-between gap-4 text-sm">
            <span className="ak-ink-70 truncate">
              Edited 6 min ago by Anna Park
            </span>
            <div className="flex items-center gap-2">
              <ButtonGroup aria-label="Note actions">
                <Button aria-label="Favorite">
                  <ButtonSlot>
                    <IconStar aria-hidden />
                  </ButtonSlot>
                </Button>
                <Button aria-label="Comments, 3 open">
                  <ButtonSlot>
                    <IconMessage aria-hidden />
                  </ButtonSlot>
                </Button>
              </ButtonGroup>
              <Button>
                <ButtonLabel>Publish</ButtonLabel>
              </Button>
            </div>
          </div>
        </ShellMainHeader>
        <ShellMainIntro>
          <Prose>
            <Heading>Weekly planning</Heading>
            <HeadingDescription>
              Monday sync. Decisions, owners, and what ships by Friday.
            </HeadingDescription>
          </Prose>
        </ShellMainIntro>
        <ShellMainBody>
          <Prose>
            <HeadingLevel level={2}>
              <Heading>Goals</Heading>
            </HeadingLevel>
            <p>
              Ship the new onboarding flow and keep the support queue under 40
              open tickets.
            </p>
            <HeadingLevel level={2}>
              <Heading id={tasksId}>Tasks</Heading>
            </HeadingLevel>
            {renderChecklist(tasks)}
          </Prose>
          <ShellFull $layer="brand" $py={6}>
            <ShellContent>
              <p className="font-medium">
                Decision: ship onboarding on Friday. Dark mode moves to the next
                sprint.
              </p>
            </ShellContent>
          </ShellFull>
          <Prose>
            <HeadingLevel level={2}>
              <Heading>Notes</Heading>
            </HeadingLevel>
            <p>
              Theo flagged that the import step takes about twelve seconds on
              large workspaces. We agreed to show progress instead of blocking
              the screen, and to test the change with two design partners before
              Friday.
            </p>
          </Prose>
        </ShellMainBody>
      </ShellMain>
      <ShellSidebar
        id={contextId}
        open={contextOpen}
        $side="end"
        $width="sm"
        aria-label="Context"
        landmark="aside"
        $borderType="dashed"
        $hue="yellow"
        $chroma="muted"
      >
        <ShellSidebarBody className="flex flex-col gap-6">
          <Nav $cover aria-label="Backlinks" list={false}>
            <NavGroup>
              <NavGroupLabel>Backlinks</NavGroupLabel>
              <NavList>
                {backlinks.map((backlink) => (
                  <NavLink key={backlink.href} href={backlink.href}>
                    <NavSlot>
                      <IconFileText aria-hidden stroke={1.5} />
                    </NavSlot>
                    {backlink.title}
                  </NavLink>
                ))}
              </NavList>
            </NavGroup>
          </Nav>
          <section className="flex flex-col gap-2">
            <HeadingLevel level={3}>
              <ak.Heading className="ak-ink-70 font-medium">Tags</ak.Heading>
            </HeadingLevel>
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <Badge key={tag}>
                  <BadgeLabel>#{tag}</BadgeLabel>
                </Badge>
              ))}
            </div>
          </section>
        </ShellSidebarBody>
      </ShellSidebar>
      <ShellFooter $sticky $borderType="dashed" $hue="yellow" $chroma="muted">
        <ShellStart>
          <span className="ak-ink-70">Saved 12:04</span>
        </ShellStart>
        <ShellEnd>
          <span className="ak-ink-70">642 words</span>
        </ShellEnd>
      </ShellFooter>
    </Shell>
  );
}

const collaborators = [
  { initials: "AP", name: "Anna Park" },
  { initials: "GL", name: "Grace Lin" },
  { initials: "TM", name: "Theo Marsh" },
];

const tasks = [
  { text: "Confirm onboarding copy with Theo", done: true },
  { text: "Send the revised pricing table to finance", done: true },
  { text: "Book usability sessions for Thursday", done: false },
  { text: "Draft the launch email", done: false },
];

const backlinks = [
  { title: "Onboarding flow", href: "#onboarding-flow" },
  { title: "Launch checklist", href: "#launch-checklist" },
  { title: "Q3 goals", href: "#q3-goals" },
];

const tags = ["planning", "onboarding", "weekly", "decisions"];
