import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { frame } from "@ariakit/ui/styles/frame";
import { heading } from "@ariakit/ui/styles/heading";
import { link } from "@ariakit/ui/styles/link";
import { popover } from "@ariakit/ui/styles/popover";
import { tooltip } from "@ariakit/ui/styles/tooltip";
import { Portal } from "@solidjs/web";
import type { ComponentProps, JSX } from "@solidjs/web";
import { createSignal, omit, Show } from "solid-js";
import { styles } from "../styles.solid.ts";

const sections = [
  {
    label: "Inputs",
    items: ["Button", "Checkbox", "Combobox", "Radio", "Select", "Slider"],
  },
  {
    label: "Overlays",
    items: ["Dialog", "Hovercard", "Menu", "Popover", "Tooltip"],
  },
  {
    label: "Layout",
    items: ["Disclosure", "Separator", "Tab", "Toolbar", "Heading", "Group"],
  },
];

const files = Array.from({ length: 20 }, (_, index) => `File ${index + 1}`);

const messages = [
  "Invoice",
  "Meeting",
  "Release",
  "Review",
  "Survey",
  "Trip",
  "Update",
  "Welcome",
];

interface SharedHovercardProps {
  portalElement?: HTMLElement | null;
}

/** Shows the name of the current anchor in the shared hovercard. */
function SharedHovercard(props: SharedHovercardProps) {
  const store = ak.useHovercardContext();
  const anchor = ak.useStoreState(store, "anchorElement");

  // Page styles don't reach into a shadow root, so a hovercard there sets the
  // styles it needs inline.
  const styleProps = () =>
    props.portalElement
      ? { style: { background: "white", border: "1px solid", padding: "8px" } }
      : styles(popover);

  return (
    <ak.Hovercard portal portalElement={props.portalElement} {...styleProps()}>
      <ak.HovercardHeading>{anchor()?.textContent}</ak.HovercardHeading>
      <p>Read the {anchor()?.textContent} docs.</p>
    </ak.Hovercard>
  );
}

interface ComponentNavProps extends SharedHovercardProps {
  label: string;
  hoverOnScroll?: ak.HovercardAnchorProps["hoverOnScroll"];
  navRef?: (element: HTMLElement) => void;
}

function ComponentNav(props: ComponentNavProps) {
  return (
    <ak.HovercardProvider placement="right">
      <nav
        ref={props.navRef}
        aria-label={props.label}
        tabindex={0}
        {...styles(frame, {
          $border: true,
          $rounded: "xl",
          $p: 4,
          class: "h-80 w-64 overflow-y-auto",
        })}
      >
        {sections.map((section) => (
          <section aria-label={section.label}>
            <ak.Heading {...styles(heading, { $level: 5, class: "py-2" })}>
              {section.label}
            </ak.Heading>
            <ul>
              {section.items.map((item) => (
                <li class="py-1">
                  <ak.HovercardAnchor
                    href={`#${item.toLowerCase()}`}
                    hoverOnScroll={props.hoverOnScroll}
                    {...styles(link, { class: "block" })}
                  >
                    {item}
                  </ak.HovercardAnchor>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
      <SharedHovercard portalElement={props.portalElement} />
    </ak.HovercardProvider>
  );
}

/** Shows the subject of the current message in the shared hovercard. */
function MessagePreview() {
  const store = ak.useHovercardContext();
  const anchor = ak.useStoreState(store, "anchorElement");
  const subject = () => anchor()?.getAttribute("data-subject");

  return (
    <ak.Hovercard portal {...styles(popover)}>
      <ak.HovercardHeading>{subject()}</ak.HovercardHeading>
      <p>Preview of the {subject()} message.</p>
    </ak.Hovercard>
  );
}

/** Each message previews on hover and has an archive button with a tooltip. */
function Inbox() {
  return (
    <ak.HovercardProvider placement="right">
      <div
        role="region"
        aria-label="Inbox"
        tabindex={0}
        {...styles(frame, {
          $border: true,
          $rounded: "xl",
          $p: 4,
          class: "h-60 w-64 overflow-y-auto",
        })}
      >
        {messages.map((subject) => (
          <ak.HovercardAnchor<"div">
            hoverOnScroll
            data-subject={subject}
            // The row only previews on hover, so it isn't a tab stop.
            focusable={false}
            render={(props) => <div {...props} />}
            class="flex items-center justify-between gap-2 py-1"
          >
            {subject}
            <ak.TooltipProvider placement="left">
              <ak.TooltipAnchor<"button">
                hoverOnScroll
                render={(props) => (
                  <button {...props} type="button" {...styles(button)} />
                )}
              >
                Archive {subject}
              </ak.TooltipAnchor>
              <ak.Tooltip {...styles(tooltip)}>Move to the archive</ak.Tooltip>
            </ak.TooltipProvider>
          </ak.HovercardAnchor>
        ))}
      </div>
      <MessagePreview />
    </ak.HovercardProvider>
  );
}

const teams = [
  {
    label: "Design",
    people: [
      { name: "Ana", role: "Design lead" },
      { name: "Ben", role: "Illustrator" },
      { name: "Cleo", role: "UX writer" },
      { name: "Dan", role: "Researcher" },
    ],
  },
  {
    label: "Engineering",
    people: [
      { name: "Eve", role: "Tech lead" },
      { name: "Finn", role: "Frontend" },
      { name: "Gus", role: "Backend" },
      { name: "Hana", role: "Infrastructure" },
    ],
  },
];

/**
 * Each author link is both a hovercard anchor for the profile and a tooltip
 * anchor for the role. The profile follows the pointer on any scroll, while the
 * role tooltips ignore scrolls of the list itself.
 */
function AuthorList() {
  const hovercard = ak.createHovercardStore({ placement: "right" });
  const anchor = ak.useStoreState(hovercard, "anchorElement");
  let listRef: HTMLDivElement | undefined;

  return (
    <>
      <div
        ref={(element) => {
          listRef = element;
        }}
        role="region"
        aria-label="Authors"
        tabindex={0}
        {...styles(frame, {
          $border: true,
          $rounded: "xl",
          $p: 4,
          class: "h-60 w-64 overflow-y-auto",
        })}
      >
        {teams.map((team) => (
          <section aria-label={team.label}>
            <ak.Heading {...styles(heading, { $level: 5, class: "py-2" })}>
              {team.label}
            </ak.Heading>
            <ul>
              {team.people.map((person) => (
                <li class="py-1">
                  <ak.TooltipProvider placement="left">
                    <ak.HovercardAnchor
                      // A tooltip provider is also a hovercard provider, so the
                      // hovercard anchor needs its store.
                      store={hovercard}
                      hoverOnScroll
                      data-name={person.name}
                      render={(anchorProps) => (
                        <ak.TooltipAnchor<"a">
                          {...anchorProps}
                          hoverOnScroll={(event) => event.target !== listRef}
                          render={(props) => (
                            <a
                              {...props}
                              href={`#${person.name.toLowerCase()}`}
                              {...styles(link, { class: "block" })}
                            />
                          )}
                        />
                      )}
                    >
                      {person.name}
                    </ak.HovercardAnchor>
                    <ak.Tooltip {...styles(tooltip)}>{person.role}</ak.Tooltip>
                  </ak.TooltipProvider>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <ak.Hovercard store={hovercard} portal {...styles(popover)}>
        <ak.HovercardHeading>
          {anchor()?.getAttribute("data-name")}
        </ak.HovercardHeading>
        <p>Read the posts by {anchor()?.getAttribute("data-name")}.</p>
      </ak.Hovercard>
    </>
  );
}

/** Counts only the scrolls of its own list, not page scrolls. */
function ListOnlyNav() {
  let ref: HTMLElement | undefined;

  return (
    <ComponentNav
      label="List scrolls"
      navRef={(element) => {
        ref = element;
      }}
      hoverOnScroll={(event) => event.target === ref}
    />
  );
}

interface ShadowRootProps {
  children: JSX.Element;
}

/**
 * Returns a ref callback for a host element, and a container inside the open
 * shadow root of that host.
 */
function createShadowContainer() {
  const [container, setContainer] = createSignal<HTMLDivElement>();

  const setHost = (host: HTMLDivElement) => {
    const shadow = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    const element = host.ownerDocument.createElement("div");
    element.dataset.shadowContainer = "";
    shadow.replaceChildren(element);
    setContainer(element);
  };

  return [setHost, container] as const;
}

/** Renders its children inside an open shadow root. */
function ShadowRoot(props: ShadowRootProps) {
  const [setHost, container] = createShadowContainer();

  return (
    <>
      <div ref={setHost} />
      <Show when={container()} keyed>
        {(mount) => <Portal mount={mount}>{props.children}</Portal>}
      </Show>
    </>
  );
}

/**
 * A list whose hovercard renders in an overlay layer inside a shadow root, like
 * one that a design system uses to keep page styles away from its popups.
 */
function ShadowOverlayNav() {
  const [setOverlayHost, overlay] = createShadowContainer();

  return (
    <>
      <ComponentNav label="Overlay" hoverOnScroll portalElement={overlay()} />
      <div ref={setOverlayHost} />
    </>
  );
}

/** A same-origin frame with content from this Solid tree. */
function EmbeddedFrame(
  props: ComponentProps<"iframe"> & { children: JSX.Element },
) {
  const [body, setBody] = createSignal<HTMLElement>();

  const syncBody = (element: HTMLIFrameElement) => {
    queueMicrotask(() => setBody(element.contentDocument?.body));
  };

  return (
    <>
      <iframe
        {...omit(props, "children")}
        ref={syncBody}
        onLoad={(event) => syncBody(event.currentTarget)}
      />
      <Show when={body()} keyed>
        {(mount) => <Portal mount={mount}>{props.children}</Portal>}
      </Show>
    </>
  );
}

const pages = ["Home", "Docs", "Blog", "About"];

interface FrameNeighborNavProps {
  label: string;
  frame: JSX.Element;
}

/** A list that touches a frame that can't scroll. */
function FrameNeighborNav(props: FrameNeighborNavProps) {
  return (
    <div class="flex items-start">
      <ak.HovercardProvider placement="bottom">
        <nav aria-label={props.label} class="w-64">
          <ul class="flex flex-col gap-8">
            {pages.map((page) => (
              <li>
                <ak.HovercardAnchor
                  href={`#${page.toLowerCase()}`}
                  hoverOnScroll
                  {...styles(link, { class: "block" })}
                >
                  {page}
                </ak.HovercardAnchor>
              </li>
            ))}
          </ul>
        </nav>
        <SharedHovercard />
      </ak.HovercardProvider>
      {props.frame}
    </div>
  );
}

/** A hovercard that previews a page in a frame. */
function FramePreviewLink() {
  return (
    <ak.HovercardProvider placement="bottom-start">
      <ak.HovercardAnchor href="#embed" hoverOnScroll {...styles(link)}>
        Embed
      </ak.HovercardAnchor>
      <ak.Hovercard {...styles(popover, { class: "gap-2" })}>
        <ak.HovercardHeading>Embed</ak.HovercardHeading>
        <EmbeddedFrame title="Embed preview" class="h-40 w-64 border">
          <p>Embed preview</p>
        </EmbeddedFrame>
      </ak.Hovercard>
    </ak.HovercardProvider>
  );
}

interface SectionProps {
  title: string;
  children: JSX.Element;
}

function Section(props: SectionProps) {
  return (
    <div class="flex flex-col gap-2">
      <ak.Heading {...styles(heading, { $level: 4 })}>{props.title}</ak.Heading>
      <ak.HeadingLevel>{props.children}</ak.HeadingLevel>
    </div>
  );
}

export default function Example() {
  return (
    <ak.HeadingLevel>
      <div class="flex flex-col gap-8 p-4">
        <Section title="Scrolls count as hover">
          <ComponentNav label="Components" hoverOnScroll />
        </Section>
        <Section title="Only list scrolls count">
          <ListOnlyNav />
        </Section>
        <Section title="Scrolls don't count">
          <ComponentNav label="Without hoverOnScroll" />
        </Section>
        <Section title="Anchors in a shadow root">
          {/* Page styles don't reach into the shadow root, so the list there
              is unstyled. The hovercard renders in a portal outside it. */}
          <ShadowRoot>
            <ComponentNav label="Shadow root" hoverOnScroll />
          </ShadowRoot>
        </Section>
        <Section title="Hovercard in a shadow root">
          <ShadowOverlayNav />
        </Section>
        <Section title="Anchors next to a frame">
          <FrameNeighborNav
            label="Pages"
            frame={
              <EmbeddedFrame title="Embedded page" class="h-80 w-96 border-0">
                <p>Embedded page</p>
              </EmbeddedFrame>
            }
          />
        </Section>
        <Section title="Anchors next to a cross-origin frame">
          <FrameNeighborNav
            label="Sites"
            frame={
              // A sandboxed frame without allow-same-origin has an opaque
              // origin, like a frame from another site.
              <iframe
                title="External page"
                sandbox=""
                srcdoc="<p>External page</p>"
                class="h-80 w-96 border-0"
              />
            }
          />
        </Section>
        <Section title="Hovercard with a frame">
          {/* The room under the link holds the hovercard, so a small page
              scroll doesn't move another anchor under its edge. */}
          <div class="h-72">
            <FramePreviewLink />
          </div>
        </Section>
        <Section title="Anchors inside anchors">
          <Inbox />
        </Section>
        <Section title="Two anchors on one element">
          <AuthorList />
        </Section>
        <Section title="Tooltips">
          <div
            role="region"
            aria-label="Recent files"
            tabindex={0}
            {...styles(frame, {
              $border: true,
              $rounded: "xl",
              $p: 4,
              class: "flex h-60 w-64 flex-col items-start overflow-y-auto",
            })}
          >
            {files.map((file) => (
              <ak.TooltipProvider placement="right">
                <ak.TooltipAnchor<"button">
                  hoverOnScroll
                  render={(props) => (
                    <button {...props} type="button" {...styles(button)} />
                  )}
                >
                  {file}
                </ak.TooltipAnchor>
                <ak.Tooltip {...styles(tooltip)}>Open {file}</ak.Tooltip>
              </ak.TooltipProvider>
            ))}
          </div>
        </Section>
      </div>
    </ak.HeadingLevel>
  );
}
