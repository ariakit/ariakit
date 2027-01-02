import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Heading,
  HeadingDescription,
} from "@ariakit/ui/components/heading.ariakit.react";
import {
  Nav,
  NavLink,
  NavLinkLabel,
} from "@ariakit/ui/components/nav.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";
import {
  Shell,
  ShellHeader,
  ShellMain,
  ShellMainBody,
  ShellSidebar,
  ShellSidebarBody,
  ShellStart,
} from "@ariakit/ui/components/shell.ariakit.react";
import { IconLayoutSidebar } from "@tabler/icons-react";
import { useId, useState } from "react";

const notes = [
  {
    id: "balcony",
    title: "Balcony tomatoes",
    date: "June 14",
    paragraphs: [
      "The two plants by the wall are already taller than the ones at the rail. Less wind, and the bricks stay warm until ten.",
      "Water at the roots every morning. Pinch the side shoots on Sunday.",
    ],
  },
  {
    id: "bread",
    title: "Rye bread",
    date: "June 9",
    paragraphs: [
      "Better with 80 percent water. The crumb stays soft for three days.",
      "Next time, let it rest for a full day before the first slice.",
    ],
  },
  {
    id: "lisbon",
    title: "Lisbon in May",
    date: "May 27",
    paragraphs: [
      "Take the ferry to Cacilhas an hour before sunset and walk along the river to the elevator.",
      "The small place behind the market has no sign. Look for the green door.",
    ],
  },
  {
    id: "books",
    title: "Books to return",
    date: "May 20",
    paragraphs: [
      "Three are due on the last day of the month. The atlas can stay until July.",
    ],
  },
];

export default function Example() {
  const [open, setOpen] = useState(true);
  const [noteId, setNoteId] = useState("balcony");
  const sidebarId = useId();
  const note = notes.find((item) => item.id === noteId);
  return (
    // The shell takes its breakpoints and its height from the window, not from
    // the page.
    <Frame
      $lighten
      $border
      $rounded="2xl"
      $p="none"
      className="@container-size h-96 w-2xl max-w-full overflow-auto shadow-lg"
    >
      <Shell>
        <ShellHeader $p={2}>
          <ShellStart>
            <Button
              aria-label="Show sidebar"
              aria-pressed={open}
              aria-controls={sidebarId}
              onClick={() => setOpen(!open)}
              $selectedOffset={2}
            >
              <ButtonSlot>
                <IconLayoutSidebar aria-hidden />
              </ButtonSlot>
            </Button>
            <span className="font-semibold">Notes</span>
          </ShellStart>
        </ShellHeader>
        <ShellSidebar
          id={sidebarId}
          open={open}
          landmark="nav"
          aria-label="Notes"
          $show
          $width="xs"
          $darken={0.5}
        >
          <ShellSidebarBody $p={2}>
            <Nav $cover>
              {notes.map((item) => (
                <NavLink
                  key={item.id}
                  href={`#${item.id}`}
                  aria-current={item.id === noteId ? "page" : undefined}
                  onClick={(event) => {
                    event.preventDefault();
                    setNoteId(item.id);
                  }}
                >
                  <NavLinkLabel>{item.title}</NavLinkLabel>
                </NavLink>
              ))}
            </Nav>
          </ShellSidebarBody>
        </ShellSidebar>
        <ShellMain $size="auto" $maxWidth={96} $py={8}>
          <ShellMainBody>
            <Prose className="wrap-anywhere">
              <Heading $level={3}>{note?.title}</Heading>
              <HeadingDescription>{note?.date}</HeadingDescription>
              {note?.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </Prose>
          </ShellMainBody>
        </ShellMain>
      </Shell>
    </Frame>
  );
}
