import { Badge, BadgeLabel } from "@ariakit/ui/components/badge.ariakit.react";
import { Blockquote } from "@ariakit/ui/components/blockquote.ariakit.react";
import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Heading,
  HeadingLevel,
} from "@ariakit/ui/components/heading.ariakit.react";
import { Input } from "@ariakit/ui/components/input.ariakit.react";
import {
  Nav,
  NavGroup,
  NavGroupLabel,
  NavLink,
  NavList,
} from "@ariakit/ui/components/nav.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";
import {
  Shell,
  ShellHeader,
  ShellStart,
  ShellEnd,
  ShellFooter,
  ShellSidebar,
  ShellSidebarBody,
  ShellMain,
  ShellMainIntro,
  ShellMainBody,
  ShellPopout,
  ShellFeature,
} from "@ariakit/ui/components/shell.ariakit.react";
import {
  SlotFrame,
  SlotFrameSlot,
  SlotFrameText,
} from "@ariakit/ui/components/slot-frame.ariakit.react";
import {
  IconBook,
  IconCalendar,
  IconHexagon,
  IconUserCircle,
} from "@tabler/icons-react";
import { useState } from "react";
import { getPhoto } from "../../photos.ts";

export default function Example() {
  const [readingMode, setReadingMode] = useState(false);
  return (
    <Shell>
      <ShellHeader $blur $border={false}>
        <ShellStart>
          <SlotFrame $p={2} className="font-semibold" render={<a href="#" />}>
            <SlotFrameSlot $size="lg" aria-hidden>
              <IconHexagon stroke={1.5} />
            </SlotFrameSlot>
            <SlotFrameText>Field Notes</SlotFrameText>
          </SlotFrame>
        </ShellStart>
        <ShellEnd>
          <Button
            aria-label="Reading mode"
            aria-pressed={readingMode}
            $layer={readingMode ? true : "transparent"}
            onClick={() => setReadingMode((value) => !value)}
          >
            <ButtonSlot>
              <IconBook aria-hidden />
            </ButtonSlot>
          </Button>
        </ShellEnd>
      </ShellHeader>
      <ShellMain $maxWidth="40rem">
        <ShellMainIntro $gap={4}>
          <Badge className="w-fit">
            <BadgeLabel>Engineering</BadgeLabel>
          </Badge>
          <Heading id="article-title" className="text-4xl">
            Designing calm interfaces for long reads
          </Heading>
          <p className="ak-ink-70 flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="flex items-center gap-1.5">
              <IconUserCircle aria-hidden className="size-4" /> Maya Chen
            </span>
            <span className="flex items-center gap-1.5">
              <IconCalendar aria-hidden className="size-4" /> October 12, 2026
            </span>
            <span>6 min read</span>
          </p>
        </ShellMainIntro>
        {/* The title is in the intro, so it names the article. */}
        <ShellMainBody render={<article aria-labelledby="article-title" />}>
          <HeadingLevel level={2}>
            <Prose className={readingMode ? "text-lg leading-8" : undefined}>
              <p>{articleParagraphs[0]}</p>
              <Heading id="why-calm">Why calm matters</Heading>
              <p>{articleParagraphs[1]}</p>
              <Heading id="measure">Set the measure first</Heading>
              <p>{articleParagraphs[2]}</p>
            </Prose>
            <ShellFeature render={<figure />}>
              <Frame
                $lightnessPush
                $rounded="xl"
                $p="none"
                render={
                  <img
                    {...getPhoto("1500534314209-a25ddb2bd429", 832, 468)}
                    alt="Layers of dark hills that fade into a pale orange sky"
                  />
                }
                className="aspect-video w-full object-cover"
              />
              <figcaption className="ak-ink-70 mt-3 text-center">
                Each ridge is quieter than the one in front of it.
              </figcaption>
            </ShellFeature>
            <Prose className={readingMode ? "text-lg leading-8" : undefined}>
              <Heading id="contrast">Contrast without noise</Heading>
              <p>{articleParagraphs[3]}</p>
              <Heading id="motion">Motion that waits for you</Heading>
              <p>{articleParagraphs[4]}</p>
            </Prose>
            <ShellPopout>
              {/* Repeated article text belongs in an aside. Inside the article
                  it creates no extra landmark. */}
              <Blockquote
                render={<aside />}
                $edge="brand"
                $size={1.5}
                $weight="medium"
                className="text-balance italic"
              >
                <p>{pullQuote}</p>
              </Blockquote>
            </ShellPopout>
            <Prose className={readingMode ? "text-lg leading-8" : undefined}>
              <Heading id="keep-reading">Keep reading</Heading>
            </Prose>
            {/* Two posts fit side by side only when the 40rem column has its
                full width. */}
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,19.5rem),1fr))] gap-4">
              {relatedPosts.map((post) => (
                <Frame key={post.title} $rounded="xl" $p={4} $border>
                  <p className="ak-ink-70 text-sm">
                    {post.category} · {post.minutes} min read
                  </p>
                  <a href="#" className="font-semibold">
                    {post.title}
                  </a>
                </Frame>
              ))}
            </div>
          </HeadingLevel>
        </ShellMainBody>
      </ShellMain>
      <ShellSidebar
        $side="end"
        $width="sm"
        $from="body"
        $border={false}
        $layer="transparent"
        $show="5xl"
        aria-label="On this page"
        landmark="nav"
      >
        <ShellSidebarBody>
          <Nav $cover list={false}>
            <NavGroup>
              <NavGroupLabel>On this page</NavGroupLabel>
              <NavList>
                {sections.map((section) => (
                  <NavLink key={section.id} href={`#${section.id}`}>
                    {section.label}
                  </NavLink>
                ))}
              </NavList>
            </NavGroup>
          </Nav>
        </ShellSidebarBody>
      </ShellSidebar>
      <ShellFooter $border={false}>
        <ShellStart>
          <p className="ak-ink-70">© 2026 Field Notes</p>
        </ShellStart>
        <ShellEnd $shrink>
          {/* This demo prevents submission without sending data. */}
          <form
            className="flex w-full max-w-sm gap-2"
            onSubmit={(event) => event.preventDefault()}
          >
            <Input
              type="email"
              aria-label="Email address"
              placeholder="you@example.com"
              className="min-w-0 flex-1"
              required
            />
            <Button type="submit" $layer="brand">
              Subscribe
            </Button>
          </form>
        </ShellEnd>
      </ShellFooter>
    </Shell>
  );
}

const sections = [
  { id: "why-calm", label: "Why calm matters" },
  { id: "measure", label: "Set the measure first" },
  { id: "contrast", label: "Contrast without noise" },
  { id: "motion", label: "Motion that waits for you" },
  { id: "keep-reading", label: "Keep reading" },
];

const relatedPosts = [
  { title: "Typesetting for the web", category: "Design", minutes: 4 },
  { title: "Notes on keyboard focus", category: "Accessibility", minutes: 7 },
  { title: "Why we ship fewer tokens", category: "Systems", minutes: 5 },
  { title: "Dark mode without surprises", category: "Color", minutes: 6 },
];

const pullQuote =
  "Calm does not mean empty. It means every element earns its place.";

const articleParagraphs = [
  "Most interfaces compete for attention. A reading screen should do the opposite. When the chrome is quiet, the eye stays on the sentence, and the page feels like a page instead of a dashboard.",
  `${pullQuote} A header that blurs over the text, a footer that does not draw a line, and a sidebar that appears only when the screen is wide enough to hold it.`,
  "A line of text should fit about seventy characters. Narrower columns make the reader turn lines too often, and wider columns make it hard to find the start of the next one. Start with the width, then choose the type size and the leading.",
  "Contrast is a tool, not a decoration. Body text needs strong contrast against the page. Secondary labels can step back a little, but never so far that they disappear for readers in bright rooms or on cheap screens.",
  "Motion should respond to a request, not announce itself. Scrolling should land on a heading without a bounce, and the table of contents should follow the reader without flickering. When in doubt, remove the animation and check the page again.",
];
