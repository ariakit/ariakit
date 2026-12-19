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
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { Link } from "@ariakit/ui/components/link.ariakit.react";
import { Tooltip } from "@ariakit/ui/components/tooltip.ariakit.react";
import { TruncatedText } from "@ariakit/ui/components/truncated-text.ariakit.react";
import { BellIcon, SettingsIcon } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useState,
} from "react";
import { flushSync } from "react-dom";

const SHORT_NAME = "Roadmap";
const LONG_NAME = "Roadmap for the second half of the year";

const NameContext = createContext(SHORT_NAME);

// Renders the name on its own, as a translated text or a resolved Suspense
// boundary does.
function DocumentName() {
  return useContext(NameContext);
}

// The element stays the same on every render, so TruncatedText gets no new
// children when the name changes.
const documentName = <DocumentName />;

// The link keeps its width when its text changes, so only the new text can cut
// it off.
function RenamedLink() {
  const [name, setName] = useState(SHORT_NAME);
  return (
    <div className="flex flex-col items-start gap-2">
      <NameContext.Provider value={name}>
        <Tooltip text={name}>
          <TruncatedText
            render={<Link href="#roadmap" className="block w-40 truncate" />}
          >
            {documentName}
          </TruncatedText>
        </Tooltip>
      </NameContext.Provider>
      <Button
        $border
        onClick={() =>
          setName((current) =>
            current === SHORT_NAME ? LONG_NAME : SHORT_NAME,
          )
        }
      >
        Rename the document
      </Button>
    </div>
  );
}

// The label hides with display: none and stays mounted, as with a container
// query, and the tooltip then names the icon button.
function HideableLabelItem() {
  const [hidden, setHidden] = useState(false);
  return (
    <div className="flex flex-col items-start gap-2">
      <Tooltip text="Notifications">
        <Button aria-label="Notifications">
          <ButtonSlot aria-hidden>
            <BellIcon />
          </ButtonSlot>
          <TruncatedText
            render={<ButtonLabel className={hidden ? "hidden" : undefined} />}
          >
            Notifications
          </TruncatedText>
        </Button>
      </Tooltip>
      <Button $border onClick={() => setHidden((current) => !current)}>
        {hidden ? "Show the label" : "Hide the label"}
      </Button>
    </div>
  );
}

// The label leaves the button when the sidebar collapses, and the tooltip then
// names the icon button.
function CollapsibleItem() {
  const [expanded, setExpanded] = useState(true);
  return (
    <div className="flex flex-col items-start gap-2">
      <Tooltip text="Settings">
        <Button aria-label={expanded ? undefined : "Settings"}>
          <ButtonSlot aria-hidden>
            <SettingsIcon />
          </ButtonSlot>
          {expanded && (
            <TruncatedText render={<ButtonLabel />}>Settings</TruncatedText>
          )}
        </Button>
      </Tooltip>
      <Button $border onClick={() => setExpanded((current) => !current)}>
        {expanded ? "Collapse the sidebar" : "Expand the sidebar"}
      </Button>
    </div>
  );
}

// A larger font makes the text wider, and the sizes in rem keep the size of the
// element.
function EnlargedText() {
  const [large, setLarge] = useState(false);
  return (
    <div className="flex flex-col items-start gap-2">
      <Tooltip text="Quarterly report">
        <TruncatedText
          className={`block w-[10rem] truncate leading-[1.5rem] ${large ? "text-2xl" : ""}`}
        >
          Quarterly report
        </TruncatedText>
      </Tooltip>
      <Button $border onClick={() => setLarge((current) => !current)}>
        {large ? "Shrink the text" : "Enlarge the text"}
      </Button>
    </div>
  );
}

// A marquee moves the text only in place of a tooltip, so a button without a
// tooltip keeps its text still.
function MarqueeWithoutTooltip() {
  return (
    <Button className="w-40 justify-start">
      <TruncatedText $fade marquee render={<ButtonLabel />}>
        Archived project files from last year
      </TruncatedText>
    </Button>
  );
}

// "Notes from the quarterly planning meeting of the team", in Arabic.
const RTL_NAME = "ملاحظات اجتماع التخطيط الفصلي للفريق";

// The text moves toward its start, which is on the right in right-to-left text.
function RightToLeftMarquee() {
  return (
    <div dir="rtl" lang="ar">
      <Tooltip text={RTL_NAME}>
        <Button className="w-40 justify-start">
          <TruncatedText $fade marquee render={<ButtonLabel />}>
            {RTL_NAME}
          </TruncatedText>
        </Button>
      </Tooltip>
    </div>
  );
}

// Without $fade, the text has an ellipsis at rest, here also from an inline
// style. The ellipsis goes away while the text moves.
function MarqueeWithoutFade() {
  return (
    <Tooltip text="Signed contracts waiting for approval">
      <Button className="w-40 justify-start">
        <TruncatedText
          marquee
          style={{ textOverflow: "ellipsis" }}
          render={<ButtonLabel />}
        >
          Signed contracts waiting for approval
        </TruncatedText>
      </Button>
    </Tooltip>
  );
}

// The text fades only at rest, so the fade comes back as the text starts to go
// back to its start.
function MarqueeWithFadeAtRest() {
  const [open, setOpen] = useState(false);
  return (
    <Tooltip
      text="Shipping labels for the spring orders"
      open={open}
      setOpen={setOpen}
    >
      <Button className="w-40 justify-start">
        <TruncatedText $fade={!open} marquee render={<ButtonLabel />}>
          Shipping labels for the spring orders
        </TruncatedText>
      </Button>
    </Tooltip>
  );
}

// The fade changes on its own, so it can change while the text moves.
function MarqueeWithFadeToggle() {
  const [fade, setFade] = useState(false);
  return (
    <div className="flex flex-col items-start gap-2">
      <Tooltip text="Agenda of the weekly design review">
        <Button className="w-40 justify-start">
          <TruncatedText $fade={fade} marquee render={<ButtonLabel />}>
            Agenda of the weekly design review
          </TruncatedText>
        </Button>
      </Tooltip>
      <Button $border onClick={() => setFade((current) => !current)}>
        {fade ? "Remove the fade" : "Add the fade"}
      </Button>
    </div>
  );
}

const FILE_PATH = "projects/website/src/components/navigation-menu.tsx";

// The direction cuts off the start of the path, so the file name shows. It
// comes from CSS, not from the dir attribute, as the path isn't right-to-left
// text.
function FilePathMarquee() {
  return (
    <Tooltip text={FILE_PATH}>
      <Button className="w-40 justify-start">
        <TruncatedText
          $fade
          marquee
          render={<ButtonLabel className="[direction:rtl]" />}
        >
          {FILE_PATH}
        </TruncatedText>
      </Button>
    </Tooltip>
  );
}

// The label has a transition and an animation of its own, and the animation
// runs beside the fades. It is important, so it would replace a CSS animation
// that the fades set on the label.
function AnimatedMarquee() {
  return (
    <Tooltip text="Migration status: 128 of 512 records copied">
      <Button className="w-40 justify-start">
        <TruncatedText
          $fade
          marquee
          render={
            <ButtonLabel className="animate-pulse! transition-all duration-150" />
          }
        >
          Migration status: 128 of 512 records copied
        </TruncatedText>
      </Button>
    </Tooltip>
  );
}

// Once the text moves, it goes back and forth. The element around it opens and
// closes the tooltip before the text itself gets the event.
function RepeatedMarquee() {
  const [open, setOpen] = useState(false);
  return (
    <div
      onAnimationEndCapture={(event) => {
        if (event.animationName === "ui-truncated-text-move") {
          flushSync(() => setOpen(false));
        }
        if (event.animationName === "ui-truncated-text-return") {
          flushSync(() => setOpen(true));
        }
      }}
    >
      <Tooltip
        text="Regional pricing for the autumn catalog"
        open={open}
        setOpen={setOpen}
      >
        <Button className="w-40 justify-start">
          <TruncatedText $fade marquee render={<ButtonLabel />}>
            Regional pricing for the autumn catalog
          </TruncatedText>
        </Button>
      </Tooltip>
    </div>
  );
}

// The button sits in a slot, as in a web component, and an element around the
// slot in the shadow root sets the direction.
function SlottedMarquee() {
  const [panel, setPanel] = useState<Element | null>(null);
  const [rtl, setRtl] = useState(false);
  const hostRef = useCallback((host: HTMLDivElement | null) => {
    if (!host) return;
    const root = host.shadowRoot || host.attachShadow({ mode: "open" });
    root.innerHTML ||= "<div><slot></slot></div>";
    setPanel(root.firstElementChild);
  }, []);
  useLayoutEffect(() => {
    panel?.setAttribute("dir", rtl ? "rtl" : "ltr");
  }, [panel, rtl]);
  return (
    <div className="flex flex-col items-start gap-2">
      <div ref={hostRef}>
        <Tooltip text="Onboarding checklist for new suppliers">
          <Button className="w-40 justify-start">
            <TruncatedText $fade marquee render={<ButtonLabel />}>
              Onboarding checklist for new suppliers
            </TruncatedText>
          </Button>
        </Tooltip>
      </div>
      <Button $border onClick={() => setRtl((current) => !current)}>
        {rtl
          ? "Set the panel to left-to-right"
          : "Set the panel to right-to-left"}
      </Button>
    </div>
  );
}

export default function Example() {
  return (
    // The marquee columns are shorter than the first one, so they don't move the
    // link at the top, which needs room above it for its tooltip.
    <div className="flex items-start gap-16">
      <div className="flex flex-col items-start gap-8">
        <RenamedLink />
        <CollapsibleItem />
        <HideableLabelItem />
        {/* Static text gets a tab stop from the tooltip only while it is cut
            off. */}
        <div className="flex flex-col gap-2">
          <Tooltip text="Quarterly revenue by region and product line">
            <TruncatedText className="block w-40 truncate">
              Quarterly revenue by region and product line
            </TruncatedText>
          </Tooltip>
          <Tooltip text="Revenue">
            <TruncatedText className="block w-40 truncate">
              Revenue
            </TruncatedText>
          </Tooltip>
          {/* The glyphs are taller than the tight lines, so they overflow
              below the text that shows in full. */}
          <Tooltip text="Gross margin">
            <TruncatedText className="w-40 text-lg leading-none line-clamp-2">
              Gross margin
            </TruncatedText>
          </Tooltip>
        </div>
        <EnlargedText />
      </div>
      <div className="flex flex-col items-start gap-8">
        <MarqueeWithoutTooltip />
        <RightToLeftMarquee />
        <MarqueeWithoutFade />
        <MarqueeWithFadeAtRest />
        <MarqueeWithFadeToggle />
        <FilePathMarquee />
        <AnimatedMarquee />
      </div>
      <div className="flex flex-col items-start gap-8">
        <RepeatedMarquee />
        <SlottedMarquee />
      </div>
    </div>
  );
}
